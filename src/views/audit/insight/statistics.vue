<script setup lang="ts">
// 20261225-chenweihua：FE-W09-03 审计多维统计。
// 维度多选（单位 / 问题类型 / 严重程度 / 年度）+ 指标选择（问题数 / 金额 / 整改率）+ 同比环比分组汇总表与 CSS 条形。
// 数据出口：insightCoreApi.statistics。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import { insightCoreApi } from '../api/insight-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { StatRow } from '../demo/ext/insight-core';
import { downloadCsv, fileStamp } from './insight-common';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditInsightStatistics' });

type Metric = 'PROBLEM' | 'AMOUNT' | 'RATE';

const loading = ref(false);
const err = ref('');
const rows = ref<StatRow[]>([]);
const selectedDims = ref<string[]>(['UNIT', 'TYPE']);
const metric = ref<Metric>('PROBLEM');

const DIM_OPTIONS = [
  { label: '单位', value: 'UNIT' },
  { label: '问题类型', value: 'TYPE' },
  { label: '严重程度', value: 'SEVERITY' },
  { label: '年度', value: 'YEAR' }
];

const METRIC_OPTIONS = [
  { label: '问题数', value: 'PROBLEM' },
  { label: '涉及金额（万元）', value: 'AMOUNT' },
  { label: '整改率', value: 'RATE' }
];

const dimLabel = (d: string): string => DIM_OPTIONS.find(o => o.value === d)?.label || d;

const filtered = computed(() => {
  const list = rows.value.filter(r => selectedDims.value.includes(r.dimension));
  return [...list].sort((a, b) => metricValue(b) - metricValue(a));
});

function metricValue(r: StatRow): number {
  if (metric.value === 'AMOUNT') return r.amount;
  if (metric.value === 'RATE') return r.rectifyRate;
  return r.problemCount;
}

function metricLabel(): string {
  return METRIC_OPTIONS.find(o => o.value === metric.value)?.label || '';
}

const maxVal = computed(() => Math.max(1, ...filtered.value.map(metricValue)));

function barPct(r: StatRow): number {
  return Math.round((metricValue(r) / maxVal.value) * 100);
}

const summary = computed(() => {
  const total = filtered.value.reduce((s, r) => s + r.problemCount, 0);
  const amount = filtered.value.reduce((s, r) => s + r.amount, 0);
  const rate = filtered.value.length
    ? Math.round((filtered.value.reduce((s, r) => s + r.rectifyRate, 0) / filtered.value.length) * 10) / 10
    : 0;
  return { total, amount: Math.round(amount * 10) / 10, rate };
});

function trendTag(v: number): 'success' | 'error' | 'default' {
  if (v > 0) return 'success';
  if (v < 0) return 'error';
  return 'default';
}

function trendText(v: number): string {
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    // 一次拉取全部维度，维度多选 / 指标切换均在前端 computed 内即时联动，避免筛选条件变更后缺维度数据
    rows.value = await insightCoreApi.statistics.rows();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function resetDims(): void {
  selectedDims.value = ['UNIT', 'TYPE'];
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前维度组合下无统计数据可导出，请调整统计维度');
    return;
  }
  const header = ['维度', '分组', '问题数', '涉及金额(万元)', '整改率(%)', '同比(%)', '环比(%)'];
  const data = filtered.value.map(r => [
    dimLabel(r.dimension),
    r.label,
    r.problemCount,
    r.amount.toFixed(1),
    r.rectifyRate.toFixed(1),
    r.yoy.toFixed(1),
    r.mom.toFixed(1)
  ]);
  downloadCsv(`审计多维统计-${fileStamp()}.csv`, header, data);
  toastOk(`已导出 ${data.length} 条统计分组（CSV，可用 Excel 直接打开）`);
}

