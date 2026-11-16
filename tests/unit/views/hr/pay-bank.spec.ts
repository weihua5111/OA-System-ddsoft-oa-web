// tests/unit/views/hr/pay-bank.spec.ts
// 20261116-chenweihua：银行代发导出+薪酬报表页面级契约（P2 Task 9，FR-PAY-08/09 / TC-PAY-11）：
// 银行侧仅 paid run 可选+列映射配置（姓名/银行卡/净pay 列序可调）+导出合计=run net 合计断言
// （整批导出，预览关键字不得收窄银行文件——区别于 R23 台账导出口径）+导出留痕（操作人/时间/run/笔数，
// 合计掩码入台账：台账对 deptManager 可见，明文不得入留痕）+发放登记联动提示；
// 银行文件含净 pay/银行卡明文是代发必需，仅 PAY_EXPORT 授权可导出（区别于台账 SALARY_VIEW 掩码口径），
// 屏上预览仍随 SALARY_VIEW 掩码；R31 越权零导出零留痕；R44 in-flight；
// I1 后台态拒绝导出（exportRows 纯本地落盘无 HTTP，明文银行文件零审计——payslip remindUnsigned 先例）；
// Minor-5 落盘异常 catch 收口零留痕可重试；Minor-4 空卡号/缺员工 warning 不阻断整批；
// 报表侧 monthlyCost（部门/序列聚合，仅 paid/archived 计入）/costCompare（同比环比，无可比期 null）/
// socialFundSummary（个人侧取明细、单位侧按参保方案比例）纯函数口径 + 报表 tab 掩码与空态。
// 测试侧兜底（pay-payslip.spec.ts 先例）：注册真 N* 组件（R6 只禁组件本体手动 import）、
// ResizeObserver stub、useAuth mock 截断 router 链、exportRows 替身接住不产生真实下载。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import * as authModule from '@/hooks/business/auth';
import BankExport from '@/views/hr/payroll/bank-export.vue';
import PayrollReport from '@/views/hr/payroll/payroll-report.vue';
import { costCompare, monthlyCost, socialFundSummary } from '@/views/hr/demo/logic-pay-report';
import { HR_PERMS } from '@/views/hr/core/perms';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { exportRows } from '@/views/hr/demo/hr-io';
import { maskBankCard } from '@/views/hr/demo/logic';
import { round2 } from '@/views/hr/demo/logic-payroll';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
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
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTooltip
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
  vi.mocked(exportRows).mockReset();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'PayBankHost', render: () => h(page) }), {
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
// 已发放 run 按月份倒序（种子 PYR1 是更早月，最新月在前）
function paidRunsDesc() {
  return hdb.payrollRuns.filter(r => r.status === 'paid').sort((a, b) => b.month.localeCompare(a.month));
}
function scopedOf(runId: string) {
  return hdb.payrollDetails.filter(d => d.runId === runId);
}
function netSumOf(runId: string) {
  return round2(scopedOf(runId).reduce((s, d) => s + d.net, 0));
}
function exportLogs(runId: string) {
  return hdb.changeLogs.filter(l => l.entity === 'payrollRun' && l.entityId === runId && l.field === '银行导出');
}

describe('银行代发导出页面（P2 Task 9，FR-PAY-08 / TC-PAY-11）', () => {
  it('装载与选 run：仅 paid 可选默认最新月，预览投影掩码银行卡，发放登记联动提示', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    expect(vm.canExport).toBe(true);
    const paid = paidRunsDesc();
    expect(paid.length).toBeGreaterThan(1);
    expect(vm.paidRuns.map((r: any) => r.id)).toEqual(paid.map(r => r.id));
    expect(vm.runId).toBe(paid[0].id);
    const scoped = scopedOf(paid[0].id);
    expect(vm.previewRows).toHaveLength(scoped.length);
    const emp = hdb.employees.find(e => e.id === scoped[0].userId)!;
    expect(vm.previewRows[0].bankCardText).toBe(maskBankCard(emp.bankCard));
    expect(vm.previewRows[0].netText).toBe(String(scoped[0].net));
    expect(vm.columnOrder).toEqual(['userName', 'bankCard', 'net']);
    // 发放登记联动：paid run 已登记发放须提示 paidTime
    expect(wrapper.text()).toContain(`已登记发放：${paid[0].paidTime}`);
    vm.runId = paid[1].id;
    await nextTick();
    expect(vm.previewRows).toHaveLength(scopedOf(paid[1].id).length);
    expect(wrapper.text()).toContain(`已登记发放：${paid[1].paidTime}`);
  });
  it('列映射配置：列序调整后导出列随配置，越界移动不动', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    vm.moveColumn('net', -1);
    expect(vm.columnOrder).toEqual(['userName', 'net', 'bankCard']);
    vm.moveColumn('userName', -1);
    vm.moveColumn('bankCard', 1);
    expect(vm.columnOrder).toEqual(['userName', 'net', 'bankCard']);
    await vm.onExport();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [, cols] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(cols.map((c: any) => c.key)).toEqual(['userName', 'net', 'bankCard']);
    expect(cols.map((c: any) => c.title)).toEqual(['姓名', '实发金额', '银行卡号']);
  });
  it('导出明文与展示掩码：无 SALARY_VIEW 预览掩码，演示态授权导出文件 net/银行卡明文', async () => {
    const wrapper = await mountLoaded(BankExport);
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_EXPORT, HR_PERMS.PAY_VIEW]));
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canSalary).toBe(false);
    const run = paidRunsDesc()[0];
    const scoped = scopedOf(run.id);
    expect(vm.previewRows[0].netText).toBe('授权可见');
    expect(wrapper.text()).toContain('授权可见');
    expect(wrapper.text()).not.toContain(String(scoped[0].net));
    // I1 后明文导出仅演示态可达（后台态拒绝见下例）；文件明文不随 SALARY_VIEW 掩码（区别于台账口径）。
    setDemoMode(true);
    await nextTick();
    await vm.onExport();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows, , filename] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(rows).toHaveLength(scoped.length);
    // 银行代发必需明文：net 数值与银行卡全号入文件（区别于台账掩码口径）；
    // 种子姓名每 20 人循环重名，按明细序逐行断言不按姓名查找
    expect(rows[0].net).toBe(scoped[0].net);
    expect(rows[0].bankCard).toBe(hdb.employees.find(e => e.id === scoped[0].userId)!.bankCard);
    expect(rows.every((r: any, i: number) => r.net === scoped[i].net)).toBe(true);
    expect(filename).toBe(`银行代发-${run.month}`);
    expect(toasts.value.some(t => t.type === 'success' && t.text === `已导出 ${scoped.length} 笔`)).toBe(true);
  });
  it('I1 后台态拒绝：!demoMode 导出被拒零导出零留痕，info 提示后台发起', async () => {
    const wrapper = await mountLoaded(BankExport);
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_EXPORT, HR_PERMS.PAY_VIEW, HR_PERMS.SALARY_VIEW]));
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canExport).toBe(true);
    const logsBefore = hdb.changeLogs.length;
    await vm.onExport();
    // exportRows 纯本地落盘无 HTTP：后台态导出明文银行文件即零审计，必须整口拒绝
    expect(exportRows).not.toHaveBeenCalled();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(
      toasts.value.some(t => t.type === 'info' && t.text === '后台态银行代发由后端代发服务承担，请在后台发起')
    ).toBe(true);
    expect(toasts.value.some(t => t.type === 'success')).toBe(false);
  });
  it('合计一致（TC-PAY-11）：导出合计=run net 合计，整批导出不受预览关键字收窄', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    const run = paidRunsDesc()[0];
    const scoped = scopedOf(run.id);
    expect(vm.exportTotal).toBe(netSumOf(run.id));
    // 预览关键字只影响屏上列表，银行文件必须整批（否则合计≠核算实发合计）
    const name = hdb.employees.find(e => e.id === scoped[0].userId)!.name;
    await wrapper.find('input[placeholder="搜索关键字"]').setValue(name);
    expect(wrapper.findAll('tbody tr').length).toBeLessThan(scoped.length);
    await vm.onExport();
    const [rows] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(rows).toHaveLength(scoped.length);
    expect(round2(rows.reduce((s: number, r: any) => s + r.net, 0))).toBe(netSumOf(run.id));
  });
  it('Minor-4 空卡号/缺员工：warning 提示不阻断整批，占位行仍入文件且留痕', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    const run = paidRunsDesc()[0];
    const scoped = scopedOf(run.id);
    // 第 1 行员工卡号置空；第 2 行明细指向不存在员工（缺档案 → 姓名 userId 占位、卡号空）
    hdb.employees.find(e => e.id === scoped[0].userId)!.bankCard = '';
    scoped[1].userId = 'USR-MISSING';
    await nextTick();
    await vm.onExport();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(rows).toHaveLength(scoped.length);
    expect(rows[1].userName).toBe('USR-MISSING');
    expect(rows[1].bankCard).toBe('');
    expect(toasts.value.some(t => t.type === 'warning' && t.text === '1 笔明细缺员工档案，姓名/卡号按占位导出')).toBe(
      true
    );
    expect(toasts.value.some(t => t.type === 'warning' && t.text === '2 笔银行卡号为空，导出后请复核补全')).toBe(true);
    // 不阻断整批：合计断言仍闭合，成功提示与留痕照常
    expect(round2(rows.reduce((s: number, r: any) => s + r.net, 0))).toBe(netSumOf(run.id));
    expect(toasts.value.some(t => t.type === 'success' && t.text === `已导出 ${scoped.length} 笔`)).toBe(true);
    expect(exportLogs(run.id)).toHaveLength(1);
  });
  it('导出留痕：操作人/时间/run/笔数入台账，合计掩码不入留痕；每次导出各留一条', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    const run = paidRunsDesc()[0];
    const count = scopedOf(run.id).length;
    await vm.onExport();
    const logs = exportLogs(run.id);
    expect(logs).toHaveLength(1);
    expect(logs[0].entityName).toBe(`${run.month} 核算单`);
    expect(logs[0].after).toContain(`${count} 笔`);
    // 台账对 deptManager 可见（CHANGELOG_VIEW），实发合计明文不得入留痕
    expect(logs[0].after).not.toContain(String(vm.exportTotal));
    expect(logs[0].after).toContain('****');
    expect(logs[0].operator).toBe('HR');
    expect(logs[0].time).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    await vm.onExport();
    expect(exportLogs(run.id)).toHaveLength(2);
  });
  it('越权 R31：employee/deptManager 直调导出被拒零导出零留痕，页面无可见面', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(BankExport);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canExport).toBe(false);
    expect(wrapper.text()).toContain('无薪酬查看权限');
    const logsBefore = hdb.changeLogs.length;
    await vm.onExport();
    expect(exportRows).not.toHaveBeenCalled();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无银行导出权限')).toBe(true);
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.canExport).toBe(false);
    await vm.onExport();
    expect(exportRows).not.toHaveBeenCalled();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
  });
  it('状态门与空批：draft run 拒绝导出；paid 无明细提示零导出', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    const draft = hdb.payrollRuns.find(r => r.status === 'draft')!;
    vm.runId = draft.id;
    await nextTick();
    await vm.onExport();
    expect(exportRows).not.toHaveBeenCalled();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '仅已发放核算单可导出银行文件')).toBe(true);
    hdb.payrollRuns.push({
      id: 'PYR-EMPTY',
      month: '2099-01',
      scopeDeptIds: [],
      status: 'paid',
      processInstanceId: '',
      createBy: 'HR',
      createTime: '2099-01-01 09:00:00',
      paidTime: '2099-01-28 10:00:00'
    });
    vm.runId = 'PYR-EMPTY';
    await nextTick();
    await vm.onExport();
    expect(exportRows).not.toHaveBeenCalled();
    expect(toasts.value.some(t => t.type === 'info' && t.text === '该核算单无明细，无可导出记录')).toBe(true);
  });
  it('R44 in-flight：导出进行中第二击被拒，首击完成', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    vi.mocked(exportRows).mockImplementation(async () => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
    });
    const p1 = vm.onExport();
    const p2 = vm.onExport();
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(exportRows).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '导出进行中')).toBe(true);
  });
  it('Minor-5 异常收口：exportRows reject → error 提示零留痕，in-flight 复位可重试', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    const run = paidRunsDesc()[0];
    vi.mocked(exportRows).mockRejectedValueOnce(new Error('write buffer failed'));
    await vm.onExport();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '导出失败，请重试')).toBe(true);
    // 落盘失败不得留「已导出」幻影台账
    expect(exportLogs(run.id)).toHaveLength(0);
    expect(toasts.value.some(t => t.type === 'success')).toBe(false);
    // finally 复位 in-flight：重试成功且恰留一条
    await vm.onExport();
    expect(exportRows).toHaveBeenCalledTimes(2);
    expect(exportLogs(run.id)).toHaveLength(1);
    expect(toasts.value.some(t => t.type === 'success')).toBe(true);
  });
  it('tab 权限与 R29：仅 PAY_VIEW 只见报表 tab，导出权收回银行面即关', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    expect(vm.activeTab).toBe('bank');
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_VIEW]));
    await nextTick();
    expect(vm.canExport).toBe(false);
    expect(vm.activeTab).toBe('report');
    expect(wrapper.text()).not.toContain('导出银行文件');
    setAuth(false, new Set([HR_PERMS.PAY_VIEW, HR_PERMS.PAY_EXPORT]));
    await nextTick();
    expect(vm.canExport).toBe(true);
    vm.activeTab = 'bank';
    await nextTick();
    setAuth(false, new Set([HR_PERMS.PAY_VIEW]));
    await nextTick();
    expect(vm.activeTab).toBe('report');
  });
});

