// tests/unit/views/hr/att-balance.spec.ts
// 20261116-chenweihua：假期类型 + 余额账本页面级契约（P1 Task 7，同任务两页合测，FR-ATT-05/06）：
// 类型 CRUD 留痕/计薪比例门/无薪收敛 0/被余额或单据引用禁删/删除撤销（R42）；
// 账本列表（quota/used/frozen/剩余）+员工/类型/年度筛选；年假阶梯发放（TC-ATT-11：司龄周年取整，
// 9 年 11 个月边界落 5 天档）+grant 流水闭环+同年同类型重复发放拒绝+司龄 NaN 守卫（T2 交接）；
// 流水抽屉（HrTimeline 按 balanceId 倒序）；离职结算（TC-ATT-12：settleAnnual 折算+年份一致校验+
// 已结算/冻结守卫+余额关闭）；R31 写入口越权零写入、R29 授权收回关弹窗、R44 in-flight 并发守卫。
// 测试侧兜底（组件本体不背，同 att-shift.spec.ts / att-punch.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal/NDrawer 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth（后台态用例以 authMock.allow 放行）；
// 4) NModal/NDrawer/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body；
// 5) VTU 默认 stub transition 会破坏 NModal 焦点陷阱结构（T4 轮2 经验），还原真 Transition。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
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
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrUpdate } from '@/service/api/hr';
import LeaveType from '@/views/hr/attendance/leave-type.vue';
import LeaveBalance from '@/views/hr/attendance/leave-balance.vue';
import LeaveBalanceLogs from '@/views/hr/attendance/leave-balance-logs.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { settleAnnual } from '@/views/hr/demo/logic-attendance';
import { SEED_TODAY } from '@/views/hr/demo/seed';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
const routerMock = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => routerMock }));
// 后台态鉴权可控：默认 false；后台态用例置 true 放行以隔离权限门（att-punch.spec.ts 先例）。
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
  NDrawer,
  NDrawerContent,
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
  NTimeline,
  NTimelineItem,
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
  routerMock.push.mockClear();
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  vi.mocked(hrList).mockReset();
  vi.mocked(hrList).mockResolvedValue([]);
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'HrPageHost', render: () => h(page) }), {
    attachTo: document.body,
    global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
  });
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
// 弹窗/抽屉 teleport 到 body，按钮不在 wrapper DOM 子树内，按文本在 body 全量定位。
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

const SEED_YEAR = Number(SEED_TODAY.slice(0, 4));
// 恰 N 整年（月日与今天相同 → 周年差取整不受运行月日影响，任何运行日确定落档）。
function yearsAgoExact(n: number): string {
  return `${SEED_YEAR - n}${SEED_TODAY.slice(4)}`;
}
const NEW_TYPE = {
  name: '育儿假',
  paid: '1',
  payRatio: 1,
  minUnit: 'halfDay',
  needAttachment: '1',
  annualQuota: '0'
};
function annualBalanceOf(userId: string) {
  return hdb.leaveBalances.find(b => b.userId === userId && b.leaveTypeId === 'LT1' && b.year === SEED_YEAR)!;
}

