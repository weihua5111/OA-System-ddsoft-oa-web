// tests/unit/views/hr/att-request.spec.ts
// 20261116-chenweihua：假勤单据中心页面级契约（P1 Task 8，FR-ATT-07 / TC-ATT-04/05/06/07 页面侧）：
// 统一列表 kind 标签+kind/员工/状态筛选；新建抽屉 sections 按 kind 动态；hours 实时展示；
// 请假提交冻结→审批→生效扣减全链路；余额不足拒绝提交；驳回/撤销解冻不重复；
// 加班 compensatory 仅休息日可选+倍率自动展示+生效调休入账；补卡生效写 manual 打卡；
// datetime 格式门；R31 越权审批/生效零写入、R29 授权收回关抽屉、R32 状态门先于路由、R44 in-flight 守卫。
// 测试侧兜底（组件本体不背，同 onboarding.spec.ts/att-shift.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NDrawer 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth；
// 4) NDrawer teleport 到 body，抽屉内按钮/文本断言统一走 document.body；
// 5) transition stubs:false 还原真 Transition（att-shift.spec.ts 先例，焦点陷阱结构正确）。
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
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrUpdate } from '@/service/api/hr';
import { hrAttAction } from '@/service/api/hr-actions';
import Request from '@/views/hr/attendance/request.vue';
import HrDocDrawer from '@/views/hr/components/hr-doc-drawer.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { SEED_TODAY } from '@/views/hr/demo/seed';
import { balanceOf } from '@/views/hr/demo/attendance-effects';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：假勤六端点/核心单据动作/月报端点替身（attendance-effects/doc-actions/source 传递依赖）。
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrDocAction: vi.fn().mockResolvedValue(undefined),
  hrAttAction: vi.fn().mockResolvedValue(undefined),
  hrRecalcDaily: vi.fn().mockResolvedValue(null),
  hrRefreshMonthly: vi.fn().mockResolvedValue(undefined),
  hrLockMonthly: vi.fn().mockResolvedValue(undefined)
}));
// T10 携带（T9 交接）：「去补卡」query 预设用例需可控 query，路由替身升级为 hoisted 可变对象。
// T10 审查 I1：replace 替身同步清 routeMock.query，模拟真实路由「消费即清预设」后的 URL 语义。
const routeMock = vi.hoisted(() => ({ query: {} as Record<string, string> }));
const routerMock = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => routeMock, useRouter: () => routerMock }));
// R32/R44 用例需后台态鉴权放行以隔离权限门；默认 false 与先例一致（演示态不走 hasAuth）。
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
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
};

// 基准日相对种子年度构造（余额年度=SEED_TODAY 年）：种子年 6 月 1 日起第一个周一，周六=周一-2。
const YEAR = Number(SEED_TODAY.slice(0, 4));
function shiftFrom(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const ANCHOR = `${YEAR}-06-01`;
const MON = shiftFrom(ANCHOR, (1 - new Date(`${ANCHOR}T00:00:00Z`).getUTCDay() + 7) % 7);
const SAT = shiftFrom(MON, -2);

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
  routeMock.query = {};
  routerMock.replace.mockReset();
  routerMock.replace.mockImplementation(async ({ query }: any) => {
    routeMock.query = query ?? {};
  });
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  vi.mocked(hrUpdate).mockResolvedValue({} as any);
});