describe('薪酬报表（P2 Task 9，FR-PAY-09，P4 驾驶舱消费数据函数）', () => {
  it('monthlyCost：部门/序列聚合与明细口径一致，仅 paid/archived 计入成本', async () => {
    await reloadHrData();
    const run = paidRunsDesc()[0];
    const scoped = scopedOf(run.id);
    const args = {
      month: run.month,
      runs: hdb.payrollRuns,
      details: hdb.payrollDetails,
      employees: hdb.employees,
      depts: hdb.depts,
      levels: hdb.levels
    };
    const cost = monthlyCost(args);
    expect(cost.headcount).toBe(scoped.length);
    expect(cost.gross).toBe(round2(scoped.reduce((s, d) => s + d.gross, 0)));
    expect(cost.net).toBe(netSumOf(run.id));
    expect(cost.tax).toBe(round2(scoped.reduce((s, d) => s + d.tax, 0)));
    // 部门维度：桶合计=总合计，逐桶与手工聚合一致
    expect(round2(cost.byDept.reduce((s, b) => s + b.gross, 0))).toBe(cost.gross);
    expect(cost.byDept.reduce((s, b) => s + b.headcount, 0)).toBe(cost.headcount);
    const emp0 = hdb.employees.find(e => e.id === scoped[0].userId)!;
    const deptRows = scoped.filter(d => hdb.employees.find(e => e.id === d.userId)!.deptId === emp0.deptId);
    const bucket = cost.byDept.find(b => b.key === emp0.deptId)!;
    expect(bucket.name).toBe(hdb.depts.find(d => d.id === emp0.deptId)!.name);
    expect(bucket.headcount).toBe(deptRows.length);
    expect(bucket.gross).toBe(round2(deptRows.reduce((s, d) => s + d.gross, 0)));
    // 序列维度：员工 levelId → 职级 sequence
    expect(round2(cost.bySequence.reduce((s, b) => s + b.net, 0))).toBe(cost.net);
    const seq0 = hdb.levels.find(l => l.id === emp0.levelId)!.sequence;
    const seqRows = scoped.filter(
      d => hdb.levels.find(l => l.id === hdb.employees.find(e => e.id === d.userId)!.levelId)!.sequence === seq0
    );
    const seqBucket = cost.bySequence.find(b => b.key === seq0)!;
    expect(seqBucket.headcount).toBe(seqRows.length);
    expect(seqBucket.net).toBe(round2(seqRows.reduce((s, d) => s + d.net, 0)));
    // draft 月不计成本；archived 仍计入（已发放是实际成本）
    const draft = hdb.payrollRuns.find(r => r.status === 'draft')!;
    expect(monthlyCost({ ...args, month: draft.month }).headcount).toBe(0);
    run.status = 'archived';
    expect(monthlyCost(args).gross).toBe(cost.gross);
    run.status = 'calculated';
    expect(monthlyCost(args).headcount).toBe(0);
    run.status = 'paid';
  });
  it('costCompare：环比取上月实发口径，同比无可比期返回 null 不臆造', async () => {
    await reloadHrData();
    const [cur, prev] = paidRunsDesc();
    const args = { month: cur.month, runs: hdb.payrollRuns, details: hdb.payrollDetails };
    const cmp = costCompare(args);
    const curGross = round2(scopedOf(cur.id).reduce((s, d) => s + d.gross, 0));
    const prevGross = round2(scopedOf(prev.id).reduce((s, d) => s + d.gross, 0));
    expect(cmp.gross).toBe(curGross);
    expect(cmp.mom.baseMonth).toBe(prev.month);
    expect(cmp.mom.baseGross).toBe(prevGross);
    expect(cmp.mom.rate).toBe(round2(((curGross - prevGross) / prevGross) * 100));
    // 种子只有近 3 个月：同比基期无数据 → null
    const yoyBase = `${Number(cur.month.slice(0, 4)) - 1}-${cur.month.slice(5, 7)}`;
    expect(cmp.yoy.baseMonth).toBe(yoyBase);
    expect(cmp.yoy.rate).toBeNull();
    // 无 run 的月份：0 合计且环比无可比期
    const empty = costCompare({ ...args, month: '2099-01' });
    expect(empty.gross).toBe(0);
    expect(empty.mom.rate).toBeNull();
  });
  it('socialFundSummary：个人侧取明细，单位侧按参保方案比例推算，四项合计闭合', async () => {
    await reloadHrData();
    const run = paidRunsDesc()[0];
    const scoped = scopedOf(run.id);
    const summary = socialFundSummary({
      month: run.month,
      runs: hdb.payrollRuns,
      details: hdb.payrollDetails,
      enrollments: hdb.socialEnrollments,
      schemes: hdb.socialSchemes
    });
    expect(summary.headcount).toBe(scoped.length);
    expect(summary.socialPersonal).toBe(round2(scoped.reduce((s, d) => s + d.socialPersonal, 0)));
    expect(summary.fundPersonal).toBe(round2(scoped.reduce((s, d) => s + d.housingFundPersonal, 0)));
    let unitSocial = 0;
    let unitFund = 0;
    scoped.forEach(d => {
      const en = hdb.socialEnrollments.find(
        x => x.userId === d.userId && x.startMonth <= run.month && (!x.endMonth || x.endMonth >= run.month)
      )!;
      const scheme = hdb.socialSchemes.find(s => s.id === en.schemeId)!;
      unitSocial += round2(
        en.base *
          (scheme.pension.unit +
            scheme.medical.unit +
            scheme.unemployment.unit +
            scheme.injury.unit +
            scheme.maternity.unit)
      );
      unitFund += round2(en.base * scheme.housingFund.unit);
    });
    expect(summary.socialUnit).toBe(round2(unitSocial));
    expect(summary.fundUnit).toBe(round2(unitFund));
    expect(summary.total).toBe(
      round2(summary.socialPersonal + summary.socialUnit + summary.fundPersonal + summary.fundUnit)
    );
  });
  it('报表 tab：默认最新成本月，维度切换生效，无 SALARY_VIEW 掩码，空月空态不塌陷', async () => {
    const wrapper = await mountLoaded(BankExport);
    const vm = wrapper.vm as any;
    vm.activeTab = 'report';
    await nextTick();
    const report = wrapper.findComponent(PayrollReport);
    expect(report.exists()).toBe(true);
    const rvm = report.vm as any;
    const run = paidRunsDesc()[0];
    expect(rvm.month).toBe(run.month);
    expect(rvm.dimension).toBe('dept');
    expect(rvm.reportRows.length).toBe(rvm.cost.byDept.length);
    expect(rvm.reportRows[0].grossText).toBe(String(rvm.cost.byDept[0].gross));
    rvm.dimension = 'sequence';
    await nextTick();
    expect(rvm.reportRows.length).toBe(rvm.cost.bySequence.length);
    // 环比/同比与社保公积金汇总渲染
    expect(wrapper.text()).toContain('环比');
    expect(wrapper.text()).toContain('同比');
    expect(wrapper.text()).toContain('社保公积金汇总');
    // 掩码：仅 PAY_VIEW 无 SALARY_VIEW → 金额「授权可见」
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_VIEW]));
    await nextTick();
    expect(rvm.canSalary).toBe(false);
    expect(rvm.reportRows[0].grossText).toBe('授权可见');
    expect(wrapper.text()).toContain('授权可见');
    // 空月：空态不塌陷，不臆造聚合
    rvm.month = '';
    await nextTick();
    expect(rvm.cost.headcount).toBe(0);
    expect(wrapper.text()).toContain('暂无已发放核算数据');
  });
});
