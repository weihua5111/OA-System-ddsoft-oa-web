// tests/unit/views/hr/pay-run.spec.ts
// 20261116-chenweihua：月度核算页面级契约（P2 Task 7，FR-PAY-05/06 / TC-PAY-08/09/13 / TC-ATT-10）：
// 核算单列表（月份/范围/状态/人数/合计掩码/发放时间）+新建（月份+部门 scope，草稿 id 一次生成）+
// 一键核算（未锁定阻断→异常清单抽屉逐人给因）+明细抽屉（逐人薪资项来源展开+计税过程七字段）+
// 发放登记（paidTime+凭证留痕）+paid 后重算阻断；
// SALARY_VIEW 展示掩码（列表合计+明细金额）+核算/重算留痕掩码（台账明文不得泄露）；
// R31 越权零写入、R29 授权收回关弹窗、R44 in-flight、后台态 syncFailed 失败链重试同 id。
// 测试侧兜底（pay-social.spec.ts 先例）：注册真 N* 组件（R6 只禁组件本体手动 import）、
// ResizeObserver stub、useAuth mock 截断 router 链、teleport 弹层断言走 document.body、还原真 Transition。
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
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NTag,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import { hrCreateRun, hrRunPayroll } from '@/service/api/hr-actions';
import * as authModule from '@/hooks/business/auth';
import PayrollRun from '@/views/hr/payroll/payroll-run.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { round2 } from '@/views/hr/demo/logic-payroll';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：核算流水线专用端点替身（payroll-effects/source 传递依赖一并替身）。
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrDocAction: vi.fn().mockResolvedValue(undefined),
  hrAttAction: vi.fn().mockResolvedValue(undefined),
  hrRecalcDaily: vi.fn().mockResolvedValue(null),
  hrRefreshMonthly: vi.fn().mockResolvedValue(undefined),
  hrLockMonthly: vi.fn().mockResolvedValue(undefined),
  hrCreateRun: vi.fn(),
  hrRunPayroll: vi.fn(),
  hrApproveRun: vi.fn().mockResolvedValue(undefined),
  hrArchiveRun: vi.fn().mockResolvedValue(undefined),
  hrPayRun: vi.fn().mockResolvedValue(undefined)
}));
const routerMock = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => routerMock }));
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
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NTag,
  NUpload
};