function mountPage() {
  const host = mount(defineComponent({ name: 'HrPageHost', render: () => h(Request) }), {
    attachTo: document.body,
    global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
  });
  wrappers.push(host);
  return host.findComponent(Request);
}
async function mountLoaded() {
  await reloadHrData();
  const wrapper = mountPage();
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
// 抽屉 teleport 到 body，按钮不在 wrapper DOM 子树内，按文本在 body 全量定位。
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
function lastDoc() {
  return hdb.attRequests[hdb.attRequests.length - 1];
}
function logsOf(docId: string, kind: string) {
  return hdb.leaveBalanceLogs.filter(l => l.sourceDoc === docId && l.kind === kind);
}
// 新建请假单并填妥 U3 年假整日（8h=1 天，余额 5 天充足），返回单据行。
async function createLeave(wrapper: any, userId = 'U3') {
  await clickWrapperButton(wrapper, '新建单据');
  emitForm(wrapper, {
    userId,
    leaveTypeId: 'LT1',
    startTime: `${MON} 09:00`,
    endTime: `${MON} 18:00`,
    reason: '家中有事'
  });
  await nextTick();
  return lastDoc();
}

describe('假勤单据中心（P1 Task 8）', () => {
  it('演示态装载 10 条种子：kind 标签渲染，kind/员工/状态筛选命中', async () => {
    const wrapper = await mountLoaded();
    expect(hdb.attRequests).toHaveLength(10);
    expect(wrapper.findAll('tbody tr')).toHaveLength(10);
    const text = wrapper.text();
    ['请假', '出差', '外出', '加班', '补卡'].forEach(k => expect(text).toContain(k));
    const vm = wrapper.vm as any;
    vm.filterKind = 'overtime';
    await nextTick();
    expect(vm.filteredRows).toHaveLength(2);
    vm.filterKind = null;
    vm.filterStatus = 'effected';
    await nextTick();
    expect(vm.filteredRows).toHaveLength(3);
    vm.filterStatus = null;
    vm.filterUserId = 'U5';
    await nextTick();
    expect(vm.filteredRows).toHaveLength(1);
  });
  it('筛选无命中空态不塌陷（NEmpty 固定高度容器）', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    vm.filterUserId = 'U999';
    await nextTick();
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    expect(wrapper.find('.hr-crud__empty').exists()).toBe(true);
  });
  it('新建请假：抽屉动态 sections+hours 实时展示，提交送审冻结余额写 freeze 流水', async () => {
    const wrapper = await mountLoaded();
    const doc = await createLeave(wrapper);
    expect(doc.status).toBe('draft');
    expect(doc.kind).toBe('leave');
    expect(wrapper.findComponent(HrDocDrawer).props('show')).toBe(true);
    // hours 实时计算展示：整日扣午休 8h（标题内嵌预览，编辑/只读同口径）
    expect((wrapper.vm as any).hoursPreview).toBe(8);
    expect(document.body.textContent).toContain('8 小时');
    const keys = ((wrapper.vm as any).sections as any[]).flatMap(s => s.fields.map((f: any) => f.key));
    ['userId', 'leaveTypeId', 'startTime', 'endTime', 'reason', 'agentId', 'attachments'].forEach(k =>
      expect(keys).toContain(k)
    );
    await clickBodyButton('提交送审');
    expect(doc.status).toBe('pending');
    expect(doc.startTime).toBe(`${MON} 09:00:00`);
    expect(doc.hours).toBe(8);
    const b = balanceOf('U3', 'LT1', YEAR)!;
    expect(b.frozen).toBe(1);
    expect(logsOf(doc.id, 'freeze')).toHaveLength(1);
  });
  it('余额不足拒绝提交（TC-ATT-05）：U2 余额 0，状态保持 draft 零冻结', async () => {
    const wrapper = await mountLoaded();
    const doc = await createLeave(wrapper, 'U2');
    await clickBodyButton('提交送审');
    expect(doc.status).toBe('draft');
    expect(balanceOf('U2', 'LT1', YEAR)!.frozen).toBe(0);
    expect(logsOf(doc.id, 'freeze')).toHaveLength(0);
    expect(document.body.textContent).toContain('余额不足');
  });
  it('全链路：提交→模拟审批通过→生效扣减 used 写 deduct+unfreeze 流水', async () => {
    const wrapper = await mountLoaded();
    const doc = await createLeave(wrapper);
    await clickBodyButton('提交送审');
    await clickBodyButton('模拟审批通过');
    expect(doc.status).toBe('approved');
    await clickBodyButton('生效');
    expect(doc.status).toBe('effected');
    const b = balanceOf('U3', 'LT1', YEAR)!;
    expect(b.used).toBe(1);
    expect(b.frozen).toBe(0);
    expect(logsOf(doc.id, 'deduct')).toHaveLength(1);
    expect(logsOf(doc.id, 'unfreeze')).toHaveLength(1);
    // 已生效单据的抽屉不再出现生效按钮（列表其他 approved 种子行的生效按钮不在此断言范围）
    const drawer = document.querySelector('.n-drawer');
    const btn = Array.from(drawer?.querySelectorAll('button') ?? []).find(
      el => (el.textContent ?? '').trim() === '生效'
    );
    expect(btn).toBeFalsy();
  });
  it('驳回解冻：frozen 归零写 unfreeze 流水；驳回后再撤销不重复解冻', async () => {
    const wrapper = await mountLoaded();
    const doc = await createLeave(wrapper);
    await clickBodyButton('提交送审');
    await clickBodyButton('模拟审批驳回');
    expect(doc.status).toBe('rejected');
    expect(balanceOf('U3', 'LT1', YEAR)!.frozen).toBe(0);
    expect(logsOf(doc.id, 'unfreeze')).toHaveLength(1);
    await clickBodyButton('撤销');
    expect(doc.status).toBe('cancelled');
    expect(logsOf(doc.id, 'unfreeze')).toHaveLength(1);
  });
  it('approved+reject 直调：状态迁移预检先于解冻，冻结不释放且不抛未处理异常', async () => {
    const wrapper = await mountLoaded();
    const doc = await createLeave(wrapper);
    await clickBodyButton('提交送审');
    await clickBodyButton('模拟审批通过');
    const b = balanceOf('U3', 'LT1', YEAR)!;
    expect(b.frozen).toBe(1);
    // approved 不允许 reject：预检拒绝须先于 unfreeze，否则先释放冻结再抛错（unhandled rejection）
    await (wrapper.vm as any).onAction('reject');
    expect(doc.status).toBe('approved');
    expect(b.frozen).toBe(1);
    expect(logsOf(doc.id, 'unfreeze')).toHaveLength(0);
    expect(document.body.textContent).toContain('不允许');
  });
  it('待审批撤销解冻：pending→cancelled 释放冻结', async () => {
    const wrapper = await mountLoaded();
    const doc = await createLeave(wrapper);
    await clickBodyButton('提交送审');
    await clickBodyButton('撤销');
    expect(doc.status).toBe('cancelled');
    expect(balanceOf('U3', 'LT1', YEAR)!.frozen).toBe(0);
    expect(logsOf(doc.id, 'unfreeze')).toHaveLength(1);
  });
  it('加班：倍率按 dayKind 自动展示，compensatory 仅休息日可选，生效调休 grant 入账', async () => {
    const wrapper = await mountLoaded();
    (wrapper.vm as any).createKind = 'overtime';
    await clickWrapperButton(wrapper, '新建单据');
    const doc = lastDoc();
    expect(doc.kind).toBe('overtime');
    emitForm(wrapper, { userId: 'U3', startTime: `${MON} 18:00`, endTime: `${MON} 21:00`, reason: '版本上线' });
    await nextTick();
    // 工作日：无调休开关，倍率 1.5 展示
    let keys = ((wrapper.vm as any).sections as any[]).flatMap(s => s.fields.map((f: any) => f.key));
    expect(keys).not.toContain('compensatory');
    expect(document.body.textContent).toContain('1.5');
    // 休息日：调休开关出现，倍率 2 展示
    emitForm(wrapper, { startTime: `${SAT} 09:00`, endTime: `${SAT} 17:00` });
    await nextTick();
    keys = ((wrapper.vm as any).sections as any[]).flatMap(s => s.fields.map((f: any) => f.key));
    expect(keys).toContain('compensatory');
    expect(document.body.textContent).toContain('×2');
    emitForm(wrapper, { compensatory: '1' });
    await nextTick();
    expect(doc.compensatory).toBe(true);
    const quotaBefore = balanceOf('U3', 'LT8', YEAR)!.quota;
    await clickBodyButton('提交送审');
    await clickBodyButton('模拟审批通过');
    await clickBodyButton('生效');
    expect(doc.status).toBe('effected');
    expect(doc.overtimeRate).toBe(2);
    expect(balanceOf('U3', 'LT8', YEAR)!.quota).toBe(quotaBefore + 1);
    expect(logsOf(doc.id, 'grant')).toHaveLength(1);
  });
  it('补卡：punchTime 字段承载，生效写 punchRecord(source=manual)', async () => {
    const wrapper = await mountLoaded();
    (wrapper.vm as any).createKind = 'punchFix';
    await clickWrapperButton(wrapper, '新建单据');
    const doc = lastDoc();
    const labels = ((wrapper.vm as any).sections as any[]).flatMap(s => s.fields.map((f: any) => f.label));
    expect(labels.some((l: string) => l.includes('补卡时间'))).toBe(true);
    emitForm(wrapper, { userId: 'U3', startTime: `${MON} 09:00`, reason: '忘打卡' });
    await nextTick();
    const before = hdb.punchRecords.length;
    await clickBodyButton('提交送审');
    await clickBodyButton('模拟审批通过');
    await clickBodyButton('生效');
    expect(doc.status).toBe('effected');
    expect(hdb.punchRecords).toHaveLength(before + 1);
    const rec = hdb.punchRecords[hdb.punchRecords.length - 1];
    expect(rec.source).toBe('manual');
    expect(rec.time).toBe(`${MON} 09:00:00`);
  });
  it('datetime 格式门：非 YYYY-MM-DD HH:mm 拒绝提交零冻结', async () => {
    const wrapper = await mountLoaded();
    await clickWrapperButton(wrapper, '新建单据');
    const doc = lastDoc();
    emitForm(wrapper, {
      userId: 'U3',
      leaveTypeId: 'LT1',
      startTime: `${MON} 9:00`,
      endTime: `${MON} 18:00`,
      reason: '事'
    });
    await nextTick();
    await clickBodyButton('提交送审');
    expect(doc.status).toBe('draft');
    expect(logsOf(doc.id, 'freeze')).toHaveLength(0);
    expect(document.body.textContent).toContain('格式');
  });
  it('只读抽屉展示名称而非裸 ID：年假/员工名/时长可读', async () => {
    const wrapper = await mountLoaded();
    (wrapper.vm as any).openDetail(hdb.attRequests[0]); // AR1 U5 年假已生效
    await nextTick();
    const body = document.body.textContent ?? '';
    expect(body).toContain('年假');
    expect(body).toContain('8 小时');
    expect(body).not.toContain('LT1');
  });
  it('R31：employee 可自助申请但无审批/生效权，直调被拒零写入', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage();
    await flushPromises();
    await nextTick();
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建单据')).toBe(true);
    const pending = hdb.attRequests.find(r => r.status === 'pending')!;
    (wrapper.vm as any).openDetail(pending);
    await nextTick();
    await (wrapper.vm as any).onAction('approve');
    expect(pending.status).toBe('pending');
    expect(document.body.textContent).toContain('无审批权限');
    const approved = hdb.attRequests.find(r => r.status === 'approved')!;
    const logsBefore = hdb.leaveBalanceLogs.length;
    await (wrapper.vm as any).effectDoc(approved);
    expect(approved.status).toBe('approved');
    expect(hdb.leaveBalanceLogs).toHaveLength(logsBefore);
    expect(document.body.textContent).toContain('无审批权限');
    // 部门主管有审批权：approve 放行
    setDemoRole('deptManager');
    await nextTick();
    await (wrapper.vm as any).onAction('approve');
    expect(pending.status).toBe('approved');
  });
  it('R29：授权收回即关闭残留编辑抽屉（后台态无权限）', async () => {
    const wrapper = await mountLoaded();
    await clickWrapperButton(wrapper, '新建单据');
    expect(wrapper.findComponent(HrDocDrawer).props('show')).toBe(true);
    setDemoMode(false);
    authMock.allow = false;
    await nextTick();
    expect(wrapper.findComponent(HrDocDrawer).props('show')).toBe(false);
  });
  it('R32：后台态生效状态门先于路由——draft/effected 单不发出 hrUpdate', async () => {
    const wrapper = await mountLoaded();
    setDemoMode(false);
    authMock.allow = true;
    const draft = hdb.attRequests.find(r => r.status === 'draft')!;
    await (wrapper.vm as any).effectDoc(draft);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('仅已审批通过');
    const effected = hdb.attRequests.find(r => r.status === 'effected')!;
    await (wrapper.vm as any).effectDoc(effected);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('已生效');
  });
  it('R44：后台态提交 in-flight 守卫拒绝并发进入，不重复路由（B4-T2 attRequest/submit 端点）', async () => {
    const wrapper = await mountLoaded();
    await createLeave(wrapper);
    setDemoMode(false);
    authMock.allow = true;
    vi.mocked(hrAttAction).mockClear();
    vi.mocked(hrAttAction).mockImplementation(async () => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
    });
    const vm = wrapper.vm as any;
    const p1 = vm.onAction('submit');
    const p2 = vm.onAction('submit'); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(toasts.value.some(t => t.text === '单据写入进行中')).toBe(true);
    // 提交走 attRequest 专用 submit 端点（冻结后端单事务），不再走通用 CRUD 编排
    expect(hrAttAction).toHaveBeenCalledTimes(1);
    expect(vi.mocked(hrAttAction).mock.calls[0][1]).toBe('submit');
    expect(hrUpdate).not.toHaveBeenCalled();
    vi.mocked(hrAttAction).mockReset().mockResolvedValue(undefined);
  });
});

