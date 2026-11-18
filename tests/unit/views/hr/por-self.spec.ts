// tests/unit/views/hr/por-self.spec.ts
// 20261117-chenweihua：自助门户前 4 页页面级契约（P4 Task 3，FR-POR-01/02 / TC-SEC-01）：
// 我的档案（本人只读投影+敏感字段本人可见留痕+关键字段单据驱动提示+受限字段维护申请只留痕不改档案）；
// 我的工资条（本人隔离 selfUserId 投影+签收幂等留痕+计税过程展开+本人金额不依赖 SALARY_VIEW）；
// 我的假期（本人余额剩余口径+流水抽屉溯源）；我的申请（本人列表/新建本人强制+提交冻结/撤销解冻+
// 余额不足拒绝+证明开具模板导出留痕，收入证明 SALARY_VIEW 授权预留）。
// 越权负向：POR_VIEW 页面守卫（deptManager 无码拒绝）；他人数据不进 DOM；直调他人写入口零写入零请求（R31）；
// R29 授权收回关抽屉/弹窗/清展开；R44 in-flight；后台态 syncFailed 数组身份判定失败链重试。
// 测试侧兜底（pay-payslip.spec.ts 先例）：真 N* 组件注册、ResizeObserver stub、useAuth mock 截断 router 链、
// auth store mock 提供登录 userId、teleport 弹层断言走 document.body、exportRows 替身不产生真实下载。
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
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import { hrMyPayslips, hrReceipt } from '@/service/api/hr-actions';
import * as authModule from '@/hooks/business/auth';
import MyProfile from '@/views/hr/portal/my-profile.vue';
import MyPayslip from '@/views/hr/portal/my-payslip.vue';
import MyLeave from '@/views/hr/portal/my-leave.vue';
import MyRequest from '@/views/hr/portal/my-request.vue';
import CertPanel from '@/views/hr/portal/my-request/cert-panel.vue';
import HrSensitive from '@/views/hr/components/hr-sensitive.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import { EDITABLE_BASIC_KEYS } from '@/views/hr/core/profile/meta';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { exportRows } from '@/views/hr/demo/hr-io';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
// 后台态登录 userId 替身：四页 selfUserId 在后台态以此为准（P2 payslip.vue:31-34 投影口径）。
const selfMock = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：专用动作端点替身（mine/receipt/假勤六端点/核心单据 effect+action，防真实请求）。
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrDocAction: vi.fn().mockResolvedValue(undefined),
  hrAttAction: vi.fn().mockResolvedValue(undefined),
  hrRecalcDaily: vi.fn().mockResolvedValue(null),
  hrRefreshMonthly: vi.fn().mockResolvedValue(undefined),
  hrLockMonthly: vi.fn().mockResolvedValue(undefined),
  hrReceipt: vi.fn().mockResolvedValue(undefined),
  hrMyPayslips: vi.fn().mockResolvedValue([])
}));
const routerMock = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {}, query: {} }), useRouter: () => routerMock }));
vi.mock('@/hooks/business/auth', async () => {
  const { ref } = await import('vue');
  const allow = ref(false);
  const codes = ref<Set<string> | null>(null);
  return {
    useAuth: () => ({ hasAuth: (c: string) => (codes.value ? codes.value.has(c) : allow.value) }),
    setAuthMock: (a: boolean, c: Set<string> | null) => {
      allow.value = a;
      codes.value = c;
    }
  };
});
vi.mock('@/store/modules/auth', () => ({
  useAuthStore: () => ({ userInfo: { user: { userId: selfMock.userId } } })
}));
vi.mock('@/views/hr/demo/hr-io', async importOriginal => {
  const mod = await importOriginal<typeof import('@/views/hr/demo/hr-io')>();
  return { ...mod, exportRows: vi.fn() };
});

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
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
};