const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
  setDemoMode(true);
  setDemoRole('hrAdmin');
  setAuth(false, null);
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  setAuth(false, null);
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  vi.mocked(hrRemove).mockReset();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'PayRunHost', render: () => h(page) }), {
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
async function clickBodyButton(text: string) {
  const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}

const THIS_MONTH = localTimestamp().slice(0, 7);
// 下一个日历月（种子核算单覆盖当月+前 2 月，下月必无撞单）。
const NEXT_MONTH = (() => {
  const d = new Date(Number(THIS_MONTH.slice(0, 4)), Number(THIS_MONTH.slice(5, 7)), 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
})();
function draftRun() {
  return hdb.payrollRuns.find(r => r.status === 'draft')!;
}
function lockRunMonth(): void {
  const run = draftRun();
  hdb.attendanceMonthly.forEach(m => {
    if (m.month === run.month) {
      m.locked = true;
      m.lockedBy = 'HR';
      m.lockedTime = `${run.month}-01 10:00:00`;
    }
  });
}

describe('月度核算页面（P2 Task 7，FR-PAY-05/06）', () => {
  it('演示态装载 3 张种子核算单：月份/范围/状态/发放时间渲染，draft 行有核算按钮', async () => {
    const wrapper = await mountLoaded(PayrollRun);
    expect(hdb.payrollRuns).toHaveLength(3);
    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
    const rows = (wrapper.vm as any).runRows as any[];
    expect(rows[0].month).toBe(THIS_MONTH); // 月份倒序最新在前
    expect(rows[0].statusText).toBe('草稿');
    expect(rows[1].statusText).toBe('已发放');
    expect(wrapper.text()).toContain('已发放');
    expect(wrapper.text()).toContain(`${rows[1].month}-28 10:00:00`);
    expect(rows[1].headcount).toBeGreaterThan(0);
    expect(rows[0].headcount).toBe(0);
    const btn = wrapper.findAll('button').find((b: any) => b.text() === '核算');
    expect(btn).toBeTruthy();
  });
  it('新建核算单：月份+部门 scope 落库 draft+留痕；同月同 scope 重复拒绝弹窗保留草稿 id 不变', async () => {
    const wrapper = await mountLoaded(PayrollRun);
    await clickWrapperButton(wrapper, '新建核算单');
    const vm = wrapper.vm as any;
    expect(vm.creating.draftId).toBeTruthy();
    const draftId = vm.creating.draftId;
    vm.creating.month = NEXT_MONTH;
    vm.creating.scopeDeptIds = ['D1', 'D4'];
    await vm.saveCreate();
    await nextTick();
    expect(hdb.payrollRuns).toHaveLength(4);
    const added = hdb.payrollRuns.find(r => r.id === draftId)!;
    expect(added.status).toBe('draft');
    expect(added.month).toBe(NEXT_MONTH);
    expect(added.scopeDeptIds).toEqual(['D1', 'D4']);
    expect(hdb.changeLogs.some(l => l.entity === 'payrollRun' && l.entityId === draftId && l.field === '新增')).toBe(
      true
    );
    expect(vm.creating).toBeNull();
    // 重复：同月同 scope（乱序等价）拒绝，弹窗保留且草稿 id 不变（重试复用防幻影）
    vm.openCreate();
    vm.creating.month = NEXT_MONTH;
    vm.creating.scopeDeptIds = ['D4', 'D1'];
    const retryId = vm.creating.draftId;
    await vm.saveCreate();
    expect(hdb.payrollRuns).toHaveLength(4);
    expect(toasts.value.some(t => t.type === 'error' && t.text.includes('已有核算单'))).toBe(true);
    expect(vm.creating.draftId).toBe(retryId);
  });
  it('一键核算未锁定阻断：异常清单抽屉打开逐人给因，零明细零状态变更（TC-ATT-10/TC-PAY-08）', async () => {
    const wrapper = await mountLoaded(PayrollRun);
    const vm = wrapper.vm as any;
    const run = draftRun();
    const detailsBefore = hdb.payrollDetails.length;
    await vm.doRun({ id: run.id });
    await nextTick();
    expect(run.status).toBe('draft');
    expect(hdb.payrollDetails).toHaveLength(detailsBefore);
    expect(vm.issuesShow).toBe(true);
    expect(vm.issues.length).toBeGreaterThan(0);
    expect(vm.issues.every((i: any) => i.level === 'block')).toBe(true);
    expect(document.body.textContent).toContain('月报');
    expect(document.body.textContent).toContain('阻断');
  });
  it('锁定后核算成功+明细抽屉：逐人薪资项来源展开+计税过程七字段（TC-PAY-04 留痕展示）', async () => {
    const wrapper = await mountLoaded(PayrollRun);
    const vm = wrapper.vm as any;
    const run = draftRun();
    lockRunMonth();
    await vm.doRun({ id: run.id });
    await nextTick();
    expect(run.status).toBe('calculated');
    expect(hdb.payrollDetails.filter(d => d.runId === run.id).length).toBeGreaterThan(0);
    vm.openDetails({ id: run.id, status: 'calculated' });
    await nextTick();
    await flushPromises();
    const first = hdb.payrollDetails.find(d => d.runId === run.id)!;
    const emp = hdb.employees.find(e => e.id === first.userId)!;
    expect(document.body.textContent).toContain(emp.name);
    await clickBodyButton('展开');
    expect(document.body.textContent).toContain('定薪版本');
    expect(document.body.textContent).toContain('累计收入');
    expect(document.body.textContent).toContain('累计应纳税所得额');
    expect(document.body.textContent).toContain('已预缴');
    expect(document.body.textContent).toContain(String(first.gross));
  });
  it('SALARY_VIEW 展示掩码：仅 PAY_VIEW 列表合计与明细金额「授权可见」，补授权后明文', async () => {
    const wrapper = await mountLoaded(PayrollRun);
    const vm = wrapper.vm as any;
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_VIEW]));
    await nextTick();
    expect(vm.runRows[1].grossText).toBe('授权可见');
    expect(vm.runRows[1].netText).toBe('授权可见');
    const paidRun = hdb.payrollRuns.find(r => r.status === 'paid')!;
    const detail = hdb.payrollDetails.find(d => d.runId === paidRun.id)!;
    vm.openDetails({ id: paidRun.id, status: 'paid' });
    await nextTick();
    await flushPromises();
    expect(document.body.textContent).toContain('授权可见');
    expect(document.body.textContent).not.toContain(String(detail.gross));
    setAuth(false, new Set([HR_PERMS.PAY_VIEW, HR_PERMS.SALARY_VIEW]));
    await nextTick();
    expect(vm.runRows[1].grossText).toBe(String(vm.runRows[1].grossSum));
    expect(document.body.textContent).toContain(String(detail.gross));
  });
  it('发放登记：paidTime+凭证写入并留痕；paid 后重算阻断（TC-PAY-13）', async () => {
    const wrapper = await mountLoaded(PayrollRun);
    const vm = wrapper.vm as any;
    const run = draftRun();
    lockRunMonth();
    await vm.doRun({ id: run.id });
    vm.openPay({ id: run.id, status: 'calculated' });
    await nextTick();
    // 默认发放时间=本地当前时刻（秒级会随执行推进，断言日期+格式避免时钟竞态）
    expect(vm.paying.paidTime.slice(0, 10)).toBe(localTimestamp().slice(0, 10));
    expect(vm.paying.paidTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    vm.paying.paidTime = `${run.month}-28 10:00:00`;
    vm.paying.voucher = [{ name: '发放凭证.pdf', url: 'demo://发放凭证.pdf' }];
    await vm.savePay();
    await nextTick();
    expect(run.status).toBe('paid');
    expect(run.paidTime).toBe(`${run.month}-28 10:00:00`);
    const log = hdb.changeLogs.find(l => l.entity === 'payrollRun' && l.entityId === run.id && l.field === '发放登记')!;
    expect(log.after).toContain('发放凭证.pdf');
    expect(vm.paying).toBeNull();
    await vm.doRun({ id: run.id });
    expect(run.status).toBe('paid');
    expect(toasts.value.some(t => t.type === 'error' && t.text.includes('已发放'))).toBe(true);
  });
  it('employee 越权：页面无可见性，直调新建/核算/发放被拒零写入；R29 授权收回关弹窗', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(PayrollRun);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无薪酬查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    const runsBefore = hdb.payrollRuns.length;
    const detailsBefore = hdb.payrollDetails.length;
    vm.openCreate();
    expect(vm.creating).toBeNull();
    vm.openPay({ id: hdb.payrollRuns[0].id, status: 'paid' });
    expect(vm.paying).toBeNull();
    // 残留调用路径：手工置入模型直调写入口，仍被权限门拒绝且零写入
    vm.creating = { draftId: 'PYRGHOST', month: NEXT_MONTH, scopeDeptIds: ['D1'] };
    vm.paying = { id: hdb.payrollRuns[0].id, paidTime: localTimestamp(), voucher: [] };
    await vm.saveCreate();
    await vm.doRun({ id: draftRun().id });
    await vm.savePay();
    expect(hdb.payrollRuns).toHaveLength(runsBefore);
    expect(hdb.payrollDetails).toHaveLength(detailsBefore);
    expect(toasts.value.some(t => t.text.includes('无核算权限'))).toBe(true);
    // R29：hrAdmin 打开弹窗后收回授权 → 全部关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    vm.paying = { id: hdb.payrollRuns[0].id, paidTime: localTimestamp(), voucher: [] };
    expect(vm.creating).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.creating).toBeNull();
    expect(vm.paying).toBeNull();
  });
  it('后台态新建失败链：createRun 端点失败保留弹窗不本地双写，重试成功经回填（B4-T2）', async () => {
    const wrapper = await mountLoaded(PayrollRun);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { payrollRun: hdb.payrollRuns.map(r => ({ ...r })) };
    let failOnce = true;
    vi.mocked(hrCreateRun).mockImplementation(async (cmd: any) => {
      if (failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      const id = '1990000000000000001';
      backendRows.payrollRun.push({ id, month: cmd.month, scopeDeptIds: cmd.scopeDeptIds, status: 'draft' });
      return id;
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    const vm = wrapper.vm as any;
    vm.openCreate();
    const draftId = vm.creating.draftId;
    vm.creating.month = NEXT_MONTH;
    vm.creating.scopeDeptIds = ['D1'];
    await vm.saveCreate();
    expect(vm.creating).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    expect(hdb.payrollRuns.some(r => r.id === draftId)).toBe(false);
    await vm.saveCreate();
    await flushPromises();
    // 后端雪花 id 回填（非本地草稿 id）；演示态确定性键草稿 id 不发后端
    expect(hdb.payrollRuns.some(r => r.id === '1990000000000000001')).toBe(true);
    expect(vm.creating).toBeNull();
    expect(hrCreateRun).toHaveBeenCalledTimes(2);
    expect(vi.mocked(hrCreateRun).mock.calls.every(c => (c[0] as any).draftId === undefined)).toBe(true);
    expect(hrCreate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    vi.mocked(hrCreateRun).mockReset();
  });
  it('R44 in-flight：核算并发第二击被拒，首跑经 run 端点+回填成功（后台态，B4-T2）', async () => {
    const wrapper = await mountLoaded(PayrollRun);
    const run = draftRun();
    lockRunMonth();
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      payrollRun: hdb.payrollRuns.map(r => ({ ...r })),
      payrollDetail: []
    };
    vi.mocked(hrRunPayroll).mockImplementation(async (id: string) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const row = backendRows.payrollRun.find(r => r.id === id);
      if (row) row.status = 'calculated';
      return { ok: true, msg: '核算完成', issues: [], detailCount: 0 };
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    const vm = wrapper.vm as any;
    const p1 = vm.doRun({ id: run.id });
    const p2 = vm.doRun({ id: run.id });
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrRunPayroll).toHaveBeenCalledTimes(1);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    expect(toasts.value.some(t => t.text === '核算写入进行中')).toBe(true);
    expect(hdb.payrollRuns.find(r => r.id === run.id).status).toBe('calculated');
    vi.mocked(hrRunPayroll).mockReset();
  });
  it('核算/重算留痕掩码：台账前后值只见 ****，明文合计不入留痕（R49 写入侧）', async () => {
    const wrapper = await mountLoaded(PayrollRun);
    const vm = wrapper.vm as any;
    const run = draftRun();
    lockRunMonth();
    await vm.doRun({ id: run.id });
    await vm.doRun({ id: run.id }); // 重算
    const logs = hdb.changeLogs.filter(l => l.entity === 'payrollRun' && l.entityId === run.id);
    expect(logs.some(l => l.field === '核算')).toBe(true);
    expect(logs.some(l => l.field === '重算')).toBe(true);
    const details = hdb.payrollDetails.filter(d => d.runId === run.id);
    const grossSum = round2(details.reduce((s, d) => s + d.gross, 0));
    const netSum = round2(details.reduce((s, d) => s + d.net, 0));
    for (const l of logs) {
      expect(l.before + l.after).not.toContain(String(grossSum));
      expect(l.before + l.after).not.toContain(String(netSum));
    }
    expect(logs.find(l => l.field === '重算')!.after).toContain('****');
  });
});
