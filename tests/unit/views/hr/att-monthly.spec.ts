// tests/unit/views/hr/att-monthly.spec.ts
// 20261116-chenweihua：考勤月报页面级契约（P1 Task 10，FR-ATT-08 / TC-ATT-09/10/12）：
// 月份/员工/锁定状态筛选+计数列+锁定标签+空态不塌陷；刷新月报（aggregateDaily 日汇总输入+加班
// payHours 回填，锁定行跳过）；锁定/解锁（确认框+ATT_LOCK 守卫+留痕）；锁定→补卡→重算跳过→
// 月报不变→解锁→刷新变化全-loop（TC-ATT-09）；导出 exportRows；R31 越权零写入；
// 后台态锁定 syncFailed 成功判定+R44 in-flight 守卫（leave-balance/att-punch 先例）。
// 测试侧兜底（组件本体不背，同 att-daily.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth（后台态用例以 authMock.allow 放行）；
// 4) useDialog 需要 NDialogProvider 包裹，统一包一层再 findComponent 取页面 vm；
// 5) hr-io 的 exportRows 以替身接住（att-daily 先例），导出断言吃调用参数不产生真实下载；
// 6) VTU 默认 stub transition 会破坏 NModal 焦点陷阱结构（T4 轮2 经验），还原真 Transition。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NDatePicker,
  NDialogProvider,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrList, hrUpdate } from '@/service/api/hr';
import { hrLockMonthly, hrRefreshMonthly } from '@/service/api/hr-actions';
import Monthly from '@/views/hr/attendance/monthly.vue';
import { hdb, localTimestamp, nextId, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { exportRows } from '@/views/hr/demo/hr-io';
import { effectAttRequest, recalcDaily } from '@/views/hr/demo/attendance-effects';
import { aggregateDaily } from '@/views/hr/demo/logic-attendance';
import { SEED_TODAY } from '@/views/hr/demo/seed';
import type { HrAttRequest } from '@/types/api/hr/attendance';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：月报刷新/锁定/解锁专用端点替身（attendance-effects/source 传递依赖一并替身）。
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrDocAction: vi.fn().mockResolvedValue(undefined),
  hrAttAction: vi.fn().mockResolvedValue(undefined),
  hrRecalcDaily: vi.fn().mockResolvedValue(null),
  hrRefreshMonthly: vi.fn().mockResolvedValue(undefined),
  hrLockMonthly: vi.fn().mockResolvedValue(undefined)
}));
vi.mock('@/views/hr/demo/hr-io', async importOriginal => {
  const mod = await importOriginal<typeof import('@/views/hr/demo/hr-io')>();
  return { ...mod, exportRows: vi.fn(), parseWorkbook: vi.fn() };
});
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {}, query: {} }), useRouter: () => ({ push: vi.fn() }) }));
// 后台态鉴权可控：默认 false；后台态用例置 true 放行以隔离权限门（att-balance.spec.ts 先例）。
const authMock = vi.hoisted(() => ({ allow: false }));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => authMock.allow }) }));

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

const naiveComponents = {
  NAlert,
  NButton,
  NDataTable,
  NDatePicker,
  NDialogProvider,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip,
  NUpload
};

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  authMock.allow = false;
  toasts.value = [];
  vi.mocked(exportRows).mockReset();
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrUpdate).mockReset();
});