const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
  setDemoMode(true);
  setDemoRole('hrAdmin');
  setAuth(false, null);
  selfMock.userId = '';
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  setAuth(false, null);
  selfMock.userId = '';
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  vi.mocked(hrRemove).mockReset();
  vi.mocked(hrReceipt).mockReset().mockResolvedValue(undefined);
  vi.mocked(hrMyPayslips).mockReset().mockResolvedValue([]);
  vi.mocked(exportRows).mockReset();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'PorSelfHost', render: () => h(page) }), {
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
async function mountEmployee(page: any) {
  await reloadHrData();
  setDemoRole('employee');
  const wrapper = mountPage(page);
  await flushPromises();
  await nextTick();
  return wrapper;
}
// 请假用例日期锚：下一个周一（本地日历日，严格晚于今天），保证工作日时长可推导；
// 跨年运行时该年度可能无种子余额，ensureAnnualBalance 补一本 5 天账（测试前置，不改实现）。
function pad(n: number): string {
  return String(n).padStart(2, '0');
}
function dayText(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function nextMonday(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
  return dayText(d);
}
function plusDays(date: string, n: number): string {
  const d = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
  d.setDate(d.getDate() + n);
  return dayText(d);
}
function ensureAnnualBalance(userId: string, year: number) {
  let bal = hdb.leaveBalances.find(b => b.userId === userId && b.leaveTypeId === 'LT1' && b.year === year);
  if (!bal) {
    bal = { id: `LB-T-${userId}-${year}`, userId, leaveTypeId: 'LT1', year, quota: 5, used: 0, frozen: 0 };
    hdb.leaveBalances.push(bal);
  }
  return bal;
}
function logsOf(entityId: string, suffix: string) {
  return hdb.changeLogs.filter(l => l.entityId === entityId && l.field.endsWith(suffix));
}

describe('我的档案（P4 Task 3，FR-POR-01）', () => {
  it('employee 本人只读投影：U1 档案+敏感字段本人可见且每次明文留痕+关键字段单据驱动提示', async () => {
    const wrapper = await mountEmployee(MyProfile);
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.selfUserId).toBe('U1');
    expect(vm.selfEmp.id).toBe('U1');
    const u1 = hdb.employees.find(e => e.id === 'U1')!;
    expect(wrapper.text()).toContain(u1.name);
    expect(wrapper.text()).toContain('由单据驱动变更');
    // 只读：无 HR 编辑入口
    expect(wrapper.text()).not.toContain('编辑基本信息');
    // 敏感字段本人可见（不依赖 PROFILE_EDIT），初始掩码，点击查看明文+留痕（R19）
    const sensitives = wrapper.findAllComponents(HrSensitive);
    expect(sensitives.length).toBe(3);
    sensitives.forEach(s => expect(s.props('canView')).toBe(true));
    expect(wrapper.text()).not.toContain(u1.phone);
    await sensitives[0].find('button').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain(u1.phone);
    const viewLogs = logsOf('U1', '(明文查看)');
    expect(viewLogs).toHaveLength(1);
    expect(viewLogs[0].field).toBe('phone(明文查看)');
    // 再次查看须重新留痕（HrSensitive 复位由组件契约保证，此处验证第二次点击仍留痕）
    await sensitives[1].find('button').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain(u1.idCard);
    expect(logsOf('U1', '(明文查看)')).toHaveLength(2);
  });
  it('受限字段维护申请：白名单六字段、只留痕不改档案、无变化不写噪声、关键字段不入表单', async () => {
    const wrapper = await mountEmployee(MyProfile);
    const vm = wrapper.vm as any;
    const u1 = hdb.employees.find(e => e.id === 'U1')!;
    const addressBefore = u1.address;
    const phoneBefore = u1.phone;
    vm.openRequest();
    await nextTick();
    expect(vm.showRequest).toBe(true);
    expect(Object.keys(vm.requestModel).sort()).toEqual([...EDITABLE_BASIC_KEYS].sort());
    const fieldKeys = vm.requestSections.flatMap((s: any) => s.fields.map((f: any) => f.key));
    expect(fieldKeys.every((k: string) => (EDITABLE_BASIC_KEYS as readonly string[]).includes(k))).toBe(true);
    expect(fieldKeys).not.toContain('deptId');
    expect(fieldKeys).not.toContain('empStatus');
    vm.requestModel = { ...vm.requestModel, address: '新地址1号', phone: '13900000000' };
    await vm.submitRequest();
    await flushPromises();
    // 申请≠生效：档案真源一字不动（生效须 HR PROFILE_EDIT 处理）
    expect(u1.address).toBe(addressBefore);
    expect(u1.phone).toBe(phoneBefore);
    const reqLogs = logsOf('U1', '(维护申请)');
    expect(reqLogs).toHaveLength(2);
    const addrLog = reqLogs.find(l => l.field === 'address(维护申请)')!;
    expect(addrLog.before).toBe(addressBefore);
    expect(addrLog.after).toBe('新地址1号');
    const phoneLog = reqLogs.find(l => l.field === 'phone(维护申请)')!;
    expect(phoneLog.before).toBe(phoneBefore);
    expect(phoneLog.after).toBe('13900000000');
    expect(toasts.value.some(t => t.type === 'success' && t.text === '维护申请已提交，待 HR 审核处理')).toBe(true);
    expect(vm.showRequest).toBe(false);
    // 未改动表单再申请：无变化不写噪声留痕（openRequest 从档案真源重建模型）
    vm.openRequest();
    await vm.submitRequest();
    expect(logsOf('U1', '(维护申请)')).toHaveLength(2);
    expect(toasts.value.some(t => t.type === 'info' && t.text === '维护申请内容无变化')).toBe(true);
  });
  it('越权与守卫：deptManager 无 POR_VIEW 拒绝且直调零写入；后台态 syncFailed 不写幻影台账重试闭环；R44', async () => {
    const wrapper = await mountLoaded(MyProfile);
    setDemoRole('deptManager');
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(false);
    expect(wrapper.text()).toContain('无自助门户访问权限');
    const logsBefore = hdb.changeLogs.length;
    vm.openRequest();
    expect(vm.showRequest).toBe(false);
    vm.requestModel = { address: '越权地址' };
    await vm.submitRequest();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(hdb.employees.find(e => e.id === 'U1')!.address).not.toBe('越权地址');
    // 后台态：登录 userId 投影 U6；维护申请经 changeLog 后台写入，失败不写本地幻影台账
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW]));
    selfMock.userId = 'U6';
    await nextTick();
    expect(vm.selfEmp.id).toBe('U6');
    const backendRows: Record<string, any[]> = { changeLog: hdb.changeLogs.map(l => ({ ...l })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'changeLog' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      (backendRows[res] ?? []).push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    vm.openRequest();
    vm.requestModel = { ...vm.requestModel, address: '后台新地址' };
    const logsBeforeBackend = hdb.changeLogs.length;
    await vm.submitRequest();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    expect(hdb.changeLogs).toHaveLength(logsBeforeBackend);
    vm.requestModel = { ...vm.requestModel, address: '后台新地址' };
    await vm.submitRequest();
    await flushPromises();
    expect(
      hdb.changeLogs.some(l => l.entityId === 'U6' && l.field === 'address(维护申请)' && l.after === '后台新地址')
    ).toBe(true);
    // R44：in-flight 第二击拒绝（单字段变更=单笔 create）
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      (backendRows[res] ?? []).push({ ...payload });
      return {};
    });
    vm.openRequest();
    vm.requestModel = { ...vm.requestModel, address: '并发地址' };
    const callsBefore = vi.mocked(hrCreate).mock.calls.length;
    const p1 = vm.submitRequest();
    const p2 = vm.submitRequest();
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(vi.mocked(hrCreate).mock.calls.length - callsBefore).toBe(1);
    expect(toasts.value.some(t => t.text === '维护申请写入进行中')).toBe(true);
  });
});

