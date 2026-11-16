// tests/unit/views/hr/att-daily.spec.ts
// 20261116-chenweihua：日汇总 + 异常处理页面级契约（P1 Task 9，FR-ATT-04/09 / TC-ATT-01/08/09）：
// 日汇总月份/员工/状态筛选+工时/迟到早退分钟列+空态不塌陷；异常列表（late/early/absent/missing）
// 「去补卡」跳转 request 页 kind=punchFix 预设、「标记已处理」留痕+幂等；R31 越权零标记零留痕；
// 打卡页触发点回填：补录/删除/撤销/导入后 recalcDaily 重算涉及人×日（R44 批量重算收敛在写守卫窗口）。
// 测试侧兜底（组件本体不背，同 att-punch.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth；
// 4) useDialog 需要 NDialogProvider 包裹（打卡页宿主），统一包一层再 findComponent 取页面 vm；
// 5) hr-io 的 parseWorkbook 以替身接住（att-punch 先例），校验层吃行对象不产生真实解析；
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
import { hrCreate, hrList } from '@/service/api/hr';
import Daily from '@/views/hr/attendance/daily.vue';
import Exception from '@/views/hr/attendance/exception.vue';
import Punch from '@/views/hr/attendance/punch.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { parseWorkbook } from '@/views/hr/demo/hr-io';
import { recalcDaily } from '@/views/hr/demo/attendance-effects';
import { SEED_TODAY } from '@/views/hr/demo/seed';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('@/views/hr/demo/hr-io', async importOriginal => {
  const mod = await importOriginal<typeof import('@/views/hr/demo/hr-io')>();
  return { ...mod, exportRows: vi.fn(), parseWorkbook: vi.fn() };
});
const routerMock = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => routerMock }));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => false }) }));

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
  toasts.value = [];
  routerMock.push.mockClear();
  vi.mocked(parseWorkbook).mockReset();
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
});

