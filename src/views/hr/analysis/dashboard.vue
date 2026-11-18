<script setup lang="ts">
// 20261117-chenweihua：HR 驾驶舱（P4 Task 5，FR-POR-03）。卡片矩阵/图表/下钻全部消费
// logic-dashboard 冻结聚合（T1 签名不重复建口径）；预警数消费 P0 buildReminders 现算 +
// hdb.reminders 已处理事实按 id 合并（reminder.vue 先例，窗口定值 30 天不随提醒中心页内配置漂移）。
// ANALYSIS_VIEW 页面守卫；deptManager 本部门口径：演示态固定 D1 根（perf/task.vue 冻结演示口径，
// 根子树=全量），后台态按登录档案 deptId 以 parentId 闭包展开子树（sys_dept ancestors 等价口径，
// HrDept 无 ancestors 字段），解析不到档案=空集不泄露；成本卡/成本图 SALARY_VIEW 掩码（****）。
// 图表走共享 useEcharts（dashboard/chart-box.vue），主题继承；空态 NEmpty 不塌陷。
// 依赖：demo/{store,mode,logic,logic-dashboard}、core/perms、hooks/common/echarts。被依赖：/hr/analysis/dashboard 路由。
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { hrDashboard } from '@/service/api/hr-actions';
import { useAuthStore } from '@/store/modules/auth';
import type { DashboardCard, HeadcountStructure } from '../demo/logic-dashboard';
import {
  attendanceAnomalyRate,
  dashboardCards,
  headcountStructure,
  headcountUtilization,
  laborCostTrend,
  perfDistribution,
  recruitFunnel,
  trainingCoverage,
  turnoverRate
} from '../demo/logic-dashboard';
import { buildReminders, mergeHandledReminders } from '../demo/logic';
import { hdb, localTimestamp, pushToast } from '../demo/store';
import { demoMode, demoRole } from '../demo/mode';
import { HR_PERMS, hrCan } from '../core/perms';
import HrPage from '../components/hr-page.vue';
import ChartBox from './dashboard/chart-box.vue';
import { costLineOptionOf, flowTrendOptionOf, funnelOptionOf, perfBarOptionOf, pieOptionOf } from './dashboard/options';

const router = useRouter();
const canView = computed(() => hrCan(HR_PERMS.ANALYSIS_VIEW));
// B4-T2：后台态改接 GET /hr/dashboard 服务端聚合（B4-T1 DashboardVo），演示态保留客户端聚合。
// 后端全局 Number→String 序列化（雪花 id 防精度丢失），BigDecimal 比率/Integer 计数到前端是字符串，
// 下方 numOf/intOf/nameCounts 统一归一为 Number（null 透传，展示侧落「—」不臆造 0）。
const backendVo = ref<any | null>(null);
async function loadBackend(): Promise<void> {
  if (demoMode.value || !canView.value) {
    backendVo.value = null;
    return;
  }
  try {
    backendVo.value = await hrDashboard();
  } catch {
    backendVo.value = null; // 失败提示由全局请求层原样冒后端 msg；空态不回退假数据
  }
}
watch([demoMode, canView], loadBackend, { immediate: true });
const useBackend = computed(() => !demoMode.value && backendVo.value !== null);
function numOf(v: any): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function intOf(v: any): number {
  return numOf(v) ?? 0;
}
function nameCounts(rows: any[]): { name: string; count: number }[] {
  return (rows ?? []).map(r => ({ name: String(r.name ?? ''), count: intOf(r.count) }));
}
const EMPTY_STRUCTURE = { byDept: [], bySequence: [], byLevel: [], tenureBands: [], ageBands: [], education: [] };
function adaptStructure(s: any) {
  if (!s) return EMPTY_STRUCTURE;
  return {
    byDept: nameCounts(s.byDept),
    bySequence: nameCounts(s.bySequence),
    byLevel: nameCounts(s.byLevel),
    tenureBands: nameCounts(s.tenureBands),
    ageBands: nameCounts(s.ageBands),
    education: nameCounts(s.education)
  };
}
// 成本卡可见性门：后台态以服务端 SALARY_VIEW 判定为准（vo.canSalary），演示态走 hrCan。
const canSalary = computed(() => (useBackend.value ? Boolean(backendVo.value.canSalary) : hrCan(HR_PERMS.SALARY_VIEW)));
// 全量管理口径：演示态 hrAdmin；后台态以 PERF_CALIBRATE 持有者近似（校准仅 hrAdmin，perf/task.vue 冻结先例）。
const canManageAll = computed(() => (demoMode.value ? demoRole.value === 'hrAdmin' : hrCan(HR_PERMS.PERF_CALIBRATE)));
const deptScoped = computed(() => (useBackend.value ? Boolean(backendVo.value.deptScoped) : !canManageAll.value));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，部门口径落空集不泄露）。
const selfUserId = computed(() => (demoMode.value ? 'U1' : String(useAuthStore().userInfo.user?.userId ?? '')));
const managerDeptId = computed(() => {
  if (useBackend.value) return String(backendVo.value.managerDeptId ?? '');
  return demoMode.value ? 'D1' : (hdb.employees.find(e => e.id === selfUserId.value)?.deptId ?? '');
});
// 基准日/月/季：本地日历口径（R16/R46，localTimestamp 同源），页面生命周期内定值。
const today = localTimestamp().slice(0, 10);
const month = today.slice(0, 7);
const perfPeriod = `${today.slice(0, 4)}-Q${Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1}`;
// 近 6 个月轴（含当月）：纯年月数值运算不引 Date，避免时区跨月漂移；空数据月轴不丢（空态不塌陷）。
function recentMonths(n: number): string[] {
  const base = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
  return Array.from({ length: n }, (_, i) => {
    const t = base - (n - 1 - i);
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
  });
}
const months = recentMonths(6);

