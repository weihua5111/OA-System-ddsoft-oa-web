// tests/unit/views/hr/analysis-report.spec.ts
// 20261117-chenweihua：报表中心页面级契约（P4 Task 6，FR-POR-04）：
// 六标准报表口径（花名册全量档案/异动月报按 effectDate 落月/考勤月报按月/薪酬汇总消费 monthlyCost
// 仅 paid/archived/招聘台账/培训台账）；自定义列勾选导出（列投影随勾选，切报表重置）；
// SALARY_VIEW 字段权限脱敏（预览+导出+留痕三处薪酬列固定串 ****，R49 量级不外泄）；
// 导出留痕（操作人/时间/报表类型/行数入台账）；deptManager 本部门子树口径（后台 U8=D8/D9/D10，
// 解析不到档案=空集不泄露）；ANALYSIS_VIEW 页面守卫+R31 直调导出拒绝零导出零留痕+R29 收码即撤；
// R44 in-flight 第二击拒绝；B4-T2 后台态导出改接 report/export 端点（服务端 CSV+留痕同事务，
// 前端 Blob 落盘零本地幻影台账，替代 bank-export I1 拒绝口径）；空态不塌陷。
// 测试侧兜底（analysis-dashboard.spec.ts/pay-bank.spec.ts 先例）：真 N* 组件注册、ResizeObserver stub、
// useAuth/auth store mock、exportRows 替身接住不产生真实下载。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrList } from '@/service/api/hr';
import { hrReport, hrReportExport } from '@/service/api/hr-actions';
import * as authModule from '@/hooks/business/auth';
import Report from '@/views/hr/analysis/report.vue';
import { REPORTS, buildReport, maskReportRows } from '@/views/hr/analysis/report/definitions';
import { HR_PERMS } from '@/views/hr/core/perms';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { exportRows } from '@/views/hr/demo/hr-io';
import { maskPhone } from '@/views/hr/demo/logic';
import { monthlyCost } from '@/views/hr/demo/logic-pay-report';
import { round2 } from '@/views/hr/demo/logic-payroll';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
const selfMock = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：报表聚合/导出端点替身——hrReport 缺省 null（预览回落客户端聚合口径，既有演示/权限用例不变），
// 导出用例单独 mockResolvedValue 服务端 CSV 出参；hrEffect 为 source.ts 传递依赖。
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrReport: vi.fn().mockResolvedValue(null),
  hrReportExport: vi.fn()
}));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {}, query: {} }), useRouter: () => ({ push: vi.fn() }) }));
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
// B4-T2：后台态导出走服务端 CSV + 前端 Blob 落盘，createObjectURL/revokeObjectURL 替身。
const createObjectURL = vi.fn(() => 'blob:mock');
const revokeObjectURL = vi.fn();
vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));

const naiveComponents = {
  NAlert,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTooltip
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
  vi.mocked(hrReport).mockReset().mockResolvedValue(null);
  vi.mocked(hrReportExport).mockReset();
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
  vi.mocked(exportRows).mockReset();
});

function mountPage() {
  const host = mount(defineComponent({ name: 'ReportHost', render: () => h(Report) }), {
    attachTo: document.body,
    global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
  });
  wrappers.push(host);
  return host.findComponent(Report);
}
async function mountLoaded() {
  await reloadHrData();
  const wrapper = mountPage();
  await flushPromises();
  await nextTick();
  return wrapper;
}
// 后台态挂载：hrList 按资源映射回种子克隆（页面消费口径与演示态一致，仅鉴权/口径投影不同）。
const RES_KEY: Record<string, string> = {
  employee: 'employees',
  dept: 'depts',
  post: 'posts',
  jobLevel: 'levels',
  transfer: 'transfers',
  attendanceMonthly: 'attendanceMonthly',
  payrollRun: 'payrollRuns',
  payrollDetail: 'payrollDetails',
  candidate: 'candidates',
  interview: 'interviews',
  offer: 'offers',
  recruitDemand: 'recruitDemands',
  jobPosting: 'jobPostings',
  trainingEnrollment: 'trainingEnrollments',
  course: 'courses'
};
async function mountBackend(codes: Set<string>, userId: string) {
  await reloadHrData();
  vi.mocked(hrList).mockImplementation(async (res: string) => {
    const key = RES_KEY[res];
    return key ? JSON.parse(JSON.stringify((hdb as any)[key])) : [];
  });
  setDemoMode(false);
  setAuth(false, codes);
  selfMock.userId = userId;
  await reloadHrData();
  const wrapper = mountPage();
  await flushPromises();
  await nextTick();
  return wrapper;
}
function reportLogs(entityId?: string) {
  return hdb.changeLogs.filter(l => l.entity === 'hrReport' && (entityId ? l.entityId === entityId : true));
}
function paidMonthsDesc() {
  return [
    ...new Set(hdb.payrollRuns.filter(r => r.status === 'paid' || r.status === 'archived').map(r => r.month))
  ].sort((a, b) => b.localeCompare(a));
}
const deptName = (id: string) => hdb.depts.find(d => d.id === id)?.name ?? '';