describe('假期类型管理（P1 Task 7）', () => {
  it('演示态装载 8 条种子并渲染计薪/单位/引用计数', async () => {
    const wrapper = await mountLoaded(LeaveType);
    expect(hdb.leaveTypes).toHaveLength(8);
    expect(wrapper.findAll('tbody tr')).toHaveLength(8);
    const text = wrapper.text();
    expect(text).toContain('年假');
    expect(text).toContain('事假');
    expect(text).toContain('半天');
    expect(text).toContain('小时');
    const rows = (wrapper.vm as any).typeRows as any[];
    // LT1 被年假余额（175 人）与 AR1 单据引用；LT3 病假无余额无单据
    expect(rows.find(r => r.id === 'LT1').refCount).toBeGreaterThan(0);
    expect(rows.find(r => r.id === 'LT3').refCount).toBe(0);
  });
  it('新建类型：布尔语义选项转 DTO 布尔入库并留痕', async () => {
    const wrapper = await mountLoaded(LeaveType);
    await clickWrapperButton(wrapper, '新建类型');
    emitForm(wrapper, NEW_TYPE);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.leaveTypes).toHaveLength(9);
    const added = hdb.leaveTypes[8];
    expect(added.name).toBe('育儿假');
    expect(added.paid).toBe(true);
    expect(added.needAttachment).toBe(true);
    expect(added.annualQuota).toBe(false);
    expect(added.minUnit).toBe('halfDay');
    expect(hdb.changeLogs.some(l => l.entity === 'leaveType' && l.entityId === added.id && l.field === '新增')).toBe(
      true
    );
    expect((wrapper.vm as any).editing).toBeNull();
  });
  it('名称必填门：空名拒绝保存零写入', async () => {
    const wrapper = await mountLoaded(LeaveType);
    await clickWrapperButton(wrapper, '新建类型');
    emitForm(wrapper, { ...NEW_TYPE, name: '' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.leaveTypes).toHaveLength(8);
    expect((wrapper.vm as any).editing).toBeTruthy();
  });
  it('计薪比例门：越界/非数拒绝，无薪类型比例收敛 0', async () => {
    const wrapper = await mountLoaded(LeaveType);
    await clickWrapperButton(wrapper, '新建类型');
    emitForm(wrapper, { ...NEW_TYPE, payRatio: 1.5 });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.leaveTypes).toHaveLength(8);
    expect(document.body.textContent).toContain('0~1');
    emitForm(wrapper, { ...NEW_TYPE, payRatio: Number.NaN });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.leaveTypes).toHaveLength(8);
    expect(document.body.textContent).toContain('有效数字');
    // 无薪（paid='0'）残留比例不得入库：保存层收敛 0（考勤组非固定班清 shiftId 同口径）
    emitForm(wrapper, { ...NEW_TYPE, paid: '0', payRatio: 0.8 });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.leaveTypes).toHaveLength(9);
    expect(hdb.leaveTypes[8].paid).toBe(false);
    expect(hdb.leaveTypes[8].payRatio).toBe(0);
  });
  it('编辑类型：布尔回显为选项值，写回真源并留痕', async () => {
    const wrapper = await mountLoaded(LeaveType);
    const lt3 = hdb.leaveTypes[2];
    (wrapper.vm as any).openEdit(lt3);
    await nextTick();
    expect((wrapper.vm as any).editing.paid).toBe('1');
    expect((wrapper.vm as any).editing.needAttachment).toBe('1');
    emitForm(wrapper, { payRatio: 0.7 });
    await nextTick();
    await clickBodyButton('保存');
    expect(lt3.payRatio).toBe(0.7);
    expect(lt3.paid).toBe(true);
    expect(hdb.changeLogs.some(l => l.entity === 'leaveType' && l.entityId === lt3.id && l.after.includes('0.7'))).toBe(
      true
    );
  });
  it('引用禁删：被余额或单据引用的类型删除被拒不产生留痕', async () => {
    const wrapper = await mountLoaded(LeaveType);
    // LT1 被余额引用；LT2 被事假单据引用（AR6）
    await (wrapper.vm as any).removeType(hdb.leaveTypes[0]);
    await flushPromises();
    expect(hdb.leaveTypes).toHaveLength(8);
    expect(document.body.textContent).toContain('引用');
    await (wrapper.vm as any).removeType(hdb.leaveTypes[1]);
    await flushPromises();
    expect(hdb.leaveTypes).toHaveLength(8);
    expect(hdb.changeLogs.some(l => l.entity === 'leaveType' && l.field === '删除')).toBe(false);
  });
  it('删除无引用类型：删除留痕，撤销恢复原位；降权后撤销被拦（R42）', async () => {
    const wrapper = await mountLoaded(LeaveType);
    await clickWrapperButton(wrapper, '新建类型');
    emitForm(wrapper, NEW_TYPE);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.leaveTypes[8];
    await (wrapper.vm as any).removeType(added);
    await flushPromises();
    expect(hdb.leaveTypes).toHaveLength(8);
    expect(hdb.changeLogs.some(l => l.entity === 'leaveType' && l.entityId === added.id && l.field === '删除')).toBe(
      true
    );
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.leaveTypes).toHaveLength(9);
    expect(hdb.leaveTypes[8].id).toBe(added.id);
    expect(
      hdb.changeLogs.some(l => l.entity === 'leaveType' && l.entityId === added.id && l.field === '撤销删除')
    ).toBe(true);
    // 再删一次，toast 存续期降为 employee：撤销闭包权限复核拦截，零恢复零留痕
    await (wrapper.vm as any).removeType(added);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.leaveTypes.some(t => t.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无类型写入口，直调保存/删除被拒，编辑弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(LeaveType);
    await flushPromises();
    await nextTick();
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建类型')).toBe(false);
    expect(wrapper.findAll('tbody button')).toHaveLength(0);
    const before = hdb.leaveTypes.length;
    await (wrapper.vm as any).removeType(hdb.leaveTypes[2]);
    expect(hdb.leaveTypes).toHaveLength(before);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    (wrapper.vm as any).openCreate();
    expect((wrapper.vm as any).editing).toBeNull();
    // 残留模型直调路径：手工置入编辑模型后直调保存，仍被权限门拒绝且零写入
    (wrapper.vm as any).editing = { ...NEW_TYPE };
    await (wrapper.vm as any).saveType();
    expect(hdb.leaveTypes).toHaveLength(before);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    // R29：hrAdmin 打开编辑弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    (wrapper.vm as any).openEdit(hdb.leaveTypes[0]);
    await nextTick();
    expect((wrapper.vm as any).editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect((wrapper.vm as any).editing).toBeNull();
  });
});