describe('我的工资条（P4 Task 3，FR-POR-01 / TC-SEC-01）', () => {
  it('employee 仅本人工资条：月份倒序、本人金额明文不依赖 SALARY_VIEW、展开见计税过程', async () => {
    const wrapper = await mountEmployee(MyPayslip);
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.selfUserId).toBe('U1');
    const mine = hdb.payrollDetails.filter(d => d.userId === 'U1');
    expect(mine.length).toBeGreaterThan(0);
    expect(vm.mySlips).toHaveLength(mine.length);
    expect(vm.mySlips.every((r: any) => r.userId === 'U1')).toBe(true);
    const months = vm.mySlips.map((r: any) => r.month);
    expect([...months].sort((a: string, b: string) => b.localeCompare(a))).toEqual(months);
    expect(wrapper.findAll('.hr-my-slip__card')).toHaveLength(mine.length);
    // 本人金额可见不依赖 SALARY_VIEW（employee 无该码，R49 本人例外）
    expect(vm.canSalary).toBe(false);
    expect(vm.mySlips[0].netText).toBe(String(vm.mySlips[0].net));
    expect(wrapper.text()).toContain(String(mine[0].net));
    // 他人明细不进 DOM
    const other = hdb.payrollDetails.find(d => d.userId !== 'U1')!;
    expect(wrapper.text()).not.toContain(String(other.net));
    vm.toggleExpand(vm.mySlips[0].id);
    await nextTick();
    expect(wrapper.text()).toContain('累计应纳税所得额');
    expect(wrapper.text()).toContain('已预缴');
    expect(wrapper.text()).toContain(String(vm.mySlips[0].gross));
    vm.toggleExpand(vm.mySlips[0].id);
    await nextTick();
    expect(wrapper.text()).not.toContain('累计应纳税所得额');
  });
  it('本人签收幂等留痕；他人明细直调拒写零留痕（R31）', async () => {
    const wrapper = await mountEmployee(MyPayslip);
    const vm = wrapper.vm as any;
    const slip = hdb.payrollDetails.find(d => d.userId === 'U1' && !d.receipt)!;
    expect(slip).toBeTruthy();
    await vm.signReceipt({ id: slip.id });
    expect(slip.receipt).toBe(true);
    expect(slip.receiptTime.slice(0, 10)).toBe(localTimestamp().slice(0, 10));
    expect(slip.receiptTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    const logs = hdb.changeLogs.filter(
      l => l.entity === 'payrollDetail' && l.entityId === slip.id && l.field === '签收'
    );
    expect(logs).toHaveLength(1);
    expect(logs[0].before).toBe('未签收');
    expect(logs[0].after).toContain('已签收');
    expect(toasts.value.some(t => t.type === 'success' && t.text === '签收成功')).toBe(true);
    await vm.signReceipt({ id: slip.id });
    expect(
      hdb.changeLogs.filter(l => l.entity === 'payrollDetail' && l.entityId === slip.id && l.field === '签收')
    ).toHaveLength(1);
    expect(toasts.value.some(t => t.type === 'info' && t.text === '该工资条已签收')).toBe(true);
    // 越权：他人明细签收零写入零留痕
    const other = hdb.payrollDetails.find(d => d.userId !== 'U1')!;
    const receiptBefore = other.receipt;
    const logsBefore = hdb.changeLogs.length;
    await vm.signReceipt({ id: other.id });
    expect(other.receipt).toBe(receiptBefore);
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无签收权限')).toBe(true);
  });
  it('后台态登录 userId 投影：U6 本人列表经 mine 端点，他人签收零请求，本人签收经 receipt 回填；失败重试同 id；R44', async () => {
    // B4-T2：本人列表改接 GET /hr/payrollDetail/mine（全月份，服务端登录态强制本人）。
    const mineRows = hdb.payrollDetails.filter(d => d.userId === 'U6').map(d => ({ ...d }));
    vi.mocked(hrMyPayslips).mockResolvedValue(mineRows);
    const wrapper = await mountLoaded(MyPayslip);
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW, HR_PERMS.PAY_PAYSLIP]));
    selfMock.userId = 'U6';
    await nextTick();
    await flushPromises();
    const vm = wrapper.vm as any;
    expect(vm.selfUserId).toBe('U6');
    expect(hrMyPayslips).toHaveBeenCalledWith(); // 全月份，不传 month
    expect(vm.mySlips).toHaveLength(mineRows.length);
    expect(vm.mySlips.every((r: any) => r.userId === 'U6')).toBe(true);
    const other = hdb.payrollDetails.find(d => d.userId === 'U1')!;
    await vm.signReceipt({ id: other.id });
    expect(hrReceipt).not.toHaveBeenCalled();
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(other.receipt).toBe(false);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无签收权限')).toBe(true);
    // 本人签收：receipt 失败不本地双写不留痕（全局请求层冒后端 msg），重试同 id 成功后重拉 mine
    let failOnce = true;
    vi.mocked(hrReceipt).mockImplementation(async (id: string) => {
      if (failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      const row = mineRows.find(d => d.id === id);
      if (row) {
        row.receipt = true;
        row.receiptTime = '2026-11-17 10:00:00';
      }
    });
    const own = mineRows.find(d => !d.receipt)!;
    const logsBefore = hdb.changeLogs.length;
    await vm.signReceipt({ id: own.id });
    await flushPromises();
    expect(mineRows.find(d => d.id === own.id)!.receipt).toBe(false);
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    await vm.signReceipt({ id: own.id });
    await flushPromises();
    expect(vm.mySlips.find((r: any) => r.id === own.id).receipt).toBe(true);
    expect(vi.mocked(hrReceipt).mock.calls.map(c => c[0])).toEqual([own.id, own.id]);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    // R44：in-flight 第二击拒绝
    vi.mocked(hrReceipt).mockImplementation(async (id: string) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const row = mineRows.find(d => d.id === id);
      if (row) row.receipt = true;
    });
    const unsigned = mineRows.filter(d => !d.receipt);
    const p1 = vm.signReceipt({ id: unsigned[0].id });
    const p2 = vm.signReceipt({ id: unsigned[0].id });
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(toasts.value.some(t => t.text === '签收写入进行中')).toBe(true);
  });
  it('R29 授权收回：POR_VIEW 收回清展开并拒绝；PAY_PAYSLIP 收回本人金额掩码且签收拒', async () => {
    const wrapper = await mountEmployee(MyPayslip);
    const vm = wrapper.vm as any;
    vm.toggleExpand(vm.mySlips[0].id);
    await nextTick();
    expect(vm.expanded.size).toBe(1);
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.canView).toBe(false);
    expect(vm.expanded.size).toBe(0);
    expect(wrapper.text()).toContain('无自助门户访问权限');
    expect(wrapper.findAll('.hr-my-slip__card')).toHaveLength(0);
    // 后台态仅 POR_VIEW 无 PAY_PAYSLIP：mine 不拉取零行（B4-T2），签收拒；补码后 mine 回填本人金额明文
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW]));
    selfMock.userId = 'U1';
    await nextTick();
    await flushPromises();
    expect(vm.mySlips).toHaveLength(0);
    expect(hrMyPayslips).not.toHaveBeenCalled();
    const own = hdb.payrollDetails.find(d => d.userId === 'U1' && !d.receipt)!;
    await vm.signReceipt({ id: own.id });
    expect(own.receipt).toBe(false);
    expect(hrReceipt).not.toHaveBeenCalled();
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无签收权限')).toBe(true);
    vi.mocked(hrMyPayslips).mockResolvedValue(hdb.payrollDetails.filter(d => d.userId === 'U1').map(d => ({ ...d })));
    setAuth(false, new Set([HR_PERMS.POR_VIEW, HR_PERMS.PAY_PAYSLIP]));
    await nextTick();
    await flushPromises();
    expect(vm.mySlips.length).toBeGreaterThan(0);
    expect(vm.mySlips[0].netText).toBe(String(vm.mySlips[0].net));
  });
});