describe('标准报表口径（FR-POR-04，六报表选择+预览）', () => {
  it('花名册默认报表：全量档案 200 行（含离职/退休），部门/岗位/职级导出名称，手机号脱敏', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.deptScoped).toBe(false);
    expect(REPORTS.map(r => r.key)).toEqual(['roster', 'transfer', 'attendance', 'payroll', 'recruit', 'training']);
    expect(REPORTS.map(r => r.label)).toEqual([
      '员工花名册',
      '异动月报',
      '考勤月报',
      '薪酬汇总',
      '招聘台账',
      '培训台账'
    ]);
    expect(vm.reportKey).toBe('roster');
    expect(vm.reportRows).toHaveLength(hdb.employees.length);
    expect(vm.reportRows).toHaveLength(200);
    const e0 = hdb.employees[0];
    expect(vm.reportRows[0]).toEqual({
      id: e0.id,
      employeeNo: e0.employeeNo,
      name: e0.name,
      deptName: deptName(e0.deptId),
      postName: hdb.posts.find(p => p.id === e0.postId)!.name,
      levelName: hdb.levels.find(l => l.id === e0.levelId)!.name,
      statusText: '正式',
      entryDate: e0.entryDate,
      education: e0.education,
      phone: maskPhone(e0.phone)
    });
    // 离职/退休档案不丢（花名册是全量档案口径，区别于驾驶舱在职口径）
    expect(vm.reportRows.find((r: any) => r.id === 'U176').statusText).toBe('离职');
    expect(vm.reportRows.find((r: any) => r.id === 'U196').statusText).toBe('退休');
    // 敏感列只落掩码：身份证明文/银行卡/住址不进报表行
    expect(JSON.stringify(vm.reportRows)).not.toContain(e0.idCard);
    expect(JSON.stringify(vm.reportRows)).not.toContain(e0.bankCard);
    expect(vm.reportRows.every((r: any) => r.phone === maskPhone(hdb.employees.find(e => e.id === r.id)!.phone))).toBe(
      true
    );
    expect(vm.reportColumns.map((c: any) => c.key)).toEqual([
      'employeeNo',
      'name',
      'deptName',
      'postName',
      'levelName',
      'statusText',
      'entryDate',
      'education',
      'phone'
    ]);
    expect(wrapper.text()).toContain('员工花名册');
    expect(wrapper.text()).not.toContain('NaN');
  });
  it('异动月报：effectDate 落月过滤，类型/部门/岗位名称投影，薪资列明文（hrAdmin），空月空态', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    vm.reportKey = 'transfer';
    await nextTick();
    const months = [...new Set(hdb.transfers.map(t => t.effectDate.slice(0, 7)))].sort((a, b) => b.localeCompare(a));
    expect(vm.months).toEqual(months);
    expect(vm.month).toBe(months[0]);
    const scoped = hdb.transfers.filter(t => t.effectDate.slice(0, 7) === vm.month);
    expect(vm.reportRows).toHaveLength(scoped.length);
    expect(scoped.length).toBeGreaterThan(0);
    const t0 = scoped[0];
    const e0 = hdb.employees.find(e => e.id === t0.userId)!;
    expect(vm.reportRows[0]).toEqual({
      id: t0.id,
      employeeNo: e0.employeeNo,
      userName: e0.name,
      typesText: '部门/职级',
      beforeDept: deptName(t0.before.deptId),
      afterDept: deptName(t0.after.deptId),
      beforePost: hdb.posts.find(p => p.id === t0.before.postId)!.name,
      afterPost: hdb.posts.find(p => p.id === t0.after.postId)!.name,
      effectDate: t0.effectDate,
      statusText: '草稿',
      salaryBefore: t0.before.salary,
      salaryAfter: t0.after.salary
    });
    // 空月：空态不塌陷，不臆造行；空批导出提示无数据零导出零留痕
    vm.month = '2099-01';
    await nextTick();
    expect(vm.reportRows).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无数据');
    await vm.onExport();
    expect(exportRows).not.toHaveBeenCalled();
    expect(reportLogs()).toHaveLength(0);
    expect(toasts.value.some(t => t.type === 'info' && t.text === '当前报表无数据，无可导出记录')).toBe(true);
  });
  it('考勤月报：近 6 个月轴默认当月，行值与月报真源一致，上月锁定行投影', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    vm.reportKey = 'attendance';
    await nextTick();
    const months = [...new Set(hdb.attendanceMonthly.map(m => m.month))].sort((a, b) => b.localeCompare(a));
    expect(vm.months).toEqual(months);
    expect(months).toHaveLength(6);
    expect(vm.month).toBe(localTimestamp().slice(0, 7));
    const scoped = hdb.attendanceMonthly.filter(m => m.month === vm.month);
    expect(vm.reportRows).toHaveLength(scoped.length);
    expect(vm.reportRows).toHaveLength(175);
    const m0 = scoped[0];
    const e0 = hdb.employees.find(e => e.id === m0.userId)!;
    expect(vm.reportRows[0]).toEqual({
      id: m0.id,
      employeeNo: e0.employeeNo,
      userName: e0.name,
      deptName: deptName(e0.deptId),
      month: m0.month,
      shouldDays: m0.shouldDays,
      actualDays: m0.actualDays,
      lateCount: m0.lateCount,
      earlyCount: m0.earlyCount,
      absentCount: m0.absentCount,
      leaveHours: m0.leaveHours,
      overtimeHours: m0.overtimeHours,
      lockedText: '未锁定'
    });
    // 上月 U1 月报锁定边界（种子冻结事实）
    vm.month = months[1];
    await nextTick();
    const u1 = vm.reportRows.find((r: any) => r.employeeNo === hdb.employees[0].employeeNo);
    expect(u1.lockedText).toBe('已锁定');
  });
  it('薪酬汇总：消费 monthlyCost（仅 paid/archived），部门桶定值，薪资列带 salary 标记', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    vm.reportKey = 'payroll';
    await nextTick();
    expect(vm.months).toEqual(paidMonthsDesc());
    expect(vm.month).toBe(paidMonthsDesc()[0]);
    const cost = monthlyCost({
      month: vm.month,
      runs: hdb.payrollRuns,
      details: hdb.payrollDetails,
      employees: hdb.employees,
      depts: hdb.depts,
      levels: hdb.levels
    });
    expect(vm.reportRows).toHaveLength(cost.byDept.length);
    expect(vm.reportRows[0]).toEqual({
      id: cost.byDept[0].key,
      deptName: cost.byDept[0].name,
      headcount: cost.byDept[0].headcount,
      gross: cost.byDept[0].gross,
      socialPersonal: cost.byDept[0].socialPersonal,
      housingFundPersonal: cost.byDept[0].housingFundPersonal,
      tax: cost.byDept[0].tax,
      net: cost.byDept[0].net
    });
    expect(round2(vm.reportRows.reduce((s: number, r: any) => s + r.net, 0))).toBe(cost.net);
    expect(vm.reportColumns.filter((c: any) => c.salary).map((c: any) => c.key)).toEqual([
      'gross',
      'socialPersonal',
      'housingFundPersonal',
      'tax',
      'net'
    ]);
    // draft 当月无成本：切到 draft 月不在可选轴（仅 paid/archived 入轴）
    const draft = hdb.payrollRuns.find(r => r.status === 'draft')!;
    expect(vm.months).not.toContain(draft.month);
  });
  it('招聘台账/培训台账：候选人 50 行手机掩码+黑名单投影，培训 60 行课程/状态/学分投影', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    vm.reportKey = 'recruit';
    await nextTick();
    expect(vm.reportRows).toHaveLength(50);
    expect(vm.reportRows[0].blacklistText).toBe('是');
    expect(vm.reportRows[1].blacklistText).toBe('否');
    expect(vm.reportRows[1].phone).toBe(maskPhone(hdb.candidates[1].phone));
    expect(vm.reportRows[1].email).toBe(hdb.candidates[1].email);
    expect(vm.reportRows[1].channel).toBe(hdb.candidates[1].channel);
    vm.reportKey = 'training';
    await nextTick();
    expect(vm.reportRows).toHaveLength(60);
    const t0 = hdb.trainingEnrollments[0];
    const e0 = hdb.employees.find(e => e.id === t0.userId)!;
    const statusText: Record<string, string> = {
      enrolled: '已报名',
      attended: '已参训',
      completed: '已完成',
      cancelled: '已取消'
    };
    expect(vm.reportRows[0]).toEqual({
      id: t0.id,
      employeeNo: e0.employeeNo,
      userName: e0.name,
      deptName: deptName(e0.deptId),
      courseName: hdb.courses.find(c => c.id === t0.courseId)!.name,
      statusText: statusText[t0.status],
      score: t0.score,
      credits: t0.credits
    });
  });
});