function mountPage(page: any) {
  const host = mount(
    defineComponent({
      name: 'HrAttMonthlyHost',
      render: () => h(NDialogProvider, null, { default: () => h(page) })
    }),
    {
      attachTo: document.body,
      global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
    }
  );
  wrappers.push(host);
  return host.findComponent(page);
}
async function mountLoaded(page: any) {
  await reloadHrData();
  const wrapper = mountPage(page);
  await flushPromises();
  await nextTick();
  return wrapper;
}
async function clickWrapperButton(wrapper: any, text: string) {
  const btn = wrapper.findAll('button').find((b: any) => b.text() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  await btn!.trigger('click');
  await flushPromises();
  await nextTick();
}
// 确认框 teleport 到 body，按钮按文本在 .n-dialog 内定位（roster.spec.ts 先例）。
async function clickDialogButton(text: string) {
  const btn = Array.from(document.querySelectorAll('.n-dialog button')).find(
    b => (b.textContent ?? '').trim() === text
  );
  expect(btn, `确认框按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}

// 基准日相对种子年度构造（att-daily.spec.ts 同口径）：6 月第一个周一，星期确定不受运行日影响。
const YEAR = Number(SEED_TODAY.slice(0, 4));
function shiftFrom(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const ANCHOR = `${YEAR}-06-01`;
const MON = shiftFrom(ANCHOR, (1 - new Date(`${ANCHOR}T00:00:00Z`).getUTCDay() + 7) % 7);
const JUNE = MON.slice(0, 7);
const CUR_MONTH = localTimestamp().slice(0, 7);
// 上月（种子锁定边界 U1 所在月）：本地 getters 推导（R16）。
function prevMonth(): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
// 月报用例密闭化：清空目标月的日汇总/月报/打卡/单据/排班（运行月=6 月时不串扰种子）。
function clearMonth(month: string) {
  hdb.attendanceDaily = hdb.attendanceDaily.filter(r => !r.date.startsWith(month));
  hdb.attendanceMonthly = hdb.attendanceMonthly.filter(m => m.month !== month);
  hdb.punchRecords = hdb.punchRecords.filter(p => !p.time.startsWith(month));
  hdb.attRequests = hdb.attRequests.filter(r => r.startTime.slice(0, 7) !== month);
  hdb.schedules = hdb.schedules.filter(s => !s.date.startsWith(month));
}
function monthlyOf(userId: string, month: string) {
  return hdb.attendanceMonthly.find(m => m.userId === userId && m.month === month);
}
function mkFixDoc(date: string): HrAttRequest {
  const doc: HrAttRequest = {
    id: nextId('AR'),
    status: 'approved',
    processInstanceId: '',
    approvedBy: 'HR',
    approvedTime: date,
    approvalComment: '',
    createBy: 'HR',
    createTime: date,
    kind: 'punchFix',
    userId: 'U3',
    leaveTypeId: '',
    startTime: `${date} 18:00:00`,
    endTime: `${date} 18:00:00`,
    hours: 0,
    reason: '忘打卡',
    agentId: '',
    overtimeRate: 0,
    compensatory: false,
    attachments: []
  };
  hdb.attRequests.push(doc);
  return doc;
}

describe('考勤月报页（P1 Task 10）', () => {
  it('演示态装载：默认当月筛选，计数列/锁定标签渲染；上月含种子锁定边界 U1', async () => {
    const wrapper = await mountLoaded(Monthly);
    const vm = wrapper.vm as any;
    expect(vm.month).toBe(CUR_MONTH);
    const expected = hdb.attendanceMonthly.filter(m => m.month === CUR_MONTH);
    expect(expected.length).toBeGreaterThan(0);
    expect(vm.filteredRows).toHaveLength(expected.length);
    expect(wrapper.findAll('tbody tr')).toHaveLength(20); // 引擎分页 + 页面自持总数（R23）
    const text = wrapper.text();
    expect(text).toContain(`共 ${expected.length} 条`);
    expect(text).toContain('应出勤(天)');
    expect(text).toContain('加班(h)');
    expect(text).toContain('锁定状态');
    // 上月：U1 月报已锁定（种子边界），标签可见
    vm.month = prevMonth();
    await nextTick();
    const locked = vm.filteredRows.find((r: any) => r.locked);
    expect(locked).toBeTruthy();
    expect(locked.userId).toBe('U1');
    expect(wrapper.text()).toContain('已锁定');
  });
  it('员工/锁定状态筛选：命中收窄；无数据月空态不塌陷', async () => {
    const wrapper = await mountLoaded(Monthly);
    const vm = wrapper.vm as any;
    vm.filterUserId = 'U3';
    await nextTick();
    expect(vm.filteredRows).toHaveLength(1);
    expect(vm.filteredRows[0].userId).toBe('U3');
    vm.filterUserId = null;
    vm.month = prevMonth();
    vm.filterLocked = '1';
    await nextTick();
    expect(vm.filteredRows).toHaveLength(1);
    expect(vm.filteredRows[0].locked).toBe(true);
    vm.filterLocked = null;
    vm.month = '2000-01';
    await nextTick();
    expect(vm.filteredRows).toHaveLength(0);
    expect(wrapper.find('.hr-crud__empty').exists()).toBe(true);
    expect(wrapper.findComponent(NEmpty).exists()).toBe(true);
  });
  it('刷新月报：以日汇总为输入重算当月（U3 无加班单 overtimeHours=0）；锁定行跳过', async () => {
    const wrapper = await mountLoaded(Monthly);
    const vm = wrapper.vm as any;
    await clickWrapperButton(wrapper, '刷新月报');
    const daily = hdb.attendanceDaily.filter(r => r.userId === 'U3' && r.date.startsWith(CUR_MONTH));
    const expected = aggregateDaily(daily);
    const row = monthlyOf('U3', CUR_MONTH)!;
    expect(row).toMatchObject({ ...expected, overtimeHours: 0 });
    expect(toasts.value.some(t => t.type === 'success' && t.text.includes('已刷新'))).toBe(true);
    // 上月：U1 锁定行刷新前后逐字段不变；U3 未锁定行按日汇总重算（上月无日明细 → 归零）
    vm.month = prevMonth();
    await nextTick();
    const lockedBefore = JSON.stringify(monthlyOf('U1', prevMonth()));
    await clickWrapperButton(wrapper, '刷新月报');
    expect(JSON.stringify(monthlyOf('U1', prevMonth()))).toBe(lockedBefore);
    expect(monthlyOf('U3', prevMonth())!.shouldDays).toBe(0);
    expect(toasts.value.some(t => t.text.includes('跳过锁定'))).toBe(true);
  });
  it('锁定→补卡→重算跳过→月报不变；解锁→重算+刷新变化（TC-ATT-09/10 全-loop，确认框+留痕）', async () => {
    const wrapper = await mountLoaded(Monthly);
    const vm = wrapper.vm as any;
    clearMonth(JUNE);
    vm.month = JUNE;
    await nextTick();
    await recalcDaily('U3', MON); // 无卡 → absent
    await clickWrapperButton(wrapper, '刷新月报');
    const row = monthlyOf('U3', JUNE)!;
    expect(row.absentCount).toBe(1);
    // 行内锁定：确认框二次确认后才写入
    const logs = hdb.changeLogs.length;
    const lockBtn = wrapper
      .findAll('tbody tr')[0]
      .findAll('button')
      .find((b: any) => b.text() === '锁定');
    expect(lockBtn).toBeTruthy();
    await lockBtn!.trigger('click');
    await nextTick();
    expect(row.locked).toBe(false); // 确认前零写入
    await clickDialogButton('锁定');
    expect(row.locked).toBe(true);
    expect(row.lockedBy).toBe('HR');
    expect(row.lockedTime.slice(0, 10)).toBe(localTimestamp().slice(0, 10));
    expect(hdb.changeLogs.slice(logs)).toMatchObject([
      { entity: 'attendanceMonthly', entityId: row.id, field: '锁定' }
    ]);
    // 补卡生效：打卡写入但 recalcDaily 被锁定检查拦截，日汇总/月报均不变
    hdb.punchRecords.push({ id: nextId('PR'), userId: 'U3', time: `${MON} 09:00:00`, source: 'device', remark: '' });
    expect(effectAttRequest(mkFixDoc(MON)).ok).toBe(true);
    expect(hdb.attendanceDaily.find(r => r.userId === 'U3' && r.date === MON)!.status).toBe('absent');
    await clickWrapperButton(wrapper, '刷新月报');
    expect(row.absentCount).toBe(1);
    expect(row.actualDays).toBe(0);
    // 解锁：确认框+留痕，解锁后重算+刷新反映补卡结果
    const unlockBtn = wrapper
      .findAll('tbody tr')[0]
      .findAll('button')
      .find((b: any) => b.text() === '解锁');
    expect(unlockBtn).toBeTruthy();
    await unlockBtn!.trigger('click');
    await nextTick();
    await clickDialogButton('解锁');
    expect(row.locked).toBe(false);
    expect(hdb.changeLogs.some(l => l.entityId === row.id && l.field === '解锁')).toBe(true);
    await recalcDaily('U3', MON);
    await clickWrapperButton(wrapper, '刷新月报');
    expect(row.absentCount).toBe(0);
    expect(row.actualDays).toBe(1);
  });
  it('导出：exportRows 吃当前筛选集与锁定状态列（ATT_VIEW 受控入口）', async () => {
    const wrapper = await mountLoaded(Monthly);
    const vm = wrapper.vm as any;
    await clickWrapperButton(wrapper, '导出');
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows, cols, filename] = vi.mocked(exportRows).mock.calls[0];
    expect(filename).toBe('考勤月报');
    expect(rows).toHaveLength(vm.filteredRows.length);
    expect(cols.some((c: any) => c.key === 'lockedText' && c.title === '锁定状态')).toBe(true);
    expect((rows as any[])[0].lockedText).toMatch(/锁定/);
  });
  it('employee/deptManager 无刷新/锁定/解锁入口，直调被拒零写入零留痕（R31）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Monthly);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(wrapper.findAll('button').some((b: any) => b.text() === '刷新月报')).toBe(false);
    expect(wrapper.findAll('tbody button').some((b: any) => b.text() === '锁定')).toBe(false);
    // 查看/导出不受影响（ATT_VIEW）
    expect(wrapper.findAll('tbody tr').length).toBeGreaterThan(0);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '导出')).toBe(true);
    const row = vm.filteredRows[0];
    const logs = hdb.changeLogs.length;
    await vm.onRefresh();
    await vm.doLock(row);
    await vm.doUnlock(row);
    expect(row.locked).toBe(false);
    expect(hdb.changeLogs).toHaveLength(logs);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    expect(document.body.textContent).toContain('无月报锁定权限');
    setDemoRole('deptManager');
    await nextTick();
    expect(wrapper.findAll('button').some((b: any) => b.text() === '刷新月报')).toBe(false);
    expect(wrapper.findAll('tbody button').some((b: any) => b.text() === '锁定')).toBe(false);
    await vm.doLock(row);
    expect(row.locked).toBe(false);
    expect(hdb.changeLogs).toHaveLength(logs);
  });
  it('后台态锁定：lock 端点失败可重试；R44 in-flight 拒绝并发进入（B4-T2 专用端点）', async () => {
    const wrapper = await mountLoaded(Monthly);
    const vm = wrapper.vm as any;
    const row = vm.filteredRows.find((r: any) => r.userId === 'U3');
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: Record<string, any[]> = { attendanceMonthly: hdb.attendanceMonthly.map(m => ({ ...m })) };
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    vi.mocked(hrLockMonthly).mockImplementation(async (id: string, lock: boolean) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const target = backendRows.attendanceMonthly.find(m => m.id === id);
      if (target) target.locked = lock;
    });
    // R44：不 await 第一跑，第二跑必须在 in-flight 窗口内被拒
    const p1 = vm.doLock(row);
    const p2 = vm.doLock(row);
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrLockMonthly).toHaveBeenCalledTimes(1);
    expect(hrLockMonthly).toHaveBeenCalledWith(row.id, true);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    expect(toasts.value.some(t => t.text === '月报写入进行中')).toBe(true);
    expect(hdb.attendanceMonthly.find(m => m.id === row.id)!.locked).toBe(true);
    // 失败链：lock 端点 reject → 不回填 → 数组身份未变 → 判定失败，本地不乐观锁定
    const other = vm.filteredRows.find((r: any) => r.userId === 'U4');
    vi.mocked(hrLockMonthly).mockRejectedValueOnce(new Error('backend down'));
    await vm.doLock(other);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    expect(hdb.attendanceMonthly.find(m => m.id === other.id)!.locked).toBe(false);
    // 重试成功：回填数组替换，锁定落库
    await vm.doLock(other);
    expect(hdb.attendanceMonthly.find(m => m.id === other.id)!.locked).toBe(true);
    // 后台刷新走 refresh 端点 + reloadDataset（月报由后端聚合服务产出）
    const before = hdb.attendanceMonthly;
    await vm.onRefresh();
    expect(hrRefreshMonthly).toHaveBeenCalledTimes(1);
    expect(hdb.attendanceMonthly).not.toBe(before);
    expect(vi.mocked(hrList).mock.calls.some(c => c[0] === 'attendanceMonthly')).toBe(true);
    vi.mocked(hrLockMonthly).mockReset().mockResolvedValue(undefined);
    vi.mocked(hrRefreshMonthly).mockReset().mockResolvedValue(undefined);
  });
});