describe('假期余额账本（P1 Task 7）', () => {
  it('演示态装载余额并渲染剩余=quota-used-frozen；U2 余额 0 / U3 恰 5 天边界', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    const rows = (wrapper.vm as any).balanceRows as any[];
    expect(rows).toHaveLength(hdb.leaveBalances.length);
    const u2 = rows.find(r => r.userId === 'U2' && r.leaveTypeId === 'LT1');
    const u3 = rows.find(r => r.userId === 'U3' && r.leaveTypeId === 'LT1');
    expect(u2.remain).toBe(0);
    expect(u3.remain).toBe(5);
    expect(wrapper.text()).toContain('年假');
    expect(wrapper.text()).toContain('调休');
  });
  it('员工/类型/年度筛选：命中收窄，无命中空态不塌陷', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    const vm = wrapper.vm as any;
    vm.filterUserId = 'U3';
    await nextTick();
    expect(vm.filteredRows).toHaveLength(2);
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
    vm.filterUserId = null;
    vm.filterTypeId = 'LT8';
    await nextTick();
    expect(vm.filteredRows.every((r: any) => r.leaveTypeId === 'LT8')).toBe(true);
    vm.filterTypeId = null;
    vm.filterYear = SEED_YEAR - 1;
    await nextTick();
    expect(vm.filteredRows).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无数据');
    vm.filterYear = null;
    await nextTick();
    expect(vm.filteredRows).toHaveLength(hdb.leaveBalances.length);
  });
  it('阶梯发放（TC-ATT-11）：9年11个月→5 / 恰10年→10 / 恰20年→15，grant 流水+留痕闭环', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    // 种子 U2 司龄 9 年 11 个月（119 整月）：必须落 5 天档而非 10 天档
    // 恰 10/20 整年构造（月日同今天），任何运行日周年取整确定
    hdb.employees.find(e => e.id === 'U1')!.workStartDate = yearsAgoExact(10);
    hdb.employees.find(e => e.id === 'U3')!.workStartDate = yearsAgoExact(20);
    const cases: [string, number][] = [
      ['U2', 5],
      ['U1', 10],
      ['U3', 15]
    ];
    for (const [userId, quota] of cases) {
      (wrapper.vm as any).openGrant();
      await nextTick();
      emitForm(wrapper, { userId, leaveTypeId: 'LT1', year: SEED_YEAR + 1 });
      await nextTick();
      // eslint-disable-next-line no-await-in-loop -- 逐档串行发放，弹窗开合有先后依赖
      await clickBodyButton('保存');
      const bal = hdb.leaveBalances.find(
        b => b.userId === userId && b.leaveTypeId === 'LT1' && b.year === SEED_YEAR + 1
      );
      expect(bal, `${userId} 次年余额应已创建`).toBeTruthy();
      expect(bal!.quota).toBe(quota);
      expect(bal!.used).toBe(0);
      expect(bal!.frozen).toBe(0);
      const log = hdb.leaveBalanceLogs.find(l => l.balanceId === bal!.id);
      expect(log).toBeTruthy();
      expect(log!.kind).toBe('grant');
      expect(log!.amount).toBe(quota);
      // R16：流水时刻本地时钟口径（与 localTimestamp 同日）
      expect(log!.time.slice(0, 10)).toBe(localTimestamp().slice(0, 10));
      expect(
        hdb.changeLogs.some(l => l.entity === 'leaveBalance' && l.entityId === bal!.id && l.field === '发放')
      ).toBe(true);
    }
  });
  it('发放类型仅限年度额度类型；重复发放同年同类型拒绝零写入', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    const options = (wrapper.vm as any).grantTypeOptions as any[];
    expect(options.map(o => o.value)).toEqual(['LT1']);
    const balances = hdb.leaveBalances.length;
    const logs = hdb.leaveBalanceLogs.length;
    (wrapper.vm as any).openGrant();
    await nextTick();
    emitForm(wrapper, { userId: 'U1', leaveTypeId: 'LT1', year: SEED_YEAR });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.leaveBalances).toHaveLength(balances);
    expect(hdb.leaveBalanceLogs).toHaveLength(logs);
    expect(document.body.textContent).toContain('禁止重复发放');
    expect((wrapper.vm as any).granting).toBeTruthy();
  });
  it('司龄守卫：未满 1 年不发放；workStartDate 无效 NaN 守卫拒绝（T2 交接）', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    hdb.employees.find(e => e.id === 'U4')!.workStartDate = SEED_TODAY;
    hdb.employees.find(e => e.id === 'U5')!.workStartDate = '';
    const balances = hdb.leaveBalances.length;
    for (const [userId, msg] of [
      ['U4', '未满 1 年'],
      ['U5', '工作年限']
    ] as [string, string][]) {
      (wrapper.vm as any).openGrant();
      await nextTick();
      emitForm(wrapper, { userId, leaveTypeId: 'LT1', year: SEED_YEAR + 1 });
      await nextTick();
      // eslint-disable-next-line no-await-in-loop -- 两个守卫分支串行验证
      await clickBodyButton('保存');
      expect(hdb.leaveBalances).toHaveLength(balances);
      expect(document.body.textContent).toContain(msg);
    }
  });
  it('流水抽屉：按 balanceId 倒序渲染 grant/deduct，溯源单据可见；新发放流水即时闭环', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    const vm = wrapper.vm as any;
    const u5 = vm.balanceRows.find((r: any) => r.userId === 'U5' && r.leaveTypeId === 'LT1');
    vm.openLogs(u5);
    await flushPromises();
    await nextTick();
    // 流水投影拆在 leave-balance-logs.vue 子组件（主页超 500 行按规范拆分），条目断言取子组件 vm。
    const logs = wrapper.findComponent(LeaveBalanceLogs);
    expect(logs.exists()).toBe(true);
    const items = logs.vm.items as any[];
    expect(items).toHaveLength(2);
    // deduct 今日 10:00 晚于 grant 年初 → 倒序首条为扣减，溯源 AR1
    expect(items[0].title).toContain('扣减');
    expect(items[1].title).toContain('发放');
    expect(document.body.textContent).toContain('AR1');
    vm.logBalance = null;
    await nextTick();
    // 新发放一笔次年年假 → 新余额抽屉仅一条 grant 流水
    vm.openGrant();
    await nextTick();
    emitForm(wrapper, { userId: 'U5', leaveTypeId: 'LT1', year: SEED_YEAR + 1 });
    await nextTick();
    await clickBodyButton('保存');
    const bal = hdb.leaveBalances.find(b => b.userId === 'U5' && b.year === SEED_YEAR + 1)!;
    vm.openLogs({ id: bal.id });
    await flushPromises();
    await nextTick();
    expect(logs.vm.items).toHaveLength(1);
    expect((logs.vm.items as any[])[0].title).toContain('发放');
    expect((logs.vm.items as any[])[0].title).toContain('5');
  });
  it('离职结算（TC-ATT-12）：settleAnnual 折算写 settle 流水，余额关闭剩余归零+留痕', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    // T10 携带（T7 交接）：手动结算仅离职员工——先置离职再走结算入口
    hdb.employees.find(e => e.id === 'U3')!.empStatus = 'left';
    const bal = annualBalanceOf('U3');
    const lastWorkDate = `${SEED_YEAR}-07-01`;
    const expected = settleAnnual({ ...bal }, lastWorkDate);
    (wrapper.vm as any).openSettle();
    await nextTick();
    emitForm(wrapper, { userId: 'U3', lastWorkDate });
    await nextTick();
    await clickBodyButton('保存');
    const log = hdb.leaveBalanceLogs.find(l => l.balanceId === bal.id && l.kind === 'settle');
    expect(log).toBeTruthy();
    expect(log!.amount).toBe(expected);
    // 账本闭环：结算后该年度年假关闭，剩余=quota-used-frozen=0
    expect(bal.quota).toBe(bal.used);
    const row = (wrapper.vm as any).balanceRows.find((r: any) => r.id === bal.id);
    expect(row.remain).toBe(0);
    expect(
      hdb.changeLogs.some(l => l.entity === 'leaveBalance' && l.entityId === bal.id && l.field === '离职结算')
    ).toBe(true);
    expect((wrapper.vm as any).settling).toBeNull();
  });
  it('结算年份校验：最后工作日年份与余额年度不一致拒绝零写入（T2 交接）', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    hdb.employees.find(e => e.id === 'U3')!.empStatus = 'left';
    const bal = annualBalanceOf('U3');
    const quota = bal.quota;
    const logs = hdb.leaveBalanceLogs.length;
    (wrapper.vm as any).openSettle();
    await nextTick();
    emitForm(wrapper, { userId: 'U3', lastWorkDate: `${SEED_YEAR - 1}-07-01` });
    await nextTick();
    await clickBodyButton('保存');
    expect(bal.quota).toBe(quota);
    expect(hdb.leaveBalanceLogs).toHaveLength(logs);
    expect(document.body.textContent).toContain('年度');
    expect((wrapper.vm as any).settling).toBeTruthy();
  });
  it('结算守卫：同年重复结算拒绝；存在审批中冻结拒绝', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    hdb.employees.find(e => e.id === 'U3')!.empStatus = 'left';
    hdb.employees.find(e => e.id === 'U4')!.empStatus = 'left';
    const vm = wrapper.vm as any;
    vm.openSettle();
    await nextTick();
    emitForm(wrapper, { userId: 'U3', lastWorkDate: `${SEED_YEAR}-07-01` });
    await nextTick();
    await clickBodyButton('保存');
    const settleLogs = hdb.leaveBalanceLogs.filter(l => l.kind === 'settle').length;
    vm.openSettle();
    await nextTick();
    emitForm(wrapper, { userId: 'U3', lastWorkDate: `${SEED_YEAR}-08-01` });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.leaveBalanceLogs.filter(l => l.kind === 'settle')).toHaveLength(settleLogs);
    expect(document.body.textContent).toContain('已结算');
    // U4 年假置冻结 1 天：在途单据未决不得结算
    annualBalanceOf('U4').frozen = 1;
    vm.openSettle();
    await nextTick();
    emitForm(wrapper, { userId: 'U4', lastWorkDate: `${SEED_YEAR}-07-01` });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.leaveBalanceLogs.filter(l => l.kind === 'settle')).toHaveLength(settleLogs);
    expect(document.body.textContent).toContain('冻结');
  });
  it('结算状态门（T10 携带/T7 交接）：在职员工手动结算拒绝零写入，离职联动兜底', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    const bal = annualBalanceOf('U3'); // U3 种子在职（regular/probation）
    const quota = bal.quota;
    const logs = hdb.leaveBalanceLogs.length;
    (wrapper.vm as any).openSettle();
    await nextTick();
    emitForm(wrapper, { userId: 'U3', lastWorkDate: `${SEED_YEAR}-07-01` });
    await nextTick();
    await clickBodyButton('保存');
    expect(bal.quota).toBe(quota);
    expect(hdb.leaveBalanceLogs).toHaveLength(logs);
    expect(document.body.textContent).toContain('仅离职员工');
    expect((wrapper.vm as any).settling).toBeTruthy();
  });
  it('employee/deptManager 无发放结算入口，直调被拒零写入，弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(LeaveBalance);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(wrapper.findAll('button').some((b: any) => b.text() === '发放年假')).toBe(false);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '离职结算')).toBe(false);
    // 查看权不受影响：列表与流水入口仍在（ATT_VIEW）
    expect(wrapper.findAll('tbody tr').length).toBeGreaterThan(0);
    expect(wrapper.findAll('tbody button').some((b: any) => b.text() === '流水')).toBe(true);
    const balances = hdb.leaveBalances.length;
    const logs = hdb.leaveBalanceLogs.length;
    vm.granting = { userId: 'U1', leaveTypeId: 'LT1', year: SEED_YEAR + 1 };
    await vm.saveGrant();
    vm.settling = { userId: 'U3', lastWorkDate: `${SEED_YEAR}-07-01` };
    await vm.saveSettle();
    expect(hdb.leaveBalances).toHaveLength(balances);
    expect(hdb.leaveBalanceLogs).toHaveLength(logs);
    expect(document.body.textContent).toContain('无余额管理权限');
    // R29：hrAdmin 打开发放/结算弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openGrant();
    await nextTick();
    expect(vm.granting).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.granting).toBeNull();
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openSettle();
    await nextTick();
    expect(vm.settling).toBeTruthy();
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.settling).toBeNull();
    expect(wrapper.findAll('button').some((b: any) => b.text() === '发放年假')).toBe(false);
  });
  it('后台态发放：经 backendWrite 路由不本地双写；in-flight 守卫拒绝并发进入（R44）', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    // 切后台态但不重载源数组：员工/类型仍为种子供校验（att-punch.spec.ts 同口径）。
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: Record<string, any[]> = { leaveBalance: [], leaveBalanceLog: [] };
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openGrant();
    await nextTick();
    emitForm(wrapper, { userId: 'U1', leaveTypeId: 'LT1', year: SEED_YEAR + 1 });
    await nextTick();
    const changeLogs = hdb.changeLogs.length;
    const p1 = vm.saveGrant();
    const p2 = vm.saveGrant(); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    // 余额+流水各一次 create，第二次进入被守卫拒绝不重复提交
    expect(hrCreate).toHaveBeenCalledTimes(2);
    expect(
      vi
        .mocked(hrCreate)
        .mock.calls.map(c => c[0])
        .sort()
    ).toEqual(['leaveBalance', 'leaveBalanceLog']);
    expect(toasts.value.some(t => t.text === '余额写入进行中')).toBe(true);
    // 回填后本地表即后台表：不本地双写、不本地留痕（后台态留痕由后端事务负责）
    expect(hdb.leaveBalances.some(b => b.userId === 'U1' && b.year === SEED_YEAR + 1)).toBe(true);
    expect(hdb.changeLogs.slice(changeLogs).filter(l => l.entity === 'leaveBalance')).toHaveLength(0);
  });
  it('后台态结算失败链（I1）：流水 create 失败即中止不关闭余额，弹窗保留重试成功闭环', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    hdb.employees.find(e => e.id === 'U3')!.empStatus = 'left';
    const bal = annualBalanceOf('U3');
    const quotaBefore = bal.quota;
    const usedBefore = bal.used;
    const lastWorkDate = `${SEED_YEAR}-07-01`;
    const expected = settleAnnual({ ...bal }, lastWorkDate);
    // 切后台态但不重载源数组：后台表以当前种子行为底本（含 U3 年假余额），失败/成功回填均替换数组。
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: Record<string, any[]> = {
      leaveBalance: hdb.leaveBalances.map(b => ({ ...b })),
      leaveBalanceLog: hdb.leaveBalanceLogs.map(l => ({ ...l }))
    };
    // 首笔 settle 流水 create reject 一次（backendWrite catch 吞错仍返回 true 的存量契约）。
    let failLogOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'leaveBalanceLog' && failLogOnce) {
        failLogOnce = false;
        throw new Error('backend down');
      }
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openSettle();
    await nextTick();
    emitForm(wrapper, { userId: 'U3', lastWorkDate });
    await nextTick();
    await clickBodyButton('保存');
    // 流水失败 → 中止成对链：余额 update 未发出、余额未关闭、无 settle 流水，弹窗保留可重试
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hdb.leaveBalances.find(b => b.id === bal.id)!.quota).toBe(quotaBefore);
    expect(hdb.leaveBalanceLogs.some(l => l.balanceId === bal.id && l.kind === 'settle')).toBe(false);
    expect(vm.settling).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    // 重试：流水成功 → 余额关闭 + settle 流水回填闭环，弹窗关闭
    await clickBodyButton('保存');
    const current = hdb.leaveBalances.find(b => b.id === bal.id)!;
    expect(current.quota).toBe(usedBefore);
    const log = hdb.leaveBalanceLogs.find(l => l.balanceId === bal.id && l.kind === 'settle');
    expect(log).toBeTruthy();
    expect(log!.amount).toBe(expected);
    expect(vm.settling).toBeNull();
  });
  it('后台态发放失败链（I1）：余额 create 失败不发流水，弹窗保留重试成功闭环', async () => {
    const wrapper = await mountLoaded(LeaveBalance);
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: Record<string, any[]> = { leaveBalance: [], leaveBalanceLog: [] };
    let failBalanceOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'leaveBalance' && failBalanceOnce) {
        failBalanceOnce = false;
        throw new Error('backend down');
      }
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openGrant();
    await nextTick();
    emitForm(wrapper, { userId: 'U1', leaveTypeId: 'LT1', year: SEED_YEAR + 1 });
    await nextTick();
    await clickBodyButton('保存');
    // 余额失败 → 不继续发流水（否则后台流水永久缺口）、不本地双写，弹窗保留可重试
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vi.mocked(hrCreate).mock.calls[0][0]).toBe('leaveBalance');
    expect(hdb.leaveBalances.some(b => b.userId === 'U1' && b.year === SEED_YEAR + 1)).toBe(false);
    expect(vm.granting).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    // 重试：两笔均成功 → 余额+grant 流水回填闭环，弹窗关闭
    await clickBodyButton('保存');
    const bal = hdb.leaveBalances.find(b => b.userId === 'U1' && b.year === SEED_YEAR + 1);
    expect(bal).toBeTruthy();
    const log = hdb.leaveBalanceLogs.find(l => l.balanceId === bal!.id && l.kind === 'grant');
    expect(log).toBeTruthy();
    expect(vm.granting).toBeNull();
  });
});