describe('自定义列与导出（exportRows 投影+留痕）', () => {
  it('自定义列：勾选子集导出列随配置，零列拒绝，切报表重置全选', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    vm.selectedCols = ['employeeNo', 'name'];
    await nextTick();
    expect(vm.checkedColumns.map((c: any) => c.key)).toEqual(['employeeNo', 'name']);
    await vm.onExport();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows, cols, filename] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(cols).toEqual([
      { key: 'employeeNo', title: '工号' },
      { key: 'name', title: '姓名' }
    ]);
    expect(rows).toHaveLength(200);
    expect(filename).toBe('员工花名册');
    // 零列：拒绝导出零新增留痕（首次成功导出已留 1 条，不得叠加）
    vm.selectedCols = [];
    await nextTick();
    await vm.onExport();
    expect(exportRows).toHaveBeenCalledTimes(1);
    expect(reportLogs()).toHaveLength(1);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '请至少勾选一个导出列')).toBe(true);
    // 切报表：勾选重置为新报表全列（旧报表列键不残留）
    vm.reportKey = 'attendance';
    await nextTick();
    expect(vm.selectedCols).toEqual(vm.reportColumns.map((c: any) => c.key));
    expect(vm.selectedCols).toHaveLength(12);
  });
  it('导出留痕：操作人/时间/报表类型/行数入台账，每次导出各留一条；月报文件名带月份', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    await vm.onExport();
    const logs = reportLogs('roster');
    expect(logs).toHaveLength(1);
    expect(logs[0].entityName).toBe('员工花名册');
    expect(logs[0].field).toBe('报表导出');
    expect(logs[0].after).toContain('导出 200 行');
    expect(logs[0].operator).toBe('HR');
    expect(logs[0].time).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(toasts.value.some(t => t.type === 'success' && t.text === '已导出 200 行')).toBe(true);
    await vm.onExport();
    expect(reportLogs('roster')).toHaveLength(2);
    vm.reportKey = 'payroll';
    await nextTick();
    await vm.onExport();
    const [, , filename] = vi.mocked(exportRows).mock.calls[2] as any[];
    expect(filename).toBe(`薪酬汇总-${vm.month}`);
    const payLogs = reportLogs('payroll');
    expect(payLogs).toHaveLength(1);
    expect(payLogs[0].after).toContain(vm.month);
    expect(payLogs[0].after).toContain(`导出 ${vm.reportRows.length} 行`);
  });
  it('R44 in-flight：导出进行中第二击被拒，首击完成；异常收口零留痕可重试', async () => {
    const wrapper = await mountLoaded();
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
    // 落盘异常：error 提示零留痕（不得留「已导出」幻影台账），finally 复位可重试
    vi.mocked(exportRows).mockRejectedValueOnce(new Error('write buffer failed'));
    await vm.onExport();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '导出失败，请重试')).toBe(true);
    expect(reportLogs()).toHaveLength(1);
    vi.mocked(exportRows).mockImplementation(async () => {});
    await vm.onExport();
    expect(reportLogs()).toHaveLength(2);
  });
});

