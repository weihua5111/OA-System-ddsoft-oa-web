<script setup lang="ts">
// 20261229-chenweihua：费控驾驶舱（KPI CHT-01 + 图表 CHT-02~06，数据统一走 adapter）。
// 口径：指标卡片与 AI 能力共用 semantic/metrics；图表与数值同源，不写死假数组。
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NSelect, NSpin } from 'naive-ui';
import {
  type BudgetPeriod,
  type DashboardOverview,
  type DeptOption,
  type ExpenseSubject
} from '@/types/api/expense-control';
import ExpPage from '../components/ExpPage.vue';
import ExpStatCard from '../components/ExpStatCard.vue';
import ExpBadge from '../components/ExpBadge.vue';
import ExpChart from '../components/ExpChart.vue';
import { ALERT_LEVEL_LABEL, ALERT_LEVEL_TONE, PERIOD_STATUS_LABEL } from '../components/labels';
import { demoMode } from '../demo/mode';
import { errorMessageOf, expenseDataSource, pickDefaultPeriodId } from '../adapter';
import {
  EXPENSE_ROUTES,
  type ExpenseMetricSnapshot,
  buildExpensePageTask,
  formatMoney,
  formatPercent,
  formatWan,
  metricCardsOf
} from '../ai-native/semantic';

const router = useRouter();
const loading = ref(true);
const error = ref('');
const periods = ref<BudgetPeriod[]>([]);
const depts = ref<DeptOption[]>([]);
const subjects = ref<ExpenseSubject[]>([]);
const periodId = ref('');
const deptId = ref<string | null>(null);
const subjectId = ref<string | null>(null);
const overview = ref<DashboardOverview | null>(null);

const periodOptions = computed(() =>
  periods.value.map(p => ({ label: `${p.name}（${PERIOD_STATUS_LABEL[p.status]}）`, value: p.id }))
);
const deptOptions = computed(() => depts.value.map(d => ({ label: d.name, value: d.id })));
const subjectOptions = computed(() =>
  subjects.value.map(s => ({ label: s.parentId ? `\u3000${s.name}` : s.name, value: s.id }))
);

const metricSnapshot = computed<ExpenseMetricSnapshot | null>(() => {
  const m = overview.value?.metrics;
  if (!m) return null;
  return {
    total: m.total,
    committed: m.committed,
    used: m.used,
    available: m.available,
    executionRate: m.executionRate,
    executionNotice: m.executionNotice,
    overAmount: m.overAmount,
    outOfBudgetAmount: m.outOfBudgetAmount,
    outOfBudgetRatio: m.outOfBudgetRatio,
    alertCount: m.alertCount,
    pendingAdjustCount: m.pendingAdjustCount
  };
});
const cards = computed(() => (metricSnapshot.value ? metricCardsOf(metricSnapshot.value) : []));

const trendLabels = computed(() => (overview.value?.monthly ?? []).map(item => item.label));
const trendSeries = computed(() => {
  const monthly = overview.value?.monthly ?? [];
  return [
    { name: '预算', type: 'bar' as const, values: monthly.map(m => m.budget), color: 'var(--ec-chart-1)' },
    { name: '已用', type: 'bar' as const, values: monthly.map(m => m.used), color: 'var(--ec-chart-2)' },
    { name: '占用', type: 'line' as const, values: monthly.map(m => m.committed), color: 'var(--ec-chart-3)' }
  ];
});
const subjectSlices = computed(() => overview.value?.subjectShare.map(s => ({ label: s.label, value: s.value })) ?? []);
const deptBars = computed(() =>
  (overview.value?.deptRank ?? []).map((item, index) => ({
    label: item.label,
    value: item.value,
    display: formatWan(item.value),
    tone: index === 0 ? ('primary' as const) : ('default' as const),
    sub: `已用 + 占用 ${formatMoney(item.amount)}`
  }))
);
const scopeSlices = computed(() => {
  const list = overview.value?.budgetScopeShare ?? [];
  return list.map((item, index) => ({
    label: item.label,
    value: item.value,
    color: index === 0 ? 'var(--ec-chart-1)' : 'var(--ec-chart-3)'
  }));
});
const riskBars = computed(() =>
  (overview.value?.riskTop ?? []).map(item => ({
    label: item.label,
    value: item.executionRate,
    tone: item.level === 'OVER' ? ('danger' as const) : ('warning' as const),
    display:
      item.overAmount > 0
        ? `${formatPercent(item.executionRate)} · 超${formatWan(item.overAmount)}`
        : formatPercent(item.executionRate),
    sub: `执行率 ${formatPercent(item.executionRate)}`
  }))
);
const hasBudgetData = computed(
  () => (overview.value?.metrics.total ?? 0) > 0 || (overview.value?.metrics.used ?? 0) > 0
);