describe('我的假期（P4 Task 3，FR-POR-01）', () => {
  it('本人余额+流水：剩余=quota-used-frozen、流水抽屉发放溯源、他人余额不进 DOM', async () => {
    const wrapper = await mountEmployee(MyLeave);
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.selfUserId).toBe('U1');
    const mine = hdb.leaveBalances.filter(b => b.userId === 'U1');
    expect(mine.length).toBeGreaterThan(0);
    expect(vm.myBalances).toHaveLength(mine.length);
    expect(vm.myBalances.every((r: any) => r.userId === 'U1')).toBe(true);
    vm.myBalances.forEach((r: any) => {
      const src = mine.find(b => b.id === r.id)!;
      expect(r.remain).toBe(Math.round((src.quota - src.used - src.frozen) * 100) / 100);
    });
    const annual = vm.myBalances.find((r: any) => r.typeName === '年假')!;
    expect(annual).toBeTruthy();
    vm.openLogs({ id: annual.id });
    await nextTick();
    await flushPromises();
    expect(vm.logBalance.id).toBe(annual.id);
    expect(document.body.textContent).toContain(`发放 ${annual.quota} 天`);
    // 他人余额不进 DOM（U5 年假账本有 deduct 溯源，姓名不得出现）
    const u5 = hdb.employees.find(e => e.id === 'U5')!;
    expect(wrapper.text()).not.toContain(u5.name);
    // 后台态未登录（userId 空）：本人列表为空不泄露任何余额，空态不塌陷
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW]));
    selfMock.userId = '';
    await nextTick();
    expect(vm.myBalances).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无数据');
  });
  it('越权：deptManager 无 POR_VIEW 拒绝；他人余额流水直调不打开（R31）', async () => {
    const wrapper = await mountEmployee(MyLeave);
    const vm = wrapper.vm as any;
    const otherBalance = hdb.leaveBalances.find(b => b.userId !== 'U1')!;
    vm.openLogs({ id: otherBalance.id });
    expect(vm.logBalance).toBeNull();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无权查看他人假期流水')).toBe(true);
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.canView).toBe(false);
    expect(wrapper.text()).toContain('无自助门户访问权限');
    const own = hdb.leaveBalances.find(b => b.userId === 'U1')!;
    vm.openLogs({ id: own.id });
    expect(vm.logBalance).toBeNull();
  });
});