describe('SALARY_VIEW 字段权限脱敏（预览+导出+留痕）', () => {
  it('deptManager 无 SALARY_VIEW：薪酬汇总/异动薪资列固定串 ****，导出文件与留痕均无明文', async () => {
    const wrapper = await mountLoaded();
    setDemoRole('deptManager');
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.canSalary).toBe(false);
    vm.reportKey = 'payroll';
    await nextTick();
    const cost = monthlyCost({
      month: vm.month,
      runs: hdb.payrollRuns,
      details: hdb.payrollDetails,
      employees: hdb.employees,
      depts: hdb.depts,
      levels: hdb.levels
    });
    expect(vm.reportRows.length).toBe(cost.byDept.length);
    vm.reportRows.forEach((r: any) => {
      expect(r.gross).toBe('****');
      expect(r.net).toBe('****');
      expect(r.socialPersonal).toBe('****');
      expect(r.housingFundPersonal).toBe('****');
      expect(r.tax).toBe('****');
      // 非薪资列不受掩码影响
      expect(typeof r.headcount).toBe('number');
    });
    expect(wrapper.text()).toContain('****');
    expect(wrapper.text()).not.toContain(String(cost.byDept[0].gross));
    await vm.onExport();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(rows.every((r: any) => r.gross === '****' && r.net === '****')).toBe(true);
    expect(JSON.stringify(rows)).not.toContain(String(cost.byDept[0].gross));
    // 留痕不得携带薪资金额明文（台账对 deptManager 可见，bank-export T5 C1 口径）
    const logs = reportLogs('payroll');
    expect(logs).toHaveLength(1);
    expect(logs[0].after).not.toContain(String(cost.byDept[0].gross));
    expect(logs[0].after).not.toContain(String(cost.net));
    // 异动月报薪资列同口径掩码
    vm.reportKey = 'transfer';
    await nextTick();
    expect(vm.reportRows.length).toBeGreaterThan(0);
    vm.reportRows.forEach((r: any) => {
      expect(r.salaryBefore).toBe('****');
      expect(r.salaryAfter).toBe('****');
    });
    // 纯函数口径独立复核：canSalary=true 原样透传，false 只掩 salary 标记列（用薪酬月，vm.month 此时已切异动月）
    const built = buildReport({
      key: 'payroll',
      month: paidMonthsDesc()[0],
      data: {
        employees: hdb.employees,
        depts: hdb.depts,
        posts: hdb.posts,
        levels: hdb.levels,
        transfers: hdb.transfers,
        attendanceMonthly: hdb.attendanceMonthly,
        payrollRuns: hdb.payrollRuns,
        payrollDetails: hdb.payrollDetails,
        candidates: hdb.candidates,
        trainingEnrollments: hdb.trainingEnrollments,
        courses: hdb.courses
      }
    });
    expect(maskReportRows({ columns: built.columns, rows: built.rows, canSalary: true })).toEqual(built.rows);
    const masked = maskReportRows({ columns: built.columns, rows: built.rows, canSalary: false });
    expect(masked[0].headcount).toBe(built.rows[0].headcount);
    expect(masked[0].gross).toBe('****');
  });
  it('hrAdmin 持 SALARY_VIEW：薪酬明文预览与导出；收码即掩码（R29 字段级）', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    vm.reportKey = 'payroll';
    await nextTick();
    const cost = monthlyCost({
      month: vm.month,
      runs: hdb.payrollRuns,
      details: hdb.payrollDetails,
      employees: hdb.employees,
      depts: hdb.depts,
      levels: hdb.levels
    });
    expect(vm.reportRows[0].gross).toBe(cost.byDept[0].gross);
    await vm.onExport();
    const [rows] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(rows[0].net).toBe(cost.byDept[0].net);
    // 后台态收码：SALARY_VIEW 收回即掩码（预览残留明文不得保留）
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.ANALYSIS_VIEW, HR_PERMS.PERF_CALIBRATE]));
    selfMock.userId = 'U1';
    await nextTick();
    expect(vm.canSalary).toBe(false);
    expect(vm.reportRows[0].gross).toBe('****');
    expect(wrapper.text()).not.toContain(String(cost.byDept[0].gross));
  });
});

