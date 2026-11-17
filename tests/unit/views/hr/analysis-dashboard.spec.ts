// tests/unit/views/hr/analysis-dashboard.spec.ts
// 20261117-chenweihua：HR 驾驶舱页面级契约（P4 Task 5，FR-POR-03）：
// 卡片矩阵定值（消费 logic-dashboard 冻结口径：在职 175/编制 11.21/培训 8.57/漏斗 17→50→10→8→5/
// 绩效 S9 A6 B5 C2 D2）；卡片点击下钻 drillPath router.push；deptManager 本部门子树口径
// （演示态 D1 根=全量演示口径，后台态按登录档案 deptId 闭包，解析不到=空集不泄露）；
// SALARY_VIEW 成本掩码（deptManager 无码 → '****'+图表授权可见）；空态不塌陷（卡片 0/「—」+NEmpty）；
// ANALYSIS_VIEW 页面守卫（employee 拒绝+直调下钻零跳转，R31/R29）。
// 测试侧兜底（por-self.spec.ts 先例）：真 N* 组件注册、ResizeObserver stub、useAuth/auth store mock、
// theme store mock（useEcharts 真 hook 走 jsdom 零尺寸不 init，不产生真实 canvas）。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { NAlert, NButton, NEmpty, NSelect, NSpace, NSwitch, NTooltip } from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrList } from '@/service/api/hr';
import * as authModule from '@/hooks/business/auth';
import Dashboard from '@/views/hr/analysis/dashboard.vue';
import ChartBox from '@/views/hr/analysis/dashboard/chart-box.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { buildReminders } from '@/views/hr/demo/logic';
import { attendanceAnomalyRate, laborCostTrend, turnoverRate } from '@/views/hr/demo/logic-dashboard';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
const selfMock = vi.hoisted(() => ({ userId: '' }));
const routerMock = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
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
// useEcharts 依赖 theme store（pinia）：mock 亮色主题截断 store 链，hook 本体走真实现。
vi.mock('@/store/modules/theme', () => ({
  useThemeStore: () => ({ darkMode: false, themeColor: '#2080f0' })
}));

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

const naiveComponents = { NAlert, NButton, NEmpty, NSelect, NSpace, NSwitch, NTooltip };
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
  routerMock.push.mockReset();
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
});