function mountPage(page: any) {
  const host = mount(
    defineComponent({
      name: 'HrAttDailyHost',
      render: () => h(NDialogProvider, null, { default: () => h(page) })
    }),
    {
      attachTo: document.body,
      // VTU 默认 stub transition 会渲染 <transition-stub> 非 DIV 节点，NModal 内 VFocusTrap
      // 定位主内容误落尾哨兵 → 弹窗内 focus 被抢回（T4 轮2 经验），还原真 Transition。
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
async function clickBodyButton(text: string) {
  const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}
function emitForm(wrapper: any, patch: Record<string, any>) {
  const form = wrapper.findComponent(HrForm);
  expect(form.exists()).toBe(true);
  form.vm.$emit('update:modelValue', { ...(form.props('modelValue') as Record<string, any>), ...patch });
}
function fakeImportEvent() {
  return {
    target: { files: [{ arrayBuffer: async () => new ArrayBuffer(0) }], value: 'x' }
  } as unknown as Event;
}
// 基准日相对种子年度构造（recalc-daily.spec.ts 同口径）：6 月第一个周一，星期确定不受运行日影响。
const YEAR = Number(SEED_TODAY.slice(0, 4));
function shiftFrom(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const ANCHOR = `${YEAR}-06-01`;
const MON = shiftFrom(ANCHOR, (1 - new Date(`${ANCHOR}T00:00:00Z`).getUTCDay() + 7) % 7);
function fixedMember(idx: number) {
  const g = hdb.attendanceGroups.find(x => x.kind === 'fixed')!;
  return hdb.employees.find(e => e.id === g.memberIds[idx])!;
}
function dailyOf(userId: string, date: string) {
  return hdb.attendanceDaily.find(r => r.userId === userId && r.date === date);
}
const EXCEPTION_STATUSES = ['late', 'early', 'absent', 'missing'];

describe('考勤日汇总页（P1 Task 9）', () => {
  it('演示态装载：默认当月筛选，状态标签/工时/迟到早退分钟列渲染', async () => {
    const wrapper = await mountLoaded(Daily);
    const vm = wrapper.vm as any;
    const month = localTimestamp().slice(0, 7);
    expect(vm.month).toBe(month);
    const expected = hdb.attendanceDaily.filter(r => r.date.startsWith(month));
    expect(expected.length).toBeGreaterThan(0);
    expect(vm.filteredRows).toHaveLength(expected.length);
    // 派生列：姓名/工号/班次名不落库；日期倒序最新在前
    const first = vm.dailyRows[0];
    expect(hdb.employees.some(e => e.id === first.userId && e.name === first.userName)).toBe(true);
    expect(first.shiftName).toBeTruthy();
    const dates = vm.dailyRows.map((r: any) => r.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    // 引擎分页 20 行 + 页面自持总数（R23）；状态标签与分钟列渲染
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
    expect(wrapper.text()).toContain(`共 ${expected.length} 条`);
    expect(wrapper.text()).toContain('迟到(分)');
    expect(wrapper.text()).toContain('早退(分)');
    expect(wrapper.findAllComponents(NTag).length).toBeGreaterThan(0);
  });
  it('状态/员工筛选：late 精确命中，叠加员工过滤后清空恢复全量', async () => {
    const wrapper = await mountLoaded(Daily);
    const vm = wrapper.vm as any;
    const month = localTimestamp().slice(0, 7);
    vm.filterStatus = 'late';
    await nextTick();
    const lateRows = hdb.attendanceDaily.filter(r => r.date.startsWith(month) && r.status === 'late');
    expect(lateRows.length).toBeGreaterThan(0);
    expect(vm.filteredRows).toHaveLength(lateRows.length);
    expect(vm.filteredRows.every((r: any) => r.status === 'late')).toBe(true);
    const target = lateRows[0];
    vm.filterUserId = target.userId;
    await nextTick();
    expect(vm.filteredRows.every((r: any) => r.userId === target.userId && r.status === 'late')).toBe(true);
    vm.filterStatus = null;
    vm.filterUserId = null;
    await nextTick();
    expect(vm.filteredRows).toHaveLength(hdb.attendanceDaily.filter(r => r.date.startsWith(month)).length);
  });
  it('月份切换空态不塌陷：无数据月渲染 NEmpty 固定高度容器；清空月份显示全量', async () => {
    const wrapper = await mountLoaded(Daily);
    const vm = wrapper.vm as any;
    vm.month = '2000-01';
    await nextTick();
    expect(vm.filteredRows).toHaveLength(0);
    expect(wrapper.find('.hr-crud__empty').exists()).toBe(true);
    expect(wrapper.findComponent(NEmpty).exists()).toBe(true);
    vm.month = null;
    await nextTick();
    expect(vm.filteredRows).toHaveLength(hdb.attendanceDaily.length);
  });
});

describe('考勤异常页（P1 Task 9）', () => {
  it('异常列表只含 late/early/absent/missing，渲染未处理标记', async () => {
    const wrapper = await mountLoaded(Exception);
    const vm = wrapper.vm as any;
    const expected = hdb.attendanceDaily.filter(r => EXCEPTION_STATUSES.includes(r.status));
    expect(expected.length).toBeGreaterThan(0);
    expect(vm.exceptionRows).toHaveLength(expected.length);
    expect(vm.exceptionRows.every((r: any) => EXCEPTION_STATUSES.includes(r.status))).toBe(true);
    expect(wrapper.text()).toContain('未处理');
    expect(wrapper.text()).toContain(`共 ${expected.length} 条`);
  });
  it('去补卡：跳转 request 页并携带 kind=punchFix/员工/日期预设', async () => {
    const wrapper = await mountLoaded(Exception);
    const vm = wrapper.vm as any;
    const row = vm.exceptionRows[0];
    await vm.goFix(row);
    expect(routerMock.push).toHaveBeenCalledWith({
      path: '/hr/attendance/request',
      query: { kind: 'punchFix', userId: row.userId, date: row.date }
    });
    // 行内按钮同样触发跳转
    routerMock.push.mockClear();
    const btn = wrapper
      .findAll('tbody tr')[0]
      .findAll('button')
      .find((b: any) => b.text() === '去补卡');
    expect(btn).toBeTruthy();
    await btn!.trigger('click');
    expect(routerMock.push).toHaveBeenCalledTimes(1);
  });
  it('标记已处理：留痕+已处理标签+幂等不重复留痕', async () => {
    const wrapper = await mountLoaded(Exception);
    const vm = wrapper.vm as any;
    const row = vm.exceptionRows[0];
    const logs = hdb.changeLogs.length;
    vm.markHandled(row);
    await nextTick();
    expect(vm.handled.has(`${row.id}|${row.status}`)).toBe(true);
    const mine = hdb.changeLogs.slice(logs);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ entity: 'attendanceDaily', entityId: row.id, field: '异常处理' });
    expect(wrapper.text()).toContain('已处理');
    // 幂等：重复标记不叠加留痕
    vm.markHandled(row);
    expect(hdb.changeLogs.slice(logs)).toHaveLength(1);
  });
  it('标记后重算变状态须可重新标记（T9 审查 I2）：absent 标记 → 补卡变 missing → 未处理可再标记', async () => {
    const wrapper = await mountLoaded(Exception);
    const vm = wrapper.vm as any;
    const emp = fixedMember(2);
    // 建立 absent 异常行（MON 无卡无请假），页面响应式可见
    await recalcDaily(emp.id, MON);
    await nextTick();
    const absentRow = vm.exceptionRows.find((r: any) => r.userId === emp.id && r.date === MON);
    expect(absentRow.status).toBe('absent');
    const logs = hdb.changeLogs.length;
    vm.markHandled(absentRow);
    await nextTick();
    expect(vm.exceptionRows.find((r: any) => r.id === absentRow.id).isHandled).toBe(true);
    // 补一张上班卡重算：保留行 id，状态 absent→missing——新异常事实不得被旧标记吞掉
    hdb.punchRecords.push({ id: 'PR-T9-RE', userId: emp.id, time: `${MON} 09:00:00`, source: 'device', remark: '' });
    await recalcDaily(emp.id, MON);
    await nextTick();
    const missingRow = vm.exceptionRows.find((r: any) => r.id === absentRow.id);
    expect(missingRow.status).toBe('missing');
    expect(missingRow.isHandled).toBe(false);
    // 可重新标记且产生新留痕
    vm.markHandled(missingRow);
    await nextTick();
    expect(vm.exceptionRows.find((r: any) => r.id === absentRow.id).isHandled).toBe(true);
    const mine = hdb.changeLogs.slice(logs);
    expect(mine).toHaveLength(2);
    expect(mine[1]).toMatchObject({ entity: 'attendanceDaily', entityId: absentRow.id, before: '缺卡' });
  });
  it('employee 无标记入口，直调被拒零留痕；去补卡（导航）仍可用（R31）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Exception);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(wrapper.findAll('tbody button').some((b: any) => b.text() === '标记已处理')).toBe(false);
    expect(wrapper.findAll('tbody button').some((b: any) => b.text() === '去补卡')).toBe(true);
    const logs = hdb.changeLogs.length;
    vm.markHandled(vm.exceptionRows[0]);
    await nextTick();
    expect(vm.handled.size).toBe(0);
    expect(hdb.changeLogs).toHaveLength(logs);
    expect(document.body.textContent).toContain('无考勤编辑权限');
  });
});

describe('打卡页触发点回填（P1 Task 9，TC-ATT-08 / R44）', () => {
  it('补录触发重算：absent→missing→normal 闭环，日汇总页同步可见', async () => {
    const wrapper = await mountLoaded(Punch);
    const daily = mountPage(Daily);
    (daily.vm as any).month = MON.slice(0, 7);
    await nextTick();
    const emp = fixedMember(2);
    // 基线：MON 无卡无请假 → absent（直接调引擎建立基线，页面随后走真实写入口）
    await recalcDaily(emp.id, MON);
    expect(dailyOf(emp.id, MON)!.status).toBe('absent');
    await clickWrapperButton(wrapper, '手工补录');
    emitForm(wrapper, { userId: emp.id, time: `${MON} 09:00`, remark: '补上班卡' });
    await nextTick();
    await clickBodyButton('保存');
    expect(dailyOf(emp.id, MON)!.status).toBe('missing');
    await clickWrapperButton(wrapper, '手工补录');
    emitForm(wrapper, { userId: emp.id, time: `${MON} 18:00`, remark: '补下班卡' });
    await nextTick();
    await clickBodyButton('保存');
    const row = dailyOf(emp.id, MON)!;
    expect(row.status).toBe('normal');
    expect(row.workHours).toBe(8);
    expect(hdb.attendanceDaily.filter(r => r.userId === emp.id && r.date === MON)).toHaveLength(1);
    // 日汇总页响应式同步：筛选到该人可见重算结果
    (daily.vm as any).filterUserId = emp.id;
    await nextTick();
    const shown = (daily.vm as any).filteredRows.find((r: any) => r.date === MON);
    expect(shown.status).toBe('normal');
  });
  it('删除触发重算回退 missing，撤销恢复后重算回 normal', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = fixedMember(2);
    hdb.punchRecords.push({ id: 'PR-T9-A', userId: emp.id, time: `${MON} 09:00:00`, source: 'device', remark: '' });
    hdb.punchRecords.push({ id: 'PR-T9-B', userId: emp.id, time: `${MON} 18:00:00`, source: 'device', remark: '' });
    await recalcDaily(emp.id, MON);
    expect(dailyOf(emp.id, MON)!.status).toBe('normal');
    await (wrapper.vm as any).removePunch(hdb.punchRecords.find(p => p.id === 'PR-T9-B'));
    await flushPromises();
    expect(dailyOf(emp.id, MON)!.status).toBe('missing');
    // R42 撤销也是写入口：恢复后同样触发重算
    await wrapper.find('.hr-toast__undo').trigger('click');
    await flushPromises();
    expect(dailyOf(emp.id, MON)!.status).toBe('normal');
  });
  it('导入批量重算（R44）：涉及人×日去重重算，await 收敛在写守卫窗口内', async () => {
    const wrapper = await mountLoaded(Punch);
    const u28 = fixedMember(2);
    const u4 = fixedMember(0);
    vi.mocked(parseWorkbook).mockResolvedValue([
      { 工号: u28.employeeNo, 打卡时间: `${MON} 09:00` },
      { 工号: u28.employeeNo, 打卡时间: `${MON} 18:00` },
      { 工号: u4.employeeNo, 打卡时间: `${MON} 09:31` },
      { 工号: u4.employeeNo, 打卡时间: `${MON} 18:10` }
    ]);
    await (wrapper.vm as any).onImportFile(fakeImportEvent());
    await flushPromises();
    await nextTick();
    // onImportFile resolve 时重算已完成（守卫窗口内 await），两人各一行且判定正确
    expect(dailyOf(u28.id, MON)!.status).toBe('normal');
    expect(dailyOf(u4.id, MON)!.status).toBe('late');
    expect(dailyOf(u4.id, MON)!.lateMinutes).toBe(31);
    expect(hdb.attendanceDaily.filter(r => r.date === MON && r.userId === u28.id)).toHaveLength(1);
    expect(hdb.attendanceDaily.filter(r => r.date === MON && r.userId === u4.id)).toHaveLength(1);
  });
  it('employee 越权补录被拒：零打卡写入且零日汇总重算（R31）', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = fixedMember(2);
    setDemoRole('employee');
    await nextTick();
    const dailyBefore = hdb.attendanceDaily.length;
    const punchBefore = hdb.punchRecords.length;
    (wrapper.vm as any).editing = { userId: emp.id, time: `${MON} 09:00`, remark: '' };
    await (wrapper.vm as any).savePunch();
    expect(hdb.punchRecords).toHaveLength(punchBefore);
    expect(hdb.attendanceDaily).toHaveLength(dailyBefore);
    expect(document.body.textContent).toContain('无考勤编辑权限');
  });
});