describe('deptManager 本部门口径（子树闭包，页面侧过滤入参）', () => {
  it('后台态 U8（D8 销售子树 D8/D9/D10）：花名册/考勤/薪酬/培训/招聘全链路本部门过滤', async () => {
    const wrapper = await mountBackend(new Set([HR_PERMS.ANALYSIS_VIEW]), 'U8');
    const vm = wrapper.vm as any;
    expect(vm.deptScoped).toBe(true);
    expect(vm.managerDeptId).toBe('D8');
    const deptSet = new Set(['D8', 'D9', 'D10']);
    const scoped = hdb.employees.filter(e => deptSet.has(e.deptId));
    const scopedIds = new Set(scoped.map(e => e.id));
    expect(vm.reportRows.map((r: any) => r.id).sort()).toEqual([...scopedIds].sort());
    expect(vm.reportRows.length).toBeLessThan(200);
    // 考勤月报：仅子树员工月报行
    vm.reportKey = 'attendance';
    await nextTick();
    const att = hdb.attendanceMonthly.filter(m => m.month === vm.month && scopedIds.has(m.userId));
    expect(vm.reportRows).toHaveLength(att.length);
    expect(
      vm.reportRows.every((r: any) => scopedIds.has(hdb.employees.find(e => e.employeeNo === r.employeeNo)!.id))
    ).toBe(true);
    // 薪酬汇总：明细按 userId 归口，桶只含子树部门，合计=子树明细净 pay 合计
    vm.reportKey = 'payroll';
    await nextTick();
    const runIds = new Set(
      hdb.payrollRuns
        .filter(r => r.month === vm.month && (r.status === 'paid' || r.status === 'archived'))
        .map(r => r.id)
    );
    const details = hdb.payrollDetails.filter(d => runIds.has(d.runId) && scopedIds.has(d.userId));
    expect(vm.reportRows.map((r: any) => r.deptName).sort()).toEqual(['销售部', '华东销售部', '华南销售部'].sort());
    expect(vm.reportRows.reduce((s: number, r: any) => s + r.headcount, 0)).toBe(details.length);
    // 无 SALARY_VIEW：金额掩码但人数明文（人数非薪资字段）
    expect(vm.reportRows.every((r: any) => r.net === '****')).toBe(true);
    // 培训台账：仅子树员工报名
    vm.reportKey = 'training';
    await nextTick();
    expect(vm.reportRows).toHaveLength(hdb.trainingEnrollments.filter(t => scopedIds.has(t.userId)).length);
    // 招聘台账：需求 deptId→发布单→面试/Offer→候选人经链路归口（候选人无部门字段）
    vm.reportKey = 'recruit';
    await nextTick();
    const demands = hdb.recruitDemands.filter(d => deptSet.has(d.deptId));
    const demandIds = new Set(demands.map(d => d.id));
    const postingIds = new Set(hdb.jobPostings.filter(p => demandIds.has(p.demandId)).map(p => p.id));
    const candIds = new Set([
      ...hdb.interviews.filter(i => postingIds.has(i.postingId)).map(i => i.candidateId),
      ...hdb.offers.filter(o => postingIds.has(o.postingId)).map(o => o.candidateId)
    ]);
    expect(vm.reportRows.map((r: any) => r.id).sort()).toEqual([...candIds].sort());
    // 异动月报：种子异动员工（U11-U13）不在销售子树 → 空态不塌陷
    vm.reportKey = 'transfer';
    await nextTick();
    expect(vm.reportRows).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无数据');
  });
  it('演示态 deptManager：D1 根=全量演示口径（T5 冻结先例），薪酬掩码；解析不到档案=空集不泄露', async () => {
    const wrapper = await mountLoaded();
    setDemoRole('deptManager');
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.deptScoped).toBe(true);
    expect(vm.managerDeptId).toBe('D1');
    expect(vm.reportRows).toHaveLength(200);
    // 后台态 GHOST：登录档案解析不到 → 空集，全员数据不得泄露
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.ANALYSIS_VIEW]));
    selfMock.userId = 'GHOST';
    await nextTick();
    expect(vm.scopedEmployees).toHaveLength(0);
    expect(vm.reportRows).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无数据');
    const logsBefore = hdb.changeLogs.length;
    await vm.onExport();
    expect(exportRows).not.toHaveBeenCalled();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
  });
});