function mountPage() {
  const host = mount(defineComponent({ name: 'DashHost', render: () => h(Dashboard) }), {
    attachTo: document.body,
    global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
  });
  wrappers.push(host);
  return host.findComponent(Dashboard);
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
  jobLevel: 'levels',
  headcount: 'headcounts',
  contract: 'contracts',
  certificate: 'certificates',
  onboarding: 'onboardings',
  attendanceDaily: 'attendanceDaily',
  payrollRun: 'payrollRuns',
  payrollDetail: 'payrollDetails',
  perfTask: 'perfTasks',
  trainingEnrollment: 'trainingEnrollments',
  recruitDemand: 'recruitDemands',
  jobPosting: 'jobPostings',
  candidate: 'candidates',
  interview: 'interviews',
  offer: 'offers'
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
const isActive = (e: any) => e.empStatus === 'regular' || e.empStatus === 'probation';

describe('HR 驾驶舱卡片矩阵（FR-POR-03，定值消费 logic-dashboard）', () => {
  it('hrAdmin 演示态：7 张卡定值/顺序/drillPath 映射，结构/绩效/漏斗/编制/培训定值', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.deptScoped).toBe(false);
    const month = localTimestamp().slice(0, 7);
    // 日期相关维度独立重算对账（运行日漂移不硬编码）；日期无关维度硬编码种子定值。
    const turnover = turnoverRate({ employees: hdb.employees, month });
    const anomaly = attendanceAnomalyRate({ daily: hdb.attendanceDaily, month });
    const trend = laborCostTrend({ runs: hdb.payrollRuns, details: hdb.payrollDetails, months: [month] });
    const alerts = buildReminders({
      employees: hdb.employees,
      contracts: hdb.contracts,
      certificates: hdb.certificates,
      now: localTimestamp().slice(0, 10),
      aheadDays: 30
    }).filter(r => r.kind === 'contract' || r.kind === 'certificate');
    expect(vm.cards).toEqual([
      { key: 'headcount', label: '在职人数', value: 175, drillPath: '/hr/core/roster' },
      { key: 'turnover', label: '当月离职率（%）', value: turnover.rate, drillPath: '/hr/core/offboarding' },
      { key: 'utilization', label: '编制使用率（%）', value: 11.21, drillPath: '/hr/core/org' },
      { key: 'anomaly', label: '考勤异常率（%）', value: anomaly, drillPath: '/hr/attendance/exception' },
      { key: 'laborCost', label: '当月人力成本（元）', value: trend[0].cost, drillPath: '/hr/payroll/bank-export' },
      { key: 'training', label: '培训覆盖率（%）', value: 8.57, drillPath: '/hr/training/record' },
      { key: 'alert', label: '合同证照到期预警', value: alerts.length, drillPath: '/hr/core/reminder' }
    ]);
    // 离职分子独立过滤对账（不依赖被测聚合）
    expect(vm.turnover.left).toBe(
      hdb.employees.filter(e => e.empStatus === 'left' && e.leaveDate.slice(0, 7) === month).length
    );
    expect(vm.utilization).toEqual({ used: 12, total: 107, rate: 11.21, over: 0 });
    expect(vm.training).toEqual({ covered: 15, rate: 8.57, avgCredits: 2.07 });
    expect(vm.perfDist).toEqual([
      { grade: 'S', count: 9 },
      { grade: 'A', count: 6 },
      { grade: 'B', count: 5 },
      { grade: 'C', count: 2 },
      { grade: 'D', count: 2 }
    ]);
    expect(vm.funnel).toEqual([
      { name: '需求人数', count: 17, rate: null },
      { name: '候选人', count: 50, rate: 294.12 },
      { name: '面试', count: 10, rate: 20 },
      { name: 'Offer', count: 8, rate: 80 },
      { name: '入职', count: 5, rate: 62.5 }
    ]);
    expect(vm.structure.byDept).toEqual([
      { name: '总经办', count: 15 },
      { name: '人力资源部', count: 15 },
      { name: '财务部', count: 15 },
      { name: '研发中心', count: 15 },
      { name: '测试部', count: 15 },
      { name: '产品部', count: 15 },
      { name: '市场部', count: 15 },
      { name: '销售部', count: 14 },
      { name: '华东销售部', count: 14 },
      { name: '华南销售部', count: 14 },
      { name: '运营部', count: 14 },
      { name: '行政部', count: 14 }
    ]);
    const cards = wrapper.findAll('.hr-dash__card');
    expect(cards).toHaveLength(7);
    expect(wrapper.text()).toContain('在职人数');
    expect(wrapper.text()).toContain('175');
    expect(wrapper.text()).toContain('11.21');
    expect(wrapper.text()).toContain('8.57');
    expect(wrapper.text()).not.toContain('NaN');
    // 图表五联：结构饼/入离职折线/漏斗/绩效柱/成本折线（useEcharts 包装组件）
    expect(wrapper.findAllComponents(ChartBox)).toHaveLength(5);
  });
  it('卡片点击下钻：逐卡 router.push(drillPath)；图表 option 消费聚合定值', async () => {
    const wrapper = await mountLoaded();
    const vm = wrapper.vm as any;
    const cards = wrapper.findAll('.hr-dash__card');
    for (const card of cards) await card.trigger('click');
    expect(routerMock.push.mock.calls.map(c => c[0])).toEqual([
      '/hr/core/roster',
      '/hr/core/offboarding',
      '/hr/core/org',
      '/hr/attendance/exception',
      '/hr/payroll/bank-export',
      '/hr/training/record',
      '/hr/core/reminder'
    ]);
    // 饼图默认部门维度，切换学历维度后 option 随动
    expect(vm.pieOption.series[0].data).toEqual(
      vm.structure.byDept.map((r: any) => ({ name: r.name, value: r.count }))
    );
    vm.structureDim = 'education';
    await nextTick();
    expect(vm.pieOption.series[0].data).toEqual([
      { name: '博士', value: 43 },
      { name: '硕士', value: 44 },
      { name: '本科', value: 44 },
      { name: '大专', value: 44 }
    ]);
    expect(vm.funnelOption.series[0].data).toEqual([
      { name: '需求人数', value: 17 },
      { name: '候选人', value: 50 },
      { name: '面试', value: 10 },
      { name: 'Offer', value: 8 },
      { name: '入职', value: 5 }
    ]);
    expect(vm.perfOption.xAxis.data).toEqual(['S', 'A', 'B', 'C', 'D']);
    expect(vm.perfOption.series[0].data).toEqual([9, 6, 5, 2, 2]);
    // 入离职趋势：近 6 个月轴，入职/离职双系列与原始档案逐月独立重算一致
    expect(vm.flowTrend).toHaveLength(6);
    expect(vm.flowTrend.at(-1).month).toBe(localTimestamp().slice(0, 7));
    vm.flowTrend.forEach((r: any) => {
      expect(r.hired).toBe(hdb.employees.filter(e => e.entryDate.slice(0, 7) === r.month).length);
      expect(r.left).toBe(
        hdb.employees.filter(e => e.empStatus === 'left' && e.leaveDate.slice(0, 7) === r.month).length
      );
    });
    expect(vm.trendOption.series.map((s: any) => s.name)).toEqual(['入职', '离职']);
    expect(vm.costOption.xAxis.data).toEqual(vm.flowTrend.map((r: any) => r.month));
    expect(vm.costOption.series[0].data).toEqual(vm.costTrend.map((r: any) => r.cost));
  });
});

