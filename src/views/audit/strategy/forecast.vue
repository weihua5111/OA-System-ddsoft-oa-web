<script setup lang="ts">
// 20261226：FE-AUDIT-106 滚动预测引擎页（FE-W35-01 战略滚动预测；BE-W35-02 预测服务后端契约预留，当前为前端演示数据）。
// 覆盖多模型、多期（月/季）、多情景（基准/乐观/谨慎）滚动预测点位、预测—实际对比柱状视图、
// 偏差分析（偏差率、成因、纠偏行动）与模型准确率；数据来自 demo/ext/fe-audit-101-114.ts，不接后端。
import { computed, defineOptions, h, ref } from 'vue';
import { NDataTable, NEmpty, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  FORECAST_MODEL_STATUS_MAP,
  FORECAST_SCENARIO_MAP,
  type ForecastDeviation,
  type ForecastModel,
  type ForecastPoint,
  type ForecastScenario,
  forecastDeviations,
  forecastModels,
  forecastPoints
} from '../demo/ext/fe-audit-101-114';

defineOptions({ name: 'AuditStrategyForecast' });

const models = ref<ForecastModel[]>(forecastModels.map(m => ({ ...m })));
const points = ref<ForecastPoint[]>(forecastPoints.map(p => ({ ...p })));
const deviations = ref<ForecastDeviation[]>(forecastDeviations.map(d => ({ ...d })));

const selectedModelId = ref<string>('fc-m01');
const scenario = ref<ForecastScenario>('BASE');

const scenarioOptions = (Object.entries(FORECAST_SCENARIO_MAP) as [ForecastScenario, string][]).map(
  ([value, label]) => ({ label, value })
);
const modelOptions = models.value.map(m => ({ label: `${m.code} ${m.name}`, value: m.id }));

const selectedModel = computed<ForecastModel>(
  () => models.value.find(m => m.id === selectedModelId.value) || models.value[0]
);

const modelPoints = computed(() =>
  points.value.filter(p => p.modelId === selectedModelId.value && p.scenario === scenario.value)
);

const modelDeviations = computed(() => deviations.value.filter(d => d.modelId === selectedModelId.value));

const stats = computed(() => ({
  models: models.value.length,
  active: models.value.filter(m => m.status === 'ACTIVE').length,
  avgAccuracy:
    Math.round(
      (models.value.filter(m => m.accuracyPct > 0).reduce((s, m) => s + m.accuracyPct, 0) /
        Math.max(1, models.value.filter(m => m.accuracyPct > 0).length)) *
        10
    ) / 10,
  deviations: deviations.value.length,
  pointCount: points.value.length,
  reviewing: models.value.filter(m => m.status !== 'ACTIVE').length
}));

const chartMax = computed(() => {
  const vals = modelPoints.value.flatMap(p => [p.predicted, p.actual ?? 0, p.upper]);
  return Math.max(1, ...vals);
});
function barHeight(v: number): string {
  return `${Math.max(2, Math.round((v / chartMax.value) * 100))}%`;
}

function modelStatusType(s: ForecastModel['status']): 'success' | 'warning' | 'default' {
  if (s === 'ACTIVE') return 'success';
  if (s === 'REVIEW') return 'warning';
  return 'default';
}
function scenarioTagType(s: ForecastScenario): 'info' | 'success' | 'warning' {
  if (s === 'BASE') return 'info';
  if (s === 'OPTIMISTIC') return 'success';
  return 'warning';
}
function varianceText(p: ForecastPoint): string {
  if (p.actual === null) return '待实际';
  const v = ((p.actual - p.predicted) / p.predicted) * 100;
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;
}
function varianceClass(p: ForecastPoint): string {
  if (p.actual === null) return 'var--muted';
  const v = ((p.actual - p.predicted) / p.predicted) * 100;
  if (Math.abs(v) <= 2) return 'var--ok';
  return v > 0 ? 'var--up' : 'var--down';
}
function deviationTagType(v: number): 'success' | 'warning' | 'error' {
  if (Math.abs(v) <= 2) return 'success';
  if (Math.abs(v) <= 4) return 'warning';
  return 'error';
}
function modelCode(id: string): string {
  return models.value.find(m => m.id === id)?.code || id;
}

function selectModel(id: string): void {
  selectedModelId.value = id;
}