const columns = [
  {
    title: '维度',
    key: 'dimension',
    width: 110,
    render: (r: StatRow) => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => dimLabel(r.dimension))
  },
  { title: '分组', key: 'label', minWidth: 160, render: (r: StatRow) => h('span', { class: 'cell-main' }, r.label) },
  {
    title: '问题数',
    key: 'problemCount',
    width: 90,
    render: (r: StatRow) => h('span', { class: 'num' }, String(r.problemCount))
  },
  {
    title: '金额（万元）',
    key: 'amount',
    width: 120,
    render: (r: StatRow) => h('span', { class: 'num' }, r.amount.toFixed(1))
  },
  {
    title: '整改率',
    key: 'rectifyRate',
    width: 100,
    render: (r: StatRow) => h('span', { class: 'num' }, `${r.rectifyRate.toFixed(1)}%`)
  },
  {
    title: '同比',
    key: 'yoy',
    width: 90,
    render: (r: StatRow) => h(NTag, { size: 'tiny', bordered: false, type: trendTag(r.yoy) }, () => trendText(r.yoy))
  },
  {
    title: '环比',
    key: 'mom',
    width: 90,
    render: (r: StatRow) => h(NTag, { size: 'tiny', bordered: false, type: trendTag(r.mom) }, () => trendText(r.mom))
  },
  {
    title: '指标分布',
    key: 'bar',
    width: 220,
    render: (r: StatRow) =>
      h('div', { class: 'hbar-track' }, [h('div', { class: 'hbar-fill', style: { width: `${barPct(r)}%` } })])
  }
];
</script>

<template>
  <AuditPage title="审计多维统计" desc="按单位、问题类型、严重程度与年度交叉汇总问题数、金额与整改率，支持同比环比对比">
    <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、刷新/导出按钮同一行 -->
    <PageAiAdvice page-key="insight/statistics" />
    <template #actions>
      <GapBReadonlyBadge
        reason="审计多维统计为只读分析视图，维度/指标切换均为前端联动汇总，数据取自统计接口；本页仅支持查询、刷新与 CSV 导出，不提供新增、编辑、删除与状态变更。"
      />
      <AuditFilterBar>
        <div class="filter-item">
          <span class="filter-label">统计维度</span>
          <NSelect
            v-model:value="selectedDims"
            multiple
            size="small"
            :options="DIM_OPTIONS"
            placeholder="选择统计维度"
            style="width: 260px"
          />
        </div>
        <div class="filter-item">
          <span class="filter-label">统计指标</span>
          <NSelect v-model:value="metric" size="small" :options="METRIC_OPTIONS" style="width: 180px" />
        </div>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="exportCsv">导出</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <section class="kpi-row">
        <div class="kpi">
          <div class="kpi-label">合计问题数</div>
          <div class="kpi-value">{{ summary.total }}</div>
          <div class="kpi-sub">当前维度汇总</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">涉及金额（万元）</div>
          <div class="kpi-value">{{ summary.amount.toFixed(1) }}</div>
          <div class="kpi-sub">问题涉及金额合计</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">平均整改率</div>
          <div class="kpi-value">{{ summary.rate.toFixed(1) }}%</div>
          <div class="kpi-sub">按当前分组算术平均</div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <span class="panel-title">分组汇总 · 指标：{{ metricLabel() }}</span>
          <span class="panel-hint">条形长度按当前指标归一化</span>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="filtered"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: StatRow) => r.dimension + r.groupKey"
        >
          <template #empty>
            <NEmpty description="暂无匹配的统计分组，请至少选择一个统计维度" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="resetDims">恢复默认维度</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </section>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
/* 20261226-chenweihua：筛选区嵌在页头操作区，横向不换行保证同一行显示 */
.filters {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 16px;
}
.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.filter-label {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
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
.cell-main,
.dt :deep(.cell-main) {
  color: var(--pv-text);
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.hbar-track,
.dt :deep(.hbar-track) {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill,
.dt :deep(.hbar-fill) {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
  transition: width 0.3s ease;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