// 部门子树闭包：HrDept 仅 parentId（无 ancestors 冗余列），迭代收编直到不动点，等价 sys_dept ancestors 口径。
function subtreeIds(rootId: string): Set<string> {
  const out = new Set<string>();
  if (!rootId) return out;
  out.add(rootId);
  let grew = true;
  while (grew) {
    grew = false;
    for (const d of hdb.depts) {
      if (out.has(d.parentId) && !out.has(d.id)) {
        out.add(d.id);
        grew = true;
      }
    }
  }
  return out;
}
const deptIds = computed(() => (canManageAll.value ? null : subtreeIds(managerDeptId.value)));
const scopedEmployees = computed(() =>
  deptIds.value ? hdb.employees.filter(e => deptIds.value!.has(e.deptId)) : hdb.employees
);
const scopedIds = computed(() => new Set(scopedEmployees.value.map(e => e.id)));
// userId 归属集合的从属集合统一按在职+离职全档案归口（离职者历史事实仍属本部门，聚合函数内部再做在职门）。
function byUser<T extends { userId: string }>(rows: T[]): T[] {
  return deptIds.value ? rows.filter(r => scopedIds.value.has(r.userId)) : rows;
}

const structure = computed(() =>
  useBackend.value
    ? adaptStructure(backendVo.value.structure)
    : headcountStructure({ employees: scopedEmployees.value, depts: hdb.depts, levels: hdb.levels, now: today })
);
const turnover = computed(() =>
  useBackend.value
    ? {
        rate: numOf(backendVo.value.turnover?.rate),
        left: intOf(backendVo.value.turnover?.left),
        avg: intOf(backendVo.value.turnover?.avg)
      }
    : turnoverRate({ employees: scopedEmployees.value, month })
);
const utilization = computed(() =>
  useBackend.value
    ? {
        used: intOf(backendVo.value.utilization?.used),
        total: intOf(backendVo.value.utilization?.total),
        rate: numOf(backendVo.value.utilization?.rate),
        over: intOf(backendVo.value.utilization?.over)
      }
    : headcountUtilization({
        headcounts: deptIds.value ? hdb.headcounts.filter(h => deptIds.value!.has(h.deptId)) : hdb.headcounts,
        employees: scopedEmployees.value
      })
);
const anomalyRate = computed(() =>
  useBackend.value
    ? numOf(backendVo.value.anomalyRate)
    : attendanceAnomalyRate({ daily: byUser(hdb.attendanceDaily), month })
);
// 成本：明细按 userId 归口本部门（runs 是全公司核算单，部门成本=其明细子集净 pay 合计，口径由 monthlyCost 承担）。
const costTrend = computed(() =>
  useBackend.value
    ? ((backendVo.value.costTrend ?? []) as any[]).map((r: any) => ({
        month: String(r.month ?? ''),
        cost: numOf(r.cost) ?? 0
      }))
    : laborCostTrend({ runs: hdb.payrollRuns, details: byUser(hdb.payrollDetails), months })
);
const perfDist = computed(() =>
  useBackend.value
    ? ((backendVo.value.perfDist ?? []) as any[]).map((r: any) => ({
        grade: String(r.grade ?? ''),
        count: intOf(r.count)
      }))
    : perfDistribution({ tasks: byUser(hdb.perfTasks), period: perfPeriod })
);
const training = computed(() =>
  useBackend.value
    ? {
        covered: intOf(backendVo.value.training?.covered),
        rate: numOf(backendVo.value.training?.rate),
        avgCredits: numOf(backendVo.value.training?.avgCredits)
      }
    : trainingCoverage({ enrollments: byUser(hdb.trainingEnrollments), employees: scopedEmployees.value })
);
// 漏斗部门口径：需求按 deptId → 发布单 → 面试/Offer 按 postingId → 候选人经面试/Offer 链路归口
// （候选人无部门字段，未进链路者不归属任何部门）；入职单自带 deptId 直接过滤。全量口径原样透传（T1 定值）。
const funnel = computed(() => {
  if (useBackend.value) {
    return ((backendVo.value.funnel ?? []) as any[]).map((r: any) => ({
      name: String(r.name ?? ''),
      count: intOf(r.count),
      rate: numOf(r.rate)
    }));
  }
  const set = deptIds.value;
  if (!set) {
    return recruitFunnel({
      demands: hdb.recruitDemands,
      candidates: hdb.candidates,
      interviews: hdb.interviews,
      offers: hdb.offers,
      onboardings: hdb.onboardings
    });
  }
  const demands = hdb.recruitDemands.filter(d => set.has(d.deptId));
  const demandIds = new Set(demands.map(d => d.id));
  const postingIds = new Set(hdb.jobPostings.filter(p => demandIds.has(p.demandId)).map(p => p.id));
  const interviews = hdb.interviews.filter(i => postingIds.has(i.postingId));
  const offers = hdb.offers.filter(o => postingIds.has(o.postingId));
  const candIds = new Set([...interviews.map(i => i.candidateId), ...offers.map(o => o.candidateId)]);
  return recruitFunnel({
    demands,
    candidates: hdb.candidates.filter(c => candIds.has(c.id)),
    interviews,
    offers,
    onboardings: hdb.onboardings.filter(o => set.has(o.deptId))
  });
});
// 预警数：合同/证照到期未处理条数。buildReminders 现算 + handled 人工事实按 id 合并（reminder.vue 口径），
// 窗口定值 30 天（驾驶舱是全局概览，不随提醒中心页内 aheadDays 配置漂移）。
const alertCount = computed(() => {
  // B4-T2：后台态预警数由服务端聚合（现算+台账 handled 合并，窗口定值 30 天）直接消费。
  if (useBackend.value) return intOf(backendVo.value.alertCount);
  const fresh = buildReminders({
    employees: scopedEmployees.value,
    contracts: byUser(hdb.contracts),
    certificates: byUser(hdb.certificates),
    now: today,
    aheadDays: 30
  });
  // B4-T2：handled 合并键改 kind+userId+dueDate（雪花 id 与确定性键两域不命中，reminder.vue 同口径）。
  const merged = mergeHandledReminders(fresh, hdb.reminders);
  return merged.filter(r => (r.kind === 'contract' || r.kind === 'certificate') && !r.handled).length;
});
// 在职口径全模块统一：试用+正式（logic-dashboard isActive 同口径，规则层未导出不改）。
const activeCount = computed(() =>
  useBackend.value
    ? intOf(backendVo.value.activeCount)
    : scopedEmployees.value.filter(e => e.empStatus === 'regular' || e.empStatus === 'probation').length
);
const cards = computed<DashboardCard[]>(() =>
  useBackend.value
    ? (backendVo.value.cards ?? []).map((c: any) => ({
        key: String(c.key ?? ''),
        label: String(c.label ?? ''),
        value: numOf(c.value),
        drillPath: String(c.drillPath ?? '')
      }))
    : dashboardCards({
        activeCount: activeCount.value,
        turnoverRate: turnover.value.rate,
        utilizationRate: utilization.value.rate,
        anomalyRate: anomalyRate.value,
        monthCost: costTrend.value.at(-1)?.cost ?? 0,
        trainingRate: training.value.rate,
        alertCount: alertCount.value
      })
);
// 展示口径：null 落「—」不臆造 0%；成本无 SALARY_VIEW 固定串掩码（maskSalary R49 精神，量级不外泄）。
// B4-T2：卡片按归一后的 Number value 渲染（String(Number) 去 BigDecimal 尾零差异，与服务端 text 口径对齐）。
function cardText(c: DashboardCard): string {
  // 掩码先于 null 判定：后台态无 SALARY_VIEW 时服务端成本卡 value=null+text=****，
  // 若先落「—」会把「无权限」误呈现为「无数据」（B4-T2 契约）。
  if (c.key === 'laborCost' && !canSalary.value) return '****';
  if (c.value === null) return '—';
  return String(c.value);
}
// 下钻：目标列表页自带守卫；本页守卫拒绝后残留卡片直调也不得跳转（R31 独立复核）。
function drill(c: DashboardCard): void {
  if (!canView.value) {
    pushToast('error', '无分析查看权限');
    return;
  }
  router.push(c.drillPath);
}