describe('deptManager 本部门口径（子树闭包，页面侧过滤入参）', () => {
  it('演示态 deptManager：D1 根=全量演示口径，卡片定值不变但成本掩码（无 SALARY_VIEW）', async () => {
    const wrapper = await mountLoaded();
    setDemoRole('deptManager');
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.deptScoped).toBe(true);
    expect(vm.managerDeptId).toBe('D1');
    expect(vm.cards[0].value).toBe(175);
    expect(vm.canSalary).toBe(false);
    expect(vm.cardText(vm.cards[4])).toBe('****');
    expect(wrapper.findAll('.hr-dash__card')[4].text()).toContain('****');
    expect(wrapper.text()).toContain('授权可见');
    // 成本图不渲染（掩码态），其余四图仍在
    expect(wrapper.findAllComponents(ChartBox)).toHaveLength(4);
    // 下钻仍可用（目标页自带守卫）
    await wrapper.findAll('.hr-dash__card')[0].trigger('click');
    expect(routerMock.push).toHaveBeenCalledWith('/hr/core/roster');
  });
  it('后台态 U8（D8 销售子树 D8/D9/D10）：employees/编制/考勤/绩效/培训/漏斗全链路本部门过滤', async () => {
    const wrapper = await mountBackend(new Set([HR_PERMS.ANALYSIS_VIEW]), 'U8');
    const vm = wrapper.vm as any;
    expect(vm.deptScoped).toBe(true);
    expect(vm.managerDeptId).toBe('D8');
    const deptSet = new Set(['D8', 'D9', 'D10']);
    const scoped = hdb.employees.filter(e => deptSet.has(e.deptId));
    const scopedIds = new Set(scoped.map(e => e.id));
    expect(vm.scopedEmployees.map((e: any) => e.id).sort()).toEqual([...scopedIds].sort());
    expect(vm.cards[0].value).toBe(scoped.filter(isActive).length);
    expect(vm.cards[0].value).toBeLessThan(175);
    // 结构桶只含销售子树部门
    expect(vm.structure.byDept.every((r: any) => ['销售部', '华东销售部', '华南销售部'].includes(r.name))).toBe(true);
    // 编制：仅子树部门编制行
    const headcounts = hdb.headcounts.filter(hc => deptSet.has(hc.deptId));
    expect(vm.utilization.total).toBe(headcounts.reduce((s, hc) => s + hc.count, 0));
    // 绩效分布：仅子树员工当季已评级任务
    const period = vm.perfPeriod;
    const graded = hdb.perfTasks.filter(t => scopedIds.has(t.userId) && t.period === period && t.grade !== '');
    expect(vm.perfDist.reduce((s: number, r: any) => s + r.count, 0)).toBe(graded.length);
    // 培训覆盖：分母=子树在职
    expect(vm.training.rate).toBe(
      scoped.filter(isActive).length > 0
        ? Math.round(
            (new Set(
              hdb.trainingEnrollments
                .filter(t => scopedIds.has(t.userId) && t.status === 'completed')
                .map(t => t.userId)
            ).size /
              scoped.filter(isActive).length) *
              10000
          ) / 100
        : null
    );
    // 漏斗：需求按部门→ postings →面试/Offer→候选人经链路归口，入职按 deptId
    const demands = hdb.recruitDemands.filter(d => deptSet.has(d.deptId));
    const demandIds = new Set(demands.map(d => d.id));
    const postingIds = new Set(hdb.jobPostings.filter(p => demandIds.has(p.demandId)).map(p => p.id));
    const interviews = hdb.interviews.filter(i => postingIds.has(i.postingId));
    const offers = hdb.offers.filter(o => postingIds.has(o.postingId));
    const candIds = new Set([...interviews.map(i => i.candidateId), ...offers.map(o => o.candidateId)]);
    expect(vm.funnel.map((s: any) => s.count)).toEqual([
      demands.reduce((s, d) => s + d.headcount, 0),
      candIds.size,
      new Set(interviews.map(i => i.candidateId)).size,
      offers.length,
      hdb.onboardings.filter(o => deptSet.has(o.deptId)).length
    ]);
    // 成本掩码：无 SALARY_VIEW 卡值 '****'，DOM 不落成本明文
    expect(vm.cardText(vm.cards[4])).toBe('****');
  });
  it('后台态 hrAdmin 近似（PERF_CALIBRATE 持有者）：全量口径+成本明文；解析不到档案=空集不泄露', async () => {
    const wrapper = await mountBackend(
      new Set([HR_PERMS.ANALYSIS_VIEW, HR_PERMS.PERF_CALIBRATE, HR_PERMS.SALARY_VIEW]),
      'U1'
    );
    const vm = wrapper.vm as any;
    expect(vm.deptScoped).toBe(false);
    expect(vm.cards[0].value).toBe(175);
    expect(vm.canSalary).toBe(true);
    expect(vm.cardText(vm.cards[4])).toBe(String(vm.cards[4].value));
    expect(wrapper.findAllComponents(ChartBox)).toHaveLength(5);
    // 部门口径登录档案解析不到：空集，全员数据不得泄露（收 PERF_CALIBRATE 回落部门口径）
    setAuth(false, new Set([HR_PERMS.ANALYSIS_VIEW]));
    selfMock.userId = 'GHOST';
    await nextTick();
    expect(vm.scopedEmployees).toHaveLength(0);
    expect(vm.cards[0].value).toBe(0);
    expect(vm.structure.byDept).toEqual([]);
    expect(wrapper.text()).toContain('暂无数据');
  });
});