describe('我的申请（P4 Task 3，FR-POR-01/02）', () => {
  it('本人列表空态不塌陷+新建本人强制：userId 锁定本人、提交冻结年假、撤销解冻', async () => {
    const wrapper = await mountEmployee(MyRequest);
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.selfUserId).toBe('U1');
    // 种子单据 userId 为 U5/U15/...，U1 无单据：空态不塌陷
    expect(vm.myRequests).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无数据');
    vm.createKind = 'leave';
    await vm.onCreate();
    await flushPromises();
    const doc = vm.current;
    expect(doc.status).toBe('draft');
    expect(doc.userId).toBe('U1');
    expect(vm.show).toBe(true);
    // 申请人选项锁定本人（不得可选他人）
    const userIdField = vm.sections.flatMap((s: any) => s.fields).find((f: any) => f.key === 'userId');
    expect(userIdField.options).toEqual([{ label: expect.any(String), value: 'U1' }]);
    const monday = nextMonday();
    const bal = ensureAnnualBalance('U1', Number(monday.slice(0, 4)));
    vm.onModelUpdate({
      leaveTypeId: 'LT1',
      startTime: `${monday} 09:00`,
      endTime: `${monday} 18:00`,
      reason: '年假一天'
    });
    // 表单写回不得把申请人改成他人（本人强制兜底）
    vm.onModelUpdate({ userId: 'U5' });
    expect(doc.userId).toBe('U1');
    await vm.onAction('submit');
    await flushPromises();
    expect(doc.status).toBe('pending');
    expect(doc.hours).toBe(8);
    expect(bal.frozen).toBe(1);
    expect(
      hdb.leaveBalanceLogs.some(l => l.balanceId === bal.id && l.kind === 'freeze' && l.sourceDoc === doc.id)
    ).toBe(true);
    await vm.onAction('cancel');
    await flushPromises();
    expect(doc.status).toBe('cancelled');
    expect(bal.frozen).toBe(0);
    expect(
      hdb.leaveBalanceLogs.some(l => l.balanceId === bal.id && l.kind === 'unfreeze' && l.sourceDoc === doc.id)
    ).toBe(true);
  });
  it('HR 驳回本人 pending 请假同步解冻（reject||cancel 双覆盖，attendance/request.vue:237 先例）', async () => {
    const wrapper = await mountEmployee(MyRequest);
    const vm = wrapper.vm as any;
    const monday = nextMonday();
    const bal = ensureAnnualBalance('U1', Number(monday.slice(0, 4)));
    vm.createKind = 'leave';
    await vm.onCreate();
    await flushPromises();
    const doc = vm.current;
    vm.onModelUpdate({
      leaveTypeId: 'LT1',
      startTime: `${monday} 09:00`,
      endTime: `${monday} 18:00`,
      reason: '年假一天'
    });
    await vm.onAction('submit');
    await flushPromises();
    expect(doc.status).toBe('pending');
    expect(bal.frozen).toBe(1);
    // hrAdmin 演示态持审批权，selfUserId 仍 U1：驳回本人单据须与撤销同口径解冻（仅 cancel 解冻会漏）
    setDemoRole('hrAdmin');
    await nextTick();
    await vm.onAction('reject');
    await flushPromises();
    expect(doc.status).toBe('rejected');
    expect(bal.frozen).toBe(0);
    expect(
      hdb.leaveBalanceLogs.some(l => l.balanceId === bal.id && l.kind === 'unfreeze' && l.sourceDoc === doc.id)
    ).toBe(true);
  });
  it('余额不足拒绝提交+他人单据直调拒（R31/TC-SEC）+生效特权拒', async () => {
    const wrapper = await mountEmployee(MyRequest);
    const vm = wrapper.vm as any;
    const monday = nextMonday();
    const bal = ensureAnnualBalance('U1', Number(monday.slice(0, 4)));
    vm.createKind = 'leave';
    await vm.onCreate();
    const doc = vm.current;
    // 周一至下周一共 6 个工作日=6 天 > 5 天额度：拒绝提交零冻结
    vm.onModelUpdate({
      leaveTypeId: 'LT1',
      startTime: `${monday} 09:00`,
      endTime: `${plusDays(monday, 7)} 18:00`,
      reason: '超额度年假'
    });
    await vm.onAction('submit');
    expect(doc.status).toBe('draft');
    expect(bal.frozen).toBe(0);
    expect(toasts.value.some(t => t.type === 'error' && t.text.includes('余额不足'))).toBe(true);
    // 他人单据：详情拒开、直调提交零写入
    const other = hdb.attRequests.find(r => r.userId !== 'U1')!;
    const otherStatus = other.status;
    vm.openDetail({ id: other.id });
    expect(vm.show).toBe(false);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无权查看他人申请')).toBe(true);
    vm.current = other;
    const logsBefore = hdb.changeLogs.length;
    await vm.onAction('submit');
    expect(other.status).toBe(otherStatus);
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无权操作他人申请')).toBe(true);
    // 生效是审批侧特权：employee 直调拒（R31 独立复核）
    vm.current = doc;
    await vm.onEffect();
    expect(doc.status).toBe('draft');
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无审批权限')).toBe(true);
  });
  it('证明开具：在职证明模板导出留痕；收入证明无 SALARY_VIEW 零导出仅申请留痕；授权后含月薪', async () => {
    const wrapper = await mountEmployee(MyRequest);
    const vm = wrapper.vm as any;
    const cert = wrapper.findComponent(CertPanel).vm as any;
    const u1 = hdb.employees.find(e => e.id === 'U1')!;
    vm.openCert();
    await nextTick();
    expect(cert.show).toBe(true);
    // 用途必填：空用途零导出零留痕
    cert.certPurpose = '  ';
    await cert.applyCert();
    expect(exportRows).not.toHaveBeenCalled();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '请填写证明用途')).toBe(true);
    // 在职证明：模板字段导出+留痕，不含薪酬
    cert.certKind = 'employment';
    cert.certPurpose = '签证办理';
    await cert.applyCert();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows, cols, filename] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(filename).toBe('在职证明');
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe(u1.name);
    expect(rows[0].employeeNo).toBe(u1.employeeNo);
    expect(rows[0].deptName).toBe(hdb.depts.find(d => d.id === u1.deptId)!.name);
    expect(rows[0].postName).toBe(hdb.posts.find(p => p.id === u1.postId)!.name);
    expect(rows[0].entryDate).toBe(u1.entryDate);
    expect(rows[0].purpose).toBe('签证办理');
    expect(rows[0].issueDate).toBe(localTimestamp().slice(0, 10));
    expect(cols.some((c: any) => c.key === 'monthlySalary')).toBe(false);
    expect(logsOf('U1', '').some(l => l.field === '在职证明开具' && l.after.includes('签证办理'))).toBe(true);
    // 收入证明：employee 无 SALARY_VIEW → 零导出，仅申请留痕待授权（FR-POR-02 预留）
    cert.certKind = 'income';
    await cert.applyCert();
    expect(exportRows).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.type === 'info' && t.text === '收入证明需薪酬授权，已记录申请待 HR 审批')).toBe(
      true
    );
    const incomeReq = logsOf('U1', '').find(l => l.field === '收入证明开具申请')!;
    expect(incomeReq.after).toContain('待薪酬授权审批');
    expect(incomeReq.after).not.toContain('9000');
    // 授权后（hrAdmin 演示态持 SALARY_VIEW，selfUserId 仍 U1）：收入证明含最新月薪
    setDemoRole('hrAdmin');
    await nextTick();
    // 冻结口径（hr-effects.latestSalaryOf）：排除绩效建议行+同日取后
    const latest = hdb.salaryHistory
      .filter(r => r.userId === 'U1' && r.sourceDoc !== '绩效建议')
      .sort((a, b) => a.effectDate.localeCompare(b.effectDate))
      .pop()!;
    await cert.applyCert();
    expect(exportRows).toHaveBeenCalledTimes(2);
    const [rows2, cols2, filename2] = vi.mocked(exportRows).mock.calls[1] as any[];
    expect(filename2).toBe('收入证明');
    expect(rows2[0].monthlySalary).toBe(latest.salary);
    expect(cols2.some((c: any) => c.key === 'monthlySalary' && c.title === '月薪（元）')).toBe(true);
    expect(logsOf('U1', '').some(l => l.field === '收入证明开具')).toBe(true);
  });
  it('收入证明月薪排除绩效建议行且同日取后（latestSalaryOf 冻结口径，定值）', async () => {
    const wrapper = await mountEmployee(MyRequest);
    const vm = wrapper.vm as any;
    const cert = wrapper.findComponent(CertPanel).vm as any;
    setDemoRole('hrAdmin');
    await nextTick();
    // 定值前置：清 U1 种子薪酬行，构造真源 8000→同日 9000/9500（取后）+ 更晚建议行 20000（须排除）
    hdb.salaryHistory
      .filter(r => r.userId === 'U1')
      .forEach(r => hdb.salaryHistory.splice(hdb.salaryHistory.indexOf(r), 1));
    hdb.salaryHistory.push(
      { id: 'SH-T3-1', userId: 'U1', effectDate: '2026-01-01', salary: 8000, sourceDoc: '入职定薪' },
      { id: 'SH-T3-2', userId: 'U1', effectDate: '2026-02-01', salary: 9000, sourceDoc: 'TR-T3-2' },
      { id: 'SH-T3-3', userId: 'U1', effectDate: '2026-02-01', salary: 9500, sourceDoc: 'TR-T3-3' },
      { id: 'SH-T3-4', userId: 'U1', effectDate: '2026-03-01', salary: 20000, sourceDoc: '绩效建议' }
    );
    vm.openCert();
    await nextTick();
    cert.certKind = 'income';
    cert.certPurpose = '贷款申请';
    await cert.applyCert();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows, , filename] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(filename).toBe('收入证明');
    // 取真源同日最后一条 9500，而非建议 20000 或同日首条 9000
    expect(rows[0].monthlySalary).toBe(9500);
  });
  it('后台态：登录 userId 投影 U6，他人单据提交零请求，本人新建经 hrCreate 回填重解析', async () => {
    const wrapper = await mountLoaded(MyRequest);
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW, HR_PERMS.ATT_REQUEST]));
    selfMock.userId = 'U6';
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.selfUserId).toBe('U6');
    const mine = hdb.attRequests.filter(r => r.userId === 'U6');
    expect(vm.myRequests).toHaveLength(mine.length);
    expect(vm.myRequests.every((r: any) => r.userId === 'U6')).toBe(true);
    const other = hdb.attRequests.find(r => r.userId !== 'U6')!;
    vm.current = other;
    await vm.onAction('submit');
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无权操作他人申请')).toBe(true);
    const backendRows: Record<string, any[]> = { attRequest: hdb.attRequests.map(r => ({ ...r })) };
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      (backendRows[res] ?? []).push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    vm.createKind = 'outing';
    await vm.onCreate();
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledTimes(1);
    const [res, payload] = vi.mocked(hrCreate).mock.calls[0] as any[];
    expect(res).toBe('attRequest');
    expect(payload.userId).toBe('U6');
    expect(vm.current.id).toBe(payload.id);
    expect(vm.current.userId).toBe('U6');
    expect(vm.show).toBe(true);
  });
  it('R29 授权收回关抽屉/证明弹窗；R44 新建并发第二击拒', async () => {
    const wrapper = await mountEmployee(MyRequest);
    const vm = wrapper.vm as any;
    const cert = wrapper.findComponent(CertPanel).vm as any;
    await vm.onCreate();
    expect(vm.show).toBe(true);
    vm.openCert();
    await nextTick();
    expect(cert.show).toBe(true);
    expect(document.body.textContent).toContain('生成并导出');
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.canView).toBe(false);
    expect(vm.show).toBe(false);
    // 证明面板随页面守卫 v-if 卸载，teleport 弹窗不得残留可见（R29）
    expect(document.body.textContent).not.toContain('生成并导出');
    expect(wrapper.text()).toContain('无自助门户访问权限');
    const logsBefore = hdb.changeLogs.length;
    await vm.onCreate();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无假勤申请权限')).toBe(true);
    // R44：后台态新建 in-flight 第二击拒绝
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW, HR_PERMS.ATT_REQUEST]));
    selfMock.userId = 'U6';
    await nextTick();
    const backendRows: Record<string, any[]> = { attRequest: hdb.attRequests.map(r => ({ ...r })) };
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      (backendRows[res] ?? []).push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    const p1 = vm.onCreate();
    const p2 = vm.onCreate();
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.text === '单据写入进行中')).toBe(true);
  });
});