const structureDim = ref<keyof HeadcountStructure>('byDept');
const dimOptions = [
  { label: '按部门', value: 'byDept' },
  { label: '按序列', value: 'bySequence' },
  { label: '按职级', value: 'byLevel' },
  { label: '按司龄', value: 'tenureBands' },
  { label: '按年龄', value: 'ageBands' },
  { label: '按学历', value: 'education' }
];
const structureRows = computed(() => structure.value[structureDim.value]);
// 入离职趋势：入职按 entryDate 落月（含其后离职者，入职是历史事实）、离职按 left+leaveDate 落月，
// 与 turnoverRate 分子同口径；页面侧逐月计数（logic-dashboard 无趋势函数，不建第二份比率口径）。
const flowTrend = computed(() =>
  useBackend.value
    ? ((backendVo.value.flowTrend ?? []) as any[]).map((r: any) => ({
        month: String(r.month ?? ''),
        hired: intOf(r.hired),
        left: intOf(r.left)
      }))
    : months.map(m => ({
        month: m,
        hired: scopedEmployees.value.filter(e => e.entryDate.slice(0, 7) === m).length,
        left: scopedEmployees.value.filter(e => e.empStatus === 'left' && e.leaveDate.slice(0, 7) === m).length
      }))
);
// 基准日/季展示：后台态消费服务端口径元数据（页面生命周期定值由服务端承接），演示态本地时钟。
const displayToday = computed(() => (useBackend.value ? String(backendVo.value.today ?? today) : today));
const displayPerfPeriod = computed(() =>
  useBackend.value ? String(backendVo.value.perfPeriod ?? perfPeriod) : perfPeriod
);