describe('守卫与空态（ANALYSIS_VIEW / R31 / R29 / 后台态导出）', () => {
  it('employee 无 ANALYSIS_VIEW：守卫拒绝，报表不进 DOM，直调导出零导出零留痕（R31）；R29 收补码即撤/恢复', async () => {
    const wrapper = await mountLoaded();
    setDemoRole('employee');
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(false);
    expect(wrapper.text()).toContain('无分析查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const logsBefore = hdb.changeLogs.length;
    await vm.onExport();
    expect(exportRows).not.toHaveBeenCalled();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无分析查看权限')).toBe(true);
    // 后台态无码同样拒绝；补码后恢复（R29 正向）
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW]));
    await nextTick();
    expect(vm.canView).toBe(false);
    setAuth(false, new Set([HR_PERMS.ANALYSIS_VIEW]));
    await nextTick();
    expect(vm.canView).toBe(true);
  });
  it('后台态导出走 report/export 端点：服务端 CSV Blob 落盘，零本地留痕（B4-T2，替代 I1 拒绝口径）', async () => {
    const wrapper = await mountBackend(
      new Set([HR_PERMS.ANALYSIS_VIEW, HR_PERMS.PERF_CALIBRATE, HR_PERMS.SALARY_VIEW]),
      'U1'
    );
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.reportRows).toHaveLength(200);
    vi.mocked(hrReportExport).mockResolvedValue({ fileName: '花名册.csv', count: 200, content: '\uFEFF姓名\n张三\n' });
    const logsBefore = hdb.changeLogs.length;
    await vm.onExport();
    await flushPromises();
    // 导出走服务端端点（留痕同事务服务端承载），前端不写本地幻影台账、不走演示态 exportRows
    expect(hrReportExport).toHaveBeenCalledWith('roster', undefined, expect.arrayContaining(['name']));
    expect(exportRows).not.toHaveBeenCalled();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
    expect(toasts.value.some(t => t.type === 'success' && t.text === '已导出 200 行')).toBe(true);
  });
  it('后台空数据：六报表逐一切换均空态不塌陷，无 NaN 上屏，导出提示无数据', async () => {
    await reloadHrData();
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.ANALYSIS_VIEW, HR_PERMS.PERF_CALIBRATE, HR_PERMS.SALARY_VIEW]));
    selfMock.userId = 'U1';
    await reloadHrData();
    const wrapper = mountPage();
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    for (const key of ['roster', 'transfer', 'attendance', 'payroll', 'recruit', 'training']) {
      vm.reportKey = key;
      await nextTick();
      expect(vm.reportRows).toHaveLength(0);
      expect(vm.months).toHaveLength(0);
      expect(wrapper.text()).toContain('暂无数据');
    }
    expect(wrapper.text()).not.toContain('NaN');
    await vm.onExport();
    expect(exportRows).not.toHaveBeenCalled();
    expect(reportLogs()).toHaveLength(0);
  });
});