describe('空态与守卫（ANALYSIS_VIEW）', () => {
  it('后台空数据：卡片 0/「—」不塌陷，图表面板 NEmpty，无 NaN 上屏', async () => {
    await reloadHrData();
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.ANALYSIS_VIEW, HR_PERMS.PERF_CALIBRATE, HR_PERMS.SALARY_VIEW]));
    selfMock.userId = 'U1';
    await reloadHrData();
    const wrapper = mountPage();
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(wrapper.findAll('.hr-dash__card')).toHaveLength(7);
    expect(vm.cards.map((c: any) => c.value)).toEqual([0, null, null, null, 0, null, 0]);
    expect(vm.cardText(vm.cards[1])).toBe('—');
    expect(wrapper.text()).toContain('—');
    expect(wrapper.text()).toContain('暂无数据');
    expect(wrapper.text()).not.toContain('NaN');
    expect(wrapper.findAllComponents(ChartBox)).toHaveLength(0);
    // 分档轴稳定：空数据司龄仍全档输出（图表轴不塌陷）
    expect(vm.structure.tenureBands).toHaveLength(5);
    expect(vm.structure.tenureBands.every((b: any) => b.count === 0)).toBe(true);
  });
  it('employee 无 ANALYSIS_VIEW：守卫拒绝，卡片不进 DOM，直调下钻零跳转（R31）；R29 收回即撤', async () => {
    const wrapper = await mountLoaded();
    setDemoRole('employee');
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(false);
    expect(wrapper.text()).toContain('无分析查看权限');
    expect(wrapper.findAll('.hr-dash__card')).toHaveLength(0);
    expect(wrapper.findAllComponents(ChartBox)).toHaveLength(0);
    vm.drill(vm.cards[0]);
    expect(routerMock.push).not.toHaveBeenCalled();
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
});