const pieOption = computed(() => pieOptionOf(structureRows.value));
const trendOption = computed(() => flowTrendOptionOf(flowTrend.value));
const funnelOption = computed(() => funnelOptionOf(funnel.value));
const perfOption = computed(() => perfBarOptionOf(perfDist.value));
const costOption = computed(() => costLineOptionOf(costTrend.value));
// 空态判定：全 0 也落 NEmpty（分档轴全 0 画饼无意义），轴稳定性由聚合层保证、展示层不塌陷。
const hasPie = computed(() => structureRows.value.some(r => r.count > 0));
const hasFlow = computed(() => flowTrend.value.some(r => r.hired > 0 || r.left > 0));
const hasFunnel = computed(() => funnel.value.some(s => s.count > 0));
const hasPerf = computed(() => perfDist.value.length > 0);
const hasCost = computed(() => costTrend.value.some(r => r.cost > 0));

defineExpose({
  backendVo,
  useBackend,
  loadBackend,
  displayToday,
  displayPerfPeriod,
  canView,
  canSalary,
  deptScoped,
  managerDeptId,
  scopedEmployees,
  structure,
  structureDim,
  turnover,
  utilization,
  anomalyRate,
  training,
  perfDist,
  perfPeriod,
  funnel,
  costTrend,
  flowTrend,
  alertCount,
  cards,
  cardText,
  drill,
  pieOption,
  trendOption,
  funnelOption,
  perfOption,
  costOption
});
</script>