async function loadMeta(): Promise<void> {
  const [p, d, s] = await Promise.all([
    expenseDataSource.listPeriods(),
    expenseDataSource.listDepts(),
    expenseDataSource.listSubjects()
  ]);
  periods.value = p;
  depts.value = d.filter(item => item.parentId !== null);
  subjects.value = s;
  if (!periodId.value || !p.some(item => item.id === periodId.value)) {
    periodId.value = pickDefaultPeriodId(p);
  }
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    overview.value = await expenseDataSource.getDashboardOverview({
      periodId: periodId.value || undefined,
      deptId: deptId.value || undefined,
      subjectId: subjectId.value || undefined
    });
  } catch (err) {
    error.value = errorMessageOf(err, '加载费控驾驶舱失败');
    overview.value = null;
  } finally {
    loading.value = false;
  }
}

function refresh(): void {
  loadMeta().catch(() => undefined);
  load();
}
function goRoute(route?: string): void {
  if (route) router.push(route).catch(() => undefined);
}
function goAi(prefix: '解读' | '分析' | '草稿'): void {
  router
    .push({
      path: EXPENSE_ROUTES.workspace,
      query: { task: buildExpensePageTask(prefix, EXPENSE_ROUTES.dashboard), from: EXPENSE_ROUTES.dashboard }
    })
    .catch(() => undefined);
}
function onSubjectSlice(label: string): void {
  const matched = subjects.value.find(item => item.name === label);
  if (matched)
    router.push({ path: EXPENSE_ROUTES.report, query: { tab: 'over', subjectId: matched.id } }).catch(() => undefined);
}
function goUsageByScope(): void {
  router
    .push({ path: EXPENSE_ROUTES.usage, query: { budgetScope: 'OUT_OF_BUDGET', periodId: periodId.value } })
    .catch(() => undefined);
}
function onCardClick(card: { key: string; route?: string }): void {
  const pid = periodId.value ? { periodId: periodId.value } : {};
  if (card.key === 'expense.usage.out_of_budget_amount') {
    router.push({ path: EXPENSE_ROUTES.usage, query: { ...pid, budgetScope: 'OUT_OF_BUDGET' } }).catch(() => undefined);
    return;
  }
  if (card.key === 'expense.budget.over_amount') {
    router.push({ path: EXPENSE_ROUTES.report, query: { ...pid, tab: 'over' } }).catch(() => undefined);
    return;
  }
  if (card.key === 'expense.alert.count') {
    router.push({ path: EXPENSE_ROUTES.report, query: { ...pid, tab: 'alert' } }).catch(() => undefined);
    return;
  }
  if (card.route) router.push({ path: card.route, query: pid }).catch(() => undefined);
}
function onMonthClick(label: string): void {
  const month = Number(label.replace(/[^0-9]/g, ''));
  if (!month || month > 12) return;
  router
    .push({ path: EXPENSE_ROUTES.usage, query: { periodId: periodId.value, month: String(month).padStart(2, '0') } })
    .catch(() => undefined);
}
function onDeptClick(label: string): void {
  const item = overview.value?.deptRank.find(d => d.label === label);
  if (!item) return;
  router
    .push({ path: EXPENSE_ROUTES.ledger, query: { periodId: periodId.value, deptId: item.id } })
    .catch(() => undefined);
}
function onRiskClick(label: string): void {
  const item = overview.value?.riskTop.find(d => d.label === label);
  if (!item) return;
  router
    .push({
      path: EXPENSE_ROUTES.report,
      query: { tab: 'over', periodId: periodId.value, deptId: item.deptId, subjectId: item.subjectId }
    })
    .catch(() => undefined);
}