describe('去补卡 query 预设（T9 交接/T10 携带）', () => {
  it('kind=punchFix：自动新建补卡草稿抽屉并预填员工/日期（09:00 缺省卡）', async () => {
    routeMock.query = { kind: 'punchFix', userId: 'U3', date: MON };
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    expect(vm.createKind).toBe('punchFix');
    expect(vm.show).toBe(true);
    expect(vm.current.kind).toBe('punchFix');
    expect(vm.current.status).toBe('draft');
    expect(vm.current.userId).toBe('U3');
    expect(vm.current.startTime).toBe(`${MON} 09:00`);
    expect(hdb.attRequests.some((r: any) => r.id === vm.current.id)).toBe(true);
  });
  it('非法员工/日期不预填；非 punchFix kind 与无 query 不自动开抽屉', async () => {
    routeMock.query = { kind: 'punchFix', userId: 'GHOST', date: 'bad-date' };
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    expect(vm.show).toBe(true);
    expect(vm.current.userId).toBe('');
    expect(vm.current.startTime).toBe('');
    routeMock.query = { kind: 'overtime' };
    const other = await mountLoaded();
    expect((other.vm as any).show).toBe(false);
    expect((other.vm as any).createKind).toBe('leave');
    routeMock.query = {};
    const plain = await mountLoaded();
    expect((plain.vm as any).show).toBe(false);
  });
  it('I1：消费即清 query（router.replace）；刷新/重复导航不重复建档', async () => {
    routeMock.query = { kind: 'punchFix', userId: 'U3', date: MON };
    const wrapper = await mountLoaded();
    expect((wrapper.vm as any).show).toBe(true);
    expect(routerMock.replace).toHaveBeenCalledWith({ query: {} });
    expect(routeMock.query).toEqual({});
    const count = hdb.attRequests.length;
    // F5/回退语义：URL 预设已被 replace 清除，重挂载（不重播种）不再建档不开抽屉
    const again = mountPage();
    await flushPromises();
    await nextTick();
    expect((again.vm as any).show).toBe(false);
    expect(hdb.attRequests).toHaveLength(count);
  });
  it('I1：后台态预设建档回填后按 id 重解析开抽屉预填（R39）；create 失败不弹孤儿抽屉', async () => {
    await reloadHrData();
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: Record<string, any[]> = {
      employee: hdb.employees.map(e => ({ ...e })),
      attRequest: hdb.attRequests.map(r => ({ ...r }))
    };
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      (backendRows[res] ??= []).push({ ...payload });
      return {};
    });
    await reloadHrData(); // 后台装载先行，避免与预设消费并发整轮 reload 竞态
    routeMock.query = { kind: 'punchFix', userId: 'U3', date: MON };
    const wrapper = mountPage();
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vi.mocked(hrCreate).mock.calls.some(c => c[0] === 'attRequest')).toBe(true);
    expect(vm.show).toBe(true);
    expect(vm.current.kind).toBe('punchFix');
    expect(vm.current.userId).toBe('U3');
    expect(vm.current.startTime).toBe(`${MON} 09:00`);
    // current 是回填真源行而非本地孤儿对象（R39 同口径）
    expect(vm.current).toBe(hdb.attRequests.find((r: any) => r.id === vm.current.id));
    expect(routeMock.query).toEqual({});
    // create 失败被吞错：回填缺行 → 按 id 重解析落空不弹抽屉，无本地草稿
    const count = hdb.attRequests.length;
    vi.mocked(hrCreate).mockRejectedValueOnce(new Error('backend down'));
    routeMock.query = { kind: 'punchFix', userId: 'U3', date: MON };
    const other = mountPage();
    await flushPromises();
    await nextTick();
    expect((other.vm as any).show).toBe(false);
    expect(hdb.attRequests).toHaveLength(count);
  });
});