<template>
  <HrPage title="HR驾驶舱">
    <template v-if="canView">
      <div class="hr-dash__cards">
        <div v-for="c in cards" :key="c.key" class="hr-dash__card" @click="drill(c)">
          <div class="hr-dash__card-value">{{ cardText(c) }}</div>
          <div class="hr-dash__card-label">{{ c.label }}</div>
        </div>
      </div>
      <div class="hr-dash__grid">
        <section class="hr-dash__panel">
          <header class="hr-dash__panel-head">
            <span>人数结构</span>
            <NSelect
              :value="structureDim"
              :options="dimOptions"
              size="small"
              class="hr-dash__dim"
              @update:value="(v: keyof HeadcountStructure) => (structureDim = v)"
            />
          </header>
          <ChartBox v-if="hasPie" :option="pieOption" />
          <NEmpty v-else description="暂无数据" />
        </section>
        <section class="hr-dash__panel">
          <header class="hr-dash__panel-head"><span>入离职趋势（近6个月）</span></header>
          <ChartBox v-if="hasFlow" :option="trendOption" />
          <NEmpty v-else description="暂无数据" />
        </section>
        <section class="hr-dash__panel">
          <header class="hr-dash__panel-head"><span>招聘漏斗</span></header>
          <ChartBox v-if="hasFunnel" :option="funnelOption" />
          <NEmpty v-else description="暂无数据" />
        </section>
        <section class="hr-dash__panel">
          <header class="hr-dash__panel-head">
            <span>绩效等级分布（{{ displayPerfPeriod }}）</span>
          </header>
          <ChartBox v-if="hasPerf" :option="perfOption" />
          <NEmpty v-else description="暂无数据" />
        </section>
        <section class="hr-dash__panel">
          <header class="hr-dash__panel-head"><span>人力成本趋势（元）</span></header>
          <template v-if="canSalary">
            <ChartBox v-if="hasCost" :option="costOption" />
            <NEmpty v-else description="暂无数据" />
          </template>
          <NEmpty v-else description="授权可见（hr:payroll:salary:view）" />
        </section>
        <section class="hr-dash__panel">
          <header class="hr-dash__panel-head"><span>关键指标</span></header>
          <div class="hr-dash__facts">
            <div class="hr-dash__fact">
              <span class="hr-dash__fact-label">编制占用 / 编制总数</span>
              <span class="hr-dash__fact-value">{{ utilization.used }} / {{ utilization.total }}</span>
            </div>
            <div class="hr-dash__fact">
              <span class="hr-dash__fact-label">超编岗位数</span>
              <span class="hr-dash__fact-value">{{ utilization.over }}</span>
            </div>
            <div class="hr-dash__fact">
              <span class="hr-dash__fact-label">当月离职 / 月平均在职</span>
              <span class="hr-dash__fact-value">{{ turnover.left }} / {{ turnover.avg }}</span>
            </div>
            <div class="hr-dash__fact">
              <span class="hr-dash__fact-label">培训覆盖人数</span>
              <span class="hr-dash__fact-value">{{ training.covered }}</span>
            </div>
            <div class="hr-dash__fact">
              <span class="hr-dash__fact-label">人均学分</span>
              <span class="hr-dash__fact-value">{{ training.avgCredits ?? '—' }}</span>
            </div>
            <div class="hr-dash__fact">
              <span class="hr-dash__fact-label">口径说明</span>
              <span class="hr-dash__fact-value hr-dash__fact-note">
                {{ deptScoped ? '本部门及子部门' : '全公司' }} · 截至 {{ displayToday }}
              </span>
            </div>
          </div>
        </section>
      </div>
    </template>
    <NEmpty v-else description="无分析查看权限（hr:analysis:view）" />
  </HrPage>
</template>

<style scoped>
.hr-dash__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
.hr-dash__card {
  padding: 12px 14px;
  border-radius: var(--app-radius, 6px);
  background: var(--container-bg-color, #fff);
  border: 1px solid var(--divider-color, #efeff5);
  cursor: pointer;
  transition: border-color 0.2s;
}
.hr-dash__card:hover {
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  border-color: rgb(var(--primary-color));
}
.hr-dash__card-value {
  font-size: 22px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}
.hr-dash__card-label {
  margin-top: 4px;
  font-size: 12px;
  opacity: 0.75;
}
.hr-dash__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: 12px;
}
.hr-dash__panel {
  padding: 12px 14px;
  border-radius: var(--app-radius, 6px);
  background: var(--container-bg-color, #fff);
  border: 1px solid var(--divider-color, #efeff5);
  min-height: 320px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hr-dash__panel-head {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
}
.hr-dash__dim {
  width: 110px;
}
.hr-dash__facts {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hr-dash__fact {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
}
.hr-dash__fact-label {
  opacity: 0.75;
}
.hr-dash__fact-value {
  font-weight: 600;
}
.hr-dash__fact-note {
  font-weight: 400;
  font-size: 12px;
}
</style>