watch([periodId, deptId, subjectId], () => {
  if (periodId.value) load();
});
watch(demoMode, () => {
  refresh();
});
onMounted(async () => {
  try {
    await loadMeta();
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '加载基础数据失败');
    loading.value = false;
  }
});
</script>

<template>
  <ExpPage
    title="费控驾驶舱"
    desc="预算执行总览：总预算、已用、占用、可用、执行率、超预算、预算外与预警；点击指标卡或图表可穿透到对应报表。"
  >
    <template #nav>
      <div class="ec-toolbar">
        <NSelect
          v-model:value="periodId"
          :options="periodOptions"
          placeholder="选择期间"
          style="width: 172px"
          size="small"
        />
        <NSelect
          v-model:value="deptId"
          :options="deptOptions"
          clearable
          placeholder="全部部门"
          style="width: 150px"
          size="small"
        />
        <NSelect
          v-model:value="subjectId"
          :options="subjectOptions"
          clearable
          filterable
          placeholder="全部科目"
          style="width: 180px"
          size="small"
        />
      </div>
    </template>
    <template #actions>
      <NButton size="small" @click="goAi('解读')">AI 本页解读</NButton>
      <NButton size="small" @click="goAi('分析')">AI 本页分析</NButton>
      <NButton size="small" type="primary" @click="refresh">刷新</NButton>
    </template>

    <div v-if="loading" class="ec-panel ec-state"><NSpin size="small" description="正在汇总预算执行数据…" /></div>
    <div v-else-if="error" class="ec-panel ec-state ec-error" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <template v-else-if="overview">
      <div class="ec-summary-row">
        <span>
          期间：
          <b>{{ overview.periodName }}</b>
        </span>
        <span>
          总预算：
          <b>{{ formatMoney(overview.metrics.total) }}</b>
        </span>
        <span>
          可用：
          <b>{{ formatMoney(overview.metrics.available) }}</b>
        </span>
        <span>
          执行率：
          <b>{{ formatPercent(overview.metrics.executionRate) }}</b>
        </span>
        <span>
          待审批调整单：
          <b>{{ overview.metrics.pendingAdjustCount }} 单</b>
        </span>
        <span class="ec-muted">口径：总额度 − 占用 − 已用 = 可用</span>
      </div>

      <div v-if="!hasBudgetData" class="ec-panel ec-state">
        <NEmpty description="所选期间/部门/科目暂无生效预算数据，可切换筛选条件或前往预算编制页提交生效。" />
      </div>

      <section class="ec-kpi-grid" aria-label="KPI 指标组">
        <ExpStatCard
          v-for="card in cards"
          :key="card.key"
          :label="card.label"
          :value="card.display"
          :tone="card.tone"
          :note="card.notice"
          clickable
          @click="onCardClick(card)"
        />
      </section>

      <section class="ec-chart-grid">
        <div class="ec-panel span-8">
          <div class="ec-panel-head">
            <h3 class="ec-panel-title">月度预算执行趋势（CHT-02）</h3>
            <span class="ec-panel-extra">预算 vs 已用 vs 占用（按发生日期归月）</span>
          </div>
          <ExpChart type="combo" :labels="trendLabels" :series="trendSeries" :height="286" @bar-click="onMonthClick" />
        </div>
        <div class="ec-panel span-4">
          <div class="ec-panel-head">
            <h3 class="ec-panel-title">科目费用占比（CHT-04）</h3>
            <button type="button" class="ec-link" @click="goRoute(EXPENSE_ROUTES.ledger)">执行一览 →</button>
          </div>
          <ExpChart type="donut" :slices="subjectSlices" :height="286" @slice-click="onSubjectSlice" />
        </div>
        <div class="ec-panel span-5">
          <div class="ec-panel-head">
            <h3 class="ec-panel-title">部门预算执行排行 Top10（CHT-03）</h3>
            <span class="ec-panel-extra">按 已用 + 占用 降序</span>
          </div>
          <ExpChart type="hbar" :items="deptBars" :height="300" @bar-click="onDeptClick" />
        </div>
        <div class="ec-panel span-3">
          <div class="ec-panel-head">
            <h3 class="ec-panel-title">预算内 / 预算外占比（CHT-05）</h3>
            <button type="button" class="ec-link" @click="goUsageByScope">使用明细 →</button>
          </div>
          <ExpChart type="donut" :slices="scopeSlices" :height="260" @slice-click="goUsageByScope" />
        </div>
        <div class="ec-panel span-4">
          <div class="ec-panel-head">
            <h3 class="ec-panel-title">超预算与预警 Top（CHT-06）</h3>
            <button type="button" class="ec-link" @click="goRoute(`${EXPENSE_ROUTES.report}?tab=alert`)">
              预警清单 →
            </button>
          </div>
          <ExpChart
            type="hbar"
            :items="riskBars"
            :height="300"
            unit="%"
            empty-text="暂无超预算或预警预算行"
            @bar-click="onRiskClick"
          />
        </div>
      </section>

      <section class="ec-panel">
        <div class="ec-panel-head">
          <h3 class="ec-panel-title">预算预警（最近）</h3>
          <button type="button" class="ec-link" @click="goRoute(`${EXPENSE_ROUTES.report}?tab=alert`)">
            查看全部预警 →
          </button>
        </div>
        <ul v-if="overview.alerts.length" class="ec-alert-list">
          <li v-for="alert in overview.alerts.slice(0, 6)" :key="alert.id">
            <ExpBadge :text="ALERT_LEVEL_LABEL[alert.level]" :tone="ALERT_LEVEL_TONE[alert.level]" />
            <span class="ec-alert-title">{{ alert.deptName }} · {{ alert.subjectName }}</span>
            <span class="ec-alert-meta">
              执行率 {{ formatPercent(alert.executionRate) }}（阈值 {{ alert.threshold }}%） ·
              {{ alert.status === 'ACKED' ? '已处理' : '待处理' }}
            </span>
            <button
              type="button"
              class="ec-link"
              @click="
                goRoute(
                  `${EXPENSE_ROUTES.ledger}?deptId=${alert.deptId}&subjectId=${alert.subjectId}&periodId=${alert.periodId}`
                )
              "
            >
              查看预算行 →
            </button>
          </li>
        </ul>
        <NEmpty v-else description="当前筛选条件下没有预警" size="small" />
      </section>
    </template>
  </ExpPage>
</template>

<style scoped>
.ec-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 180px;
}
.ec-error p {
  margin: 0;
  color: var(--ec-error);
  font-size: 13px;
}
.ec-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.ec-chart-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 12px;
}
.span-3 {
  grid-column: span 3;
}
.span-4 {
  grid-column: span 4;
}
.span-5 {
  grid-column: span 5;
}
.span-8 {
  grid-column: span 8;
}
.ec-alert-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ec-alert-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius-sm);
  font-size: 12px;
}
.ec-alert-title {
  color: var(--ec-text);
  font-weight: 500;
}
.ec-alert-meta {
  flex: 1;
  color: var(--ec-muted);
}
@media (max-width: 1280px) {
  .ec-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .span-3,
  .span-4,
  .span-5,
  .span-8 {
    grid-column: span 12;
  }
}
</style>