const pointColumns = [
  { title: '期间', key: 'period', width: 96, render: (r: ForecastPoint) => h('span', { class: 'mono' }, r.period) },
  {
    title: '滚动批次',
    key: 'batch',
    width: 150,
    render: (r: ForecastPoint) => h('span', { class: 'sub-text' }, r.batch)
  },
  {
    title: '情景',
    key: 'scenario',
    width: 92,
    render: (r: ForecastPoint) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: scenarioTagType(r.scenario) },
        () => FORECAST_SCENARIO_MAP[r.scenario]
      )
  },
  {
    title: '预测值',
    key: 'predicted',
    width: 100,
    render: (r: ForecastPoint) => h('span', { class: 'num strong' }, r.predicted.toLocaleString('zh-CN'))
  },
  {
    title: '实际值',
    key: 'actual',
    width: 100,
    render: (r: ForecastPoint) =>
      r.actual === null
        ? h(NTag, { size: 'tiny', bordered: false, type: 'default' }, () => '未到期')
        : h('span', { class: 'num strong' }, r.actual.toLocaleString('zh-CN'))
  },
  {
    title: '预测区间（下 ~ 上）',
    key: 'range',
    width: 160,
    render: (r: ForecastPoint) =>
      h('span', { class: 'num sub-text' }, `${r.lower.toLocaleString('zh-CN')} ~ ${r.upper.toLocaleString('zh-CN')}`)
  },
  {
    title: '预测偏差',
    key: 'variance',
    width: 100,
    render: (r: ForecastPoint) => h('span', { class: ['num', varianceClass(r)] }, varianceText(r))
  }
];

const deviationColumns = [
  {
    title: '模型编号',
    key: 'modelId',
    width: 120,
    render: (r: ForecastDeviation) => h('span', { class: 'mono' }, modelCode(r.modelId))
  },
  { title: '期间', key: 'period', width: 96, render: (r: ForecastDeviation) => h('span', { class: 'mono' }, r.period) },
  {
    title: '预测',
    key: 'predicted',
    width: 90,
    render: (r: ForecastDeviation) => h('span', { class: 'num' }, r.predicted)
  },
  { title: '实际', key: 'actual', width: 90, render: (r: ForecastDeviation) => h('span', { class: 'num' }, r.actual) },
  {
    title: '偏差率',
    key: 'variancePct',
    width: 96,
    render: (r: ForecastDeviation) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: deviationTagType(r.variancePct) },
        () => `${r.variancePct >= 0 ? '+' : ''}${r.variancePct.toFixed(1)}%`
      )
  },
  {
    title: '偏差成因',
    key: 'reason',
    minWidth: 240,
    render: (r: ForecastDeviation) => h('span', { class: 'cell-text' }, r.reason)
  },
  {
    title: '纠偏行动',
    key: 'action',
    minWidth: 240,
    render: (r: ForecastDeviation) => h('span', { class: 'cell-text' }, r.action)
  },
  { title: '责任人', key: 'owner', width: 90 }
];
</script>

