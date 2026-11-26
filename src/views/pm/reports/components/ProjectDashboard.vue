<script setup lang="ts">
// 20261127-chenweihua：项目仪表盘——KPI + RAG 可解释健康度 + 快照趋势 + 里程碑 + 成员负载（FR-13.1）
import { computed, ref, watch } from 'vue';
import dayjs from 'dayjs';
import type { EChartsOption } from 'echarts';
import { pmReportApi } from '@/service/api/pm';
import PmHealthBadge from '@/views/pm/components/PmHealthBadge.vue';
import PmChart from './PmChart.vue';
import HealthDetailModal from './HealthDetailModal.vue';
import { CHART_GRID, categoryAxis, chartTooltip, useChartColors, valueAxis } from './chart-theme';
import { ACCEPTANCE_LABEL, CATEGORY_LABEL, DIM_LABEL } from './types';
import type { ProjectDashboardData } from './types';

const props = defineProps<{ projectId: string }>();

const loading = ref(false);
const loadError = ref(false);
const data = ref<ProjectDashboardData | null>(null);
const showHealth = ref(false);
const colors = useChartColors();

async function load() {
  if (!props.projectId) return;
  loading.value = true;
  loadError.value = false;
  try {
    const res = await pmReportApi.projectDashboard(props.projectId);
    data.value = res as unknown as ProjectDashboardData | null;
    if (!res) loadError.value = true;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

watch(() => props.projectId, load, { immediate: true });

/** 从健康度维度指标里取 SPI/CPI（后端 kpi 不含挣值指标，真源在 dimensions.metrics） */
function metricOf(dim: string, key: string): number | null {
  const d = data.value?.health?.dimensions?.find(x => x.dim === dim);
  const v = d?.metrics?.[key];
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

function fmt(v: number | null | undefined, suffix = ''): string {
  return v === null || v === undefined ? '—' : `${v}${suffix}`;
}

const kpis = computed(() => {
  const k = data.value?.kpi;
  return [
    { label: '进度', value: fmt(k?.progress, '%'), sub: `任务 ${fmt(k?.taskTotal)} 个` },
    { label: 'SPI', value: fmt(metricOf('schedule', 'spi')), sub: '进度绩效指数' },
    { label: 'CPI', value: fmt(metricOf('cost', 'cpi')), sub: '成本绩效指数' },
    { label: '开放风险', value: fmt(k?.openRisks), sub: '未关闭风险数' },
    { label: '逾期任务', value: fmt(k?.overdueTasks), sub: '计划已过未完成' },
    { label: '本周工时', value: fmt(k?.weekHours, ' h'), sub: '已通过工时' }
  ];
});

const trendOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const rows = data.value?.trend || [];
  return {
    grid: CHART_GRID,
    tooltip: { trigger: 'axis', ...chartTooltip(c) },
    legend: { top: 0, textStyle: { color: c.muted, fontSize: 11 } },
    xAxis: categoryAxis(
      c,
      rows.map(r => dayjs(r.date).format('MM-DD'))
    ),
    yAxis: [valueAxis(c, '工时(h)'), { ...valueAxis(c, '进度(%)'), max: 100, splitLine: { show: false } }],
    series: [
      {
        name: '剩余工时',
        type: 'line',
        data: rows.map(r => r.remainingHours ?? null),
        itemStyle: { color: c.primary },
        lineStyle: { color: c.primary },
        symbolSize: 5
      },
      {
        name: '进度%',
        type: 'line',
        yAxisIndex: 1,
        data: rows.map(r => r.progress ?? null),
        itemStyle: { color: c.success },
        lineStyle: { color: c.success },
        symbolSize: 5
      }
    ]
  };
});

const categoryCounts = computed(() => {
  const counts = data.value?.kpi?.categoryCounts || {};
  const total = Object.values(counts).reduce((s, n) => s + Number(n || 0), 0);
  return Object.entries(counts).map(([key, n]) => ({
    key,
    label: CATEGORY_LABEL[key] || key,
    count: Number(n || 0),
    pct: total > 0 ? Math.round((Number(n || 0) / total) * 100) : 0
  }));
});

const CATEGORY_DOT: Record<string, string> = {
  todo: 'var(--text-3)',
  doing: 'rgb(var(--primary-color))',
  done: 'rgb(var(--success-color))',
  closed: 'var(--text-4)'
};

const today = dayjs().format('YYYY-MM-DD');
const HEALTH_LABEL: Record<string, string> = { red: '红', yellow: '黄', green: '绿' };
function milestoneOverdue(planned?: string | null, actual?: string | null): boolean {
  return Boolean(planned && !actual && planned < today);
}

function utilizationColor(u?: number | null): string {
  if (u === null || u === undefined) return 'var(--text-4)';
  if (u > 100) return 'rgb(var(--error-color))';
  if (u >= 85) return 'rgb(var(--warning-color))';
  return 'rgb(var(--success-color))';
}
</script>

<template>
  <NSpin :show="loading">
    <NResult v-if="loadError" status="error" title="仪表盘加载失败" description="无权限或后端服务异常">
      <template #footer>
        <NButton size="small" @click="load">重试</NButton>
      </template>
    </NResult>
    <div v-else-if="data" class="dash">
      <!-- KPI 指标组：共用一块面板 + 竖分隔线（Arco §5.3） -->
      <section class="pv-panel kpi-panel">
        <div v-for="k in kpis" :key="k.label" class="kpi-item">
          <span class="kpi-label">{{ k.label }}</span>
          <span class="kpi-value">{{ k.value }}</span>
          <span class="kpi-sub">{{ k.sub }}</span>
        </div>
      </section>

      <div class="dash-grid">
        <section class="pv-panel">
          <header class="panel-head">
            <h3 class="panel-title">快照趋势（近 7 日）</h3>
            <span class="panel-extra">数据源：每日快照表</span>
          </header>
          <PmChart v-if="data.trend?.length" :option="trendOption" :height="240" />
          <NEmpty v-else class="panel-empty" description="暂无快照数据，每日定时任务生成后可见" />
        </section>
        <div class="dash-side">
          <section class="pv-panel">
            <header class="panel-head">
              <h3 class="panel-title">RAG 健康度</h3>
            </header>
            <div class="health-row">
              <PmHealthBadge
                :health="data.health?.health"
                :manual="data.health?.healthManual"
                @detail="showHealth = true"
              />
              <span class="health-hint">点击查看触发指标</span>
            </div>
            <p v-if="data.health?.healthManual === '1'" class="health-reason">
              人工覆写理由：{{ data.health?.healthReason || '未填写' }}（系统评估：{{
                HEALTH_LABEL[data.health?.computedHealth || ''] || data.health?.computedHealth || '—'
              }}）
            </p>
            <ul class="dim-list">
              <li v-for="d in data.health?.dimensions || []" :key="d.dim">
                <span class="dim-dot" :class="`dim-${d.level}`" />
                <span class="dim-name">{{ DIM_LABEL[d.dim] || d.dim }}</span>
                <span class="dim-reason" :title="d.reason">{{ d.reason || '—' }}</span>
              </li>
            </ul>
          </section>
          <section class="pv-panel">
            <header class="panel-head">
              <h3 class="panel-title">成员负载 Top5</h3>
              <span class="panel-extra">未来 7 日</span>
            </header>
            <ul v-if="data.memberLoadTop?.length" class="load-list">
              <li v-for="m in data.memberLoadTop" :key="m.userId">
                <span class="load-name">{{ m.userName || m.userId }}</span>
                <span class="load-track">
                  <span
                    class="load-fill"
                    :style="{
                      width: `${Math.min(Number(m.utilization || 0), 100)}%`,
                      background: utilizationColor(m.utilization)
                    }"
                  />
                </span>
                <span class="load-val">{{ m.utilization == null ? '—' : `${m.utilization}%` }}</span>
                <span v-if="m.redDays" class="load-red">红 {{ m.redDays }} 天</span>
              </li>
            </ul>
            <NEmpty v-else class="panel-empty" description="未来 7 日无排期负载" />
          </section>
        </div>
      </div>

      <div class="dash-grid">
        <section class="pv-panel">
          <header class="panel-head">
            <h3 class="panel-title">里程碑</h3>
            <span class="panel-extra">计划日期已过且未达成标红</span>
          </header>
          <table v-if="data.milestones?.length" class="pv-table">
            <thead>
              <tr>
                <th>名称</th>
                <th>计划日期</th>
                <th>实际日期</th>
                <th>负责人</th>
                <th>验收</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in data.milestones" :key="m.id">
                <td>{{ m.name }}</td>
                <td :class="{ overdue: milestoneOverdue(m.plannedDate, m.actualDate) }">{{ m.plannedDate || '—' }}</td>
                <td>{{ m.actualDate || '—' }}</td>
                <td>{{ m.ownerName || '—' }}</td>
                <td>{{ ACCEPTANCE_LABEL[m.acceptanceStatus || ''] || '—' }}</td>
              </tr>
            </tbody>
          </table>
          <NEmpty v-else class="panel-empty" description="暂无里程碑，可在项目详情添加" />
        </section>
        <section class="pv-panel">
          <header class="panel-head">
            <h3 class="panel-title">任务状态分布</h3>
          </header>
          <ul class="cat-list">
            <li v-for="c in categoryCounts" :key="c.key">
              <span class="cat-dot" :style="{ background: CATEGORY_DOT[c.key] }" />
              <span class="cat-name">{{ c.label }}</span>
              <span class="cat-count">{{ c.count }}</span>
              <span class="cat-pct">{{ c.pct }}%</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
    <NEmpty v-else-if="!loading" description="暂无数据" />
    <HealthDetailModal v-model:show="showHealth" :project-id="projectId" />
  </NSpin>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: var(--app-radius);
  padding: 16px;
}
.panel-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 12px;
}
.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.panel-extra {
  font-size: 12px;
  color: var(--text-3);
}
.panel-empty {
  padding: 24px 0;
}
.kpi-panel {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0;
  padding: 12px 0;
}
.kpi-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 16px;
  border-left: 1px solid var(--line-color);
}
.kpi-item:first-child {
  border-left: none;
}
.kpi-label {
  font-size: 12px;
  color: var(--text-2);
}
.kpi-value {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-1);
}
.kpi-sub {
  font-size: 11px;
  color: var(--text-3);
}
.dash-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
}
.dash-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.health-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.health-hint {
  font-size: 11px;
  color: var(--text-3);
}
.health-reason {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-2);
}
.dim-list {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}
.dim-list li {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  font-size: 12px;
}
.dim-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: 0 0 auto;
}
.dim-green {
  background: rgb(var(--success-color));
}
.dim-yellow {
  background: rgb(var(--warning-color));
}
.dim-red {
  background: rgb(var(--error-color));
}
.dim-name {
  flex: 0 0 32px;
  color: var(--text-1);
}
.dim-reason {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.load-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.load-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font-size: 12px;
}
.load-name {
  flex: 0 0 64px;
  overflow: hidden;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.load-track {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: var(--fill-3);
  overflow: hidden;
}
.load-fill {
  display: block;
  height: 100%;
}
.load-val {
  flex: 0 0 44px;
  text-align: right;
  color: var(--text-2);
}
.load-red {
  flex: 0 0 auto;
  font-size: 11px;
  color: rgb(var(--error-color));
}
.pv-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.pv-table th {
  padding: 8px 10px;
  text-align: left;
  font-weight: 600;
  color: var(--text-2);
  background: var(--fill-3);
  border-bottom: 1px solid var(--line-color);
}
.pv-table td {
  padding: 10px;
  height: 44px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}
.pv-table tr:last-child td {
  border-bottom: none;
}
.overdue {
  color: rgb(var(--error-color));
}
.cat-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.cat-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  font-size: 12px;
}
.cat-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.cat-name {
  flex: 1;
  color: var(--text-1);
}
.cat-count {
  color: var(--text-1);
  font-weight: 600;
}
.cat-pct {
  flex: 0 0 40px;
  text-align: right;
  color: var(--text-3);
}
@media (max-width: 980px) {
  .dash-grid {
    grid-template-columns: 1fr;
  }
}
</style>