<template>
  <AuditPage
    title="滚动预测引擎"
    desc="FE-W35-01 战略滚动预测 · BE-W35-02 预测服务契约预留：多模型、多期、多情景滚动预测，预测—实际偏差分析与模型准确率管理，支撑经营预警与审计选样"
  >
    <template #actions>
      <AuditFilterBar>
        <NSelect v-model:value="selectedModelId" size="small" :options="modelOptions" class="w-320" />
        <NSelect v-model:value="scenario" size="small" :options="scenarioOptions" class="w-120" />
      </AuditFilterBar>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.models }}</span>
        <span class="stat-label">预测模型（个）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-ok">{{ stats.active }}</span>
        <span class="stat-label">运行中模型</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avgAccuracy }}%</span>
        <span class="stat-label">平均回测准确率</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pointCount }}</span>
        <span class="stat-label">预测点位（条）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-warn">{{ stats.deviations }}</span>
        <span class="stat-label">偏差分析记录（条）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.reviewing }}</span>
        <span class="stat-label">复核 / 草稿模型</span>
      </div>
    </div>

    <!-- 模型选择卡片 -->
    <div class="model-grid">
      <button
        v-for="m in models"
        :key="m.id"
        type="button"
        class="model-card"
        :class="{ active: m.id === selectedModelId }"
        @click="selectModel(m.id)"
      >
        <div class="mc-head">
          <span class="mono">{{ m.code }}</span>
          <NTag size="tiny" :bordered="false" :type="modelStatusType(m.status)">
            {{ FORECAST_MODEL_STATUS_MAP[m.status] }}
          </NTag>
        </div>
        <div class="mc-name">{{ m.name }}</div>
        <div class="mc-meta">{{ m.org }} · {{ m.horizon }} · {{ m.frequency }}</div>
        <div class="mc-foot">
          <span>
            准确率
            <b :class="m.accuracyPct >= 90 ? 'var--ok' : m.accuracyPct > 0 ? 'var--warn' : 'var--muted'">
              {{ m.accuracyPct ? `${m.accuracyPct}%` : '待回测' }}
            </b>
          </span>
          <span class="mc-owner">{{ m.owner }} · {{ m.updatedAt.slice(5, 10) }}</span>
        </div>
      </button>
    </div>

    <div class="card">
      <div class="panel-head">
        <span class="panel-title">
          {{ selectedModel.name }}（{{ selectedModel.unit }}）· {{ FORECAST_SCENARIO_MAP[scenario] }} · 滚动批次
        </span>
        <span class="panel-extra">
          <span class="legend">
            <i class="lg-pred" />
            预测值
          </span>
          <span class="legend">
            <i class="lg-act" />
            实际值
          </span>
          <span class="hint">区间为 80% 置信区间（演示口径）</span>
        </span>
      </div>

      <NEmpty v-if="!modelPoints.length" description="该模型在当前情景下暂无预测点位（草稿模型待发布）" size="small" />
      <template v-else>
        <div class="chart">
          <div v-for="p in modelPoints" :key="p.id" class="bar-col">
            <div class="bar-group">
              <div
                class="bar bar-pred"
                :style="{ height: barHeight(p.predicted) }"
                :title="`${p.period} 预测 ${p.predicted}`"
              />
              <div
                v-if="p.actual !== null"
                class="bar bar-act"
                :style="{ height: barHeight(p.actual) }"
                :title="`${p.period} 实际 ${p.actual}`"
              />
            </div>
            <span class="bar-label">{{ p.period.length > 7 ? p.period.slice(5) : p.period }}</span>
          </div>
        </div>

        <NDataTable
          class="dt"
          :columns="pointColumns"
          :data="modelPoints"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="980"
          :row-key="(r: ForecastPoint) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无预测点位" size="small" />
          </template>
        </NDataTable>
      </template>
    </div>

    <div class="card">
      <div class="panel-head">
        <span class="panel-title">偏差分析与纠偏行动（{{ selectedModel.code }}，{{ modelDeviations.length }} 条）</span>
        <span class="panel-extra">
          <span class="hint">偏差率 =（实际 − 预测）/ 预测；|偏差| ≤2% 视为模型稳定</span>
        </span>
      </div>
      <NDataTable
        class="dt"
        :columns="deviationColumns"
        :data="modelDeviations"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1360"
        :row-key="(r: ForecastDeviation) => r.id"
      >
        <template #empty>
          <NEmpty description="该模型暂无已到期期间的偏差记录" size="small" />
        </template>
      </NDataTable>
    </div>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-ok {
  color: var(--pv-success);
}
.stat-warn {
  color: var(--pv-warning);
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.w-120 {
  width: 120px;
}
.w-320 {
  width: 320px;
}
.model-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}
.model-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: border-color 0.15s ease;
}
.model-card:hover {
  border-color: var(--pv-primary);
}
.model-card.active {
  border-color: var(--pv-primary);
  box-shadow: inset 0 0 0 1px var(--pv-primary);
}
.mc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.mc-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
}
.mc-meta {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.mc-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
}
.mc-owner {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.hint {
  font-size: 11px;
  color: var(--pv-muted);
}
.legend {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.legend i {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;
}
.lg-pred {
  background: var(--pv-primary);
}
.lg-act {
  background: var(--pv-success);
}
.chart {
  display: flex;
  align-items: stretch;
  gap: 8px;
  padding: 12px 8px 4px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  overflow-x: auto;
}
.bar-col {
  flex: 1 1 0;
  min-width: 56px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.bar-group {
  height: 180px;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 4px;
}
.bar {
  width: 14px;
  min-height: 2px;
  border-radius: 3px 3px 0 0;
}
.bar-pred {
  background: var(--pv-primary);
  opacity: 0.85;
}
.bar-act {
  background: var(--pv-success);
}
.bar-label {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.strong {
  color: var(--pv-text);
  font-weight: 600;
}
.dt :deep(.cell-text) {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.55;
}
.var--ok {
  color: var(--pv-success);
}
.var--up {
  color: var(--pv-error);
}
.var--down {
  color: var(--pv-warning);
}
.var--warn {
  color: var(--pv-warning);
}
.var--muted {
  color: var(--pv-muted);
}
</style>
