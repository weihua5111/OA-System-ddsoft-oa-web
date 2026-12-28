<script setup lang="ts">
// 20261225-chenweihua：FE-W06-10 自助分析。左侧数据集选择，维度/度量勾选，透视表内存汇总，
// 柱状/条形/折线/饼/环形纯 SVG 图表切换，下钻筛选，保存图表/仪表盘进入已保存列表，分享模拟 toast。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, useC08Delete } from '../demo/ext/depth-C08';
import type { AnalysisDataset, AnalysisRecord, SavedChart } from '../demo/ext/analytics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsAnalysis' });

const loading = ref(false);
const err = ref('');
const datasets = ref<AnalysisDataset[]>([]);
const saved = ref<SavedChart[]>([]);

const selectedDatasetId = ref('');
const selectedDims = ref<string[]>([]);
const selectedMeasures = ref<string[]>([]);
const chartType = ref<'bar' | 'hbar' | 'line' | 'pie' | 'ring'>('bar');
const drill = reactive({ unit: '', year: '' });

const dataset = computed(() => datasets.value.find(d => d.id === selectedDatasetId.value) || null);

const chartTypeOptions = [
  { label: '柱状图', value: 'bar' },
  { label: '条形图', value: 'hbar' },
  { label: '折线图', value: 'line' },
  { label: '饼图', value: 'pie' },
  { label: '环形图', value: 'ring' }
];

interface PivotRow {
  label: string;
  value: number;
}

const activeDim = computed(() => selectedDims.value[0] || dataset.value?.dimensions[0] || '分组');
const activeMeasure = computed(() => selectedMeasures.value[0] || dataset.value?.measures[0] || '数值');

/** 下钻筛选实时作用于数据集内存明细（单位 / 年度） */
const filteredRecords = computed<AnalysisRecord[]>(() => {
  const ds = dataset.value;
  if (!ds?.records?.length) return [];
  const unit = drill.unit.trim();
  const year = drill.year.trim();
  return ds.records.filter(r => {
    if (unit && !String(r.unit ?? '').includes(unit)) return false;
    if (year && !String(r.year ?? '').includes(year)) return false;
    return true;
  });
});

/** 透视结果由演示明细按所选维度分组、度量求和派生，禁止写死 */
const groups = computed<PivotRow[]>(() => {
  if (!dataset.value) return [];
  const dim = activeDim.value;
  const measure = activeMeasure.value;
  const map = new Map<string, number>();
  for (const r of filteredRecords.value) {
    const key = String(r[dim] ?? '未分类');
    const raw = Number(r[measure]);
    const v = Number.isFinite(raw) ? raw : 0;
    map.set(key, (map.get(key) || 0) + v);
  }
  return [...map.entries()]
    .map(([label, value]) => ({ label, value: Math.round(value * 100) / 100 }))
    .sort((a, b) => b.value - a.value);
});

const maxValue = computed(() => Math.max(...groups.value.map(g => g.value), 1));

// 图表几何随分组数量自适应，避免横向溢出
const barWidth = computed(() => Math.max(560, groups.value.length * 88 + 40));
const hbarHeight = computed(() => Math.max(200, groups.value.length * 30 + 20));
const lineWidth = computed(() => Math.max(560, groups.value.length * 80 + 60));
const lineStep = computed(() => (groups.value.length > 1 ? (lineWidth.value - 60) / (groups.value.length - 1) : 0));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [ds, savedList] = await Promise.all([
      analyticsCoreApi.analysis.datasets(),
      analyticsCoreApi.analysis.saved()
    ]);
    datasets.value = ds;
    saved.value = c08FilterDeleted('analytics.savedChart', savedList || []);
    if (!selectedDatasetId.value && ds.length) selectedDatasetId.value = ds[0].id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const { removingId, removeOne } = useC08Delete('analytics.savedChart', load, { entityLabel: '已保存图表' });

/** 应用已保存图表口径：还原数据集、维度、度量与图表类型 */
function applySavedChart(chart: SavedChart): void {
  const ds = datasets.value.find(d => d.name === chart.dataset);
  if (!ds) {
    toastError(`未找到数据集「${chart.dataset}」，可能已被移除`);
    return;
  }
  selectedDatasetId.value = ds.id;
  selectedDims.value = chart.dim ? [chart.dim] : [];
  selectedMeasures.value = chart.measure ? [chart.measure] : [];
  chartType.value = (chart.chartType as typeof chartType.value) || 'bar';
  toastOk(`已应用图表「${chart.name}」的分析口径`);
}

function selectDataset(id: string): void {
  selectedDatasetId.value = id;
  selectedDims.value = [];
  selectedMeasures.value = [];
}

function toggleDim(dim: string): void {
  selectedDims.value = selectedDims.value.includes(dim) ? selectedDims.value.filter(d => d !== dim) : [dim];
}

function toggleMeasure(measure: string): void {
  selectedMeasures.value = selectedMeasures.value.includes(measure)
    ? selectedMeasures.value.filter(m => m !== measure)
    : [measure];
}

const saveModal = reactive({ show: false, name: '', mode: 'chart' as 'chart' | 'dashboard', saving: false });

function openSave(mode: 'chart' | 'dashboard'): void {
  if (!dataset.value) {
    toastError('请先选择数据集');
    return;
  }
  saveModal.mode = mode;
  saveModal.name = mode === 'dashboard' ? `仪表盘 · ${dataset.value.name}` : '';
  saveModal.show = true;
}

async function submitSave(): Promise<void> {
  const name = saveModal.name.trim();
  if (!name) {
    toastError('请填写名称');
    return;
  }
  if (!dataset.value) {
    toastError('请先选择数据集');
    return;
  }
  saveModal.saving = true;
  try {
    await analyticsCoreApi.analysis.saveChart({
      name,
      dataset: dataset.value.name,
      chartType: chartType.value,
      dim: activeDim.value,
      measure: activeMeasure.value
    });
    toastOk(saveModal.mode === 'dashboard' ? '仪表盘已保存到已保存列表' : '图表已保存到已保存列表');
    saveModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    saveModal.saving = false;
  }
}

/** 真实复制当前分析口径与地址到剪贴板（含旧浏览器降级方案） */
async function share(): Promise<void> {
  const ds = dataset.value;
  const payload = [
    `DDSOFT-OA 审计自助分析｜${ds?.name || '未选择数据集'}`,
    `维度：${activeDim.value}｜度量：${activeMeasure.value}｜图表：${chartType.value}｜透视分组：${groups.value.length} 组`,
    `下钻：单位=${drill.unit.trim() || '全部'}，年度=${drill.year.trim() || '全部'}`,
    window.location.href
  ].join('\n');
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload);
    } else {
      const ta = document.createElement('textarea');
      ta.value = payload;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    toastOk('分析口径与链接已复制到剪贴板');
  } catch (e) {
    toastError(e, '复制失败，请手动复制浏览器地址栏链接');
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 透视结果真实导出 CSV（带 BOM，Excel 可直接打开） */
function exportPivot(): void {
  if (!dataset.value) {
    toastError('请先选择数据集');
    return;
  }
  if (!groups.value.length) {
    toastError('当前筛选条件下透视结果为空，无可导出数据');
    return;
  }
  const header = [activeDim.value, activeMeasure.value];
  const lines = [header, ...groups.value.map(g => [g.label, g.value])].map(row => row.map(csvCell).join(','));
  // 开头 BOM 保证 Excel 正确识别 UTF-8 中文
  const csv = `${String.fromCharCode(0xfeff)}${lines.join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `自助分析透视-${dataset.value.name}-${dayjs().format('YYYYMMDD-HHmm')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${groups.value.length} 个分组的透视结果`);
}

// 饼图 / 环形图扇区路径
function pieSlices(): Array<{ path: string; color: string; label: string; value: number }> {
  const total = groups.value.reduce((s, g) => s + g.value, 0) || 1;
  const colors = ['#5b7bb5', '#2b8fa8', '#2f9e6e', '#d99a1c', '#d9622b', '#6a5acd'];
  let angle = -90;
  return groups.value.map((g, i) => {
    const slice = (g.value / total) * 360;
    const start = angle;
    const end = angle + slice;
    angle = end;
    const rad = (deg: number): number => (deg * Math.PI) / 180;
    const r = 70;
    const cx = 90;
    const cy = 90;
    const x1 = cx + r * Math.cos(rad(start));
    const y1 = cy + r * Math.sin(rad(start));
    const x2 = cx + r * Math.cos(rad(end));
    const y2 = cy + r * Math.sin(rad(end));
    const large = slice > 180 ? 1 : 0;
    const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
    return { path, color: colors[i % colors.length], label: g.label, value: g.value };
  });
}

function linePoints(): string {
  const chartH = 180;
  const padX = 30;
  const step = lineStep.value;
  return groups.value
    .map((g, i) => `${Math.round(padX + i * step)},${chartH - (g.value / maxValue.value) * (chartH - 20)}`)
    .join(' ');
}

const pivotColumns = computed(() => [
  {
    title: activeDim.value,
    key: 'label',
    minWidth: 160
  },
  {
    title: activeMeasure.value,
    key: 'value',
    width: 140,
    render: (r: PivotRow) => h('span', { class: 'num' }, r.value.toLocaleString('zh-CN', { maximumFractionDigits: 2 }))
  }
]);

const savedColumns = [
  { title: '名称', key: 'name', minWidth: 140 },
  { title: '数据集', key: 'dataset', minWidth: 140 },
  {
    title: '图表类型',
    key: 'chartType',
    width: 100,
    render: (r: SavedChart) => chartTypeOptions.find(o => o.value === r.chartType)?.label || r.chartType
  },
  { title: '保存时间', key: 'savedAt', width: 150, render: (r: SavedChart) => h('span', { class: 'num' }, r.savedAt) },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    fixed: 'right' as const,
    render: (r: SavedChart) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => applySavedChart(r) }, () => '应用'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r.id, r.name) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除已保存图表「${r.name}」？演示内存态，刷新复位。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="自助分析" desc="选择数据集，勾选维度与度量，透视汇总并切换图表类型，支持下钻筛选与保存到已保存列表">
    <PageAiAdvice page-key="analytics/analysis" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="drill.unit"
          size="small"
          placeholder="下钻：单位（如 华南）"
          clearable
          class="f-filter"
        />
        <NInput
          v-model:value="drill.year"
          size="small"
          placeholder="下钻：年度（如 2026）"
          clearable
          class="f-filter"
        />
        <NSelect v-model:value="chartType" size="small" :options="chartTypeOptions" class="f-select" />
        <NButton size="small" :disabled="!drill.unit && !drill.year" @click="((drill.unit = ''), (drill.year = ''))">
          清除下钻
        </NButton>
        <span class="filter-hint">下钻条件实时作用于透视表与图表</span>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="openSave('dashboard')">保存仪表盘</NButton>
      <NButton size="small" type="primary" @click="openSave('chart')">新建图表</NButton>
      <NButton size="small" @click="share">分享</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="layout">
        <PanelCard title="数据集" extra="凭证 / 合同 / 采购 / 报销 / 供应商">
          <div class="ds-list">
            <NEmpty v-if="!datasets.length" description="暂无数据集" size="small" />
            <div
              v-for="ds in datasets"
              :key="ds.id"
              class="ds-item"
              :class="{ active: ds.id === selectedDatasetId }"
              @click="selectDataset(ds.id)"
            >
              <div class="ds-name">{{ ds.name }}</div>
              <div class="ds-meta">约 {{ ds.rows }} 行</div>
            </div>
          </div>
        </PanelCard>

        <div class="main-col">
          <PanelCard title="维度与度量" :extra="dataset ? `当前数据集：${dataset.name}` : ''">
            <div class="chip-block">
              <label>维度（点击勾选）</label>
              <div class="chips">
                <NTag
                  v-for="dim in dataset?.dimensions || []"
                  :key="dim"
                  size="small"
                  :bordered="false"
                  :type="selectedDims.includes(dim) ? 'primary' : 'info'"
                  class="chip"
                  @click="toggleDim(dim)"
                >
                  {{ dim }}
                </NTag>
                <NEmpty v-if="!(dataset?.dimensions || []).length" description="暂无维度" size="small" />
              </div>
            </div>
            <div class="chip-block">
              <label>度量（点击勾选）</label>
              <div class="chips">
                <NTag
                  v-for="m in dataset?.measures || []"
                  :key="m"
                  size="small"
                  :bordered="false"
                  :type="selectedMeasures.includes(m) ? 'primary' : 'info'"
                  class="chip"
                  @click="toggleMeasure(m)"
                >
                  {{ m }}
                </NTag>
                <NEmpty v-if="!(dataset?.measures || []).length" description="暂无度量" size="small" />
              </div>
            </div>
          </PanelCard>

          <PanelCard title="透视结果">
            <template #extra>
              <span class="extra-text">按「{{ activeDim }}」分组 · 「{{ activeMeasure }}」求和</span>
              <NButton size="tiny" type="primary" ghost :disabled="!groups.length" @click="exportPivot">
                导出 CSV
              </NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="pivotColumns"
              :data="groups"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: PivotRow) => r.label"
            >
              <template #empty>
                <NEmpty :description="dataset ? '当前下钻条件下暂无透视数据' : '请先选择数据集'" size="small" />
              </template>
            </NDataTable>
          </PanelCard>

          <PanelCard title="图表" :extra="chartTypeOptions.find(o => o.value === chartType)?.label">
            <svg v-if="chartType === 'bar'" :viewBox="`0 0 ${barWidth} 200`" class="chart-svg">
              <g v-for="(g, i) in groups" :key="g.label">
                <rect
                  :x="30 + i * 88"
                  :y="180 - (g.value / maxValue) * 150"
                  width="48"
                  :height="Math.max(2, (g.value / maxValue) * 150)"
                  class="chart-bar"
                  rx="4"
                >
                  <title>{{ g.label }}：{{ g.value }}</title>
                </rect>
                <text :x="54 + i * 88" y="196" class="chart-label" text-anchor="middle">{{ i + 1 }}</text>
              </g>
            </svg>
            <svg v-else-if="chartType === 'hbar'" :viewBox="`0 0 560 ${hbarHeight}`" class="chart-svg">
              <g v-for="(g, i) in groups" :key="g.label">
                <rect
                  :x="90"
                  :y="12 + i * 30"
                  :width="Math.max(2, (g.value / maxValue) * 420)"
                  height="18"
                  class="chart-bar"
                  rx="4"
                >
                  <title>{{ g.label }}：{{ g.value }}</title>
                </rect>
                <text :x="84" :y="25 + i * 30" class="chart-label" text-anchor="end">{{ i + 1 }}</text>
              </g>
            </svg>
            <svg v-else-if="chartType === 'line'" :viewBox="`0 0 ${lineWidth} 200`" class="chart-svg">
              <polyline :points="linePoints()" class="chart-line" />
              <circle
                v-for="(g, i) in groups"
                :key="g.label"
                :cx="30 + i * lineStep"
                :cy="180 - (g.value / maxValue) * 150"
                r="4"
                class="chart-dot"
              >
                <title>{{ g.label }}：{{ g.value }}</title>
              </circle>
            </svg>
            <svg v-else viewBox="0 0 180 180" class="chart-svg pie">
              <path v-for="slice in pieSlices()" :key="slice.label" :d="slice.path" :fill="slice.color">
                <title>{{ slice.label }}：{{ slice.value }}</title>
              </path>
              <circle v-if="chartType === 'ring'" cx="90" cy="90" r="38" class="pie-hole" />
            </svg>
            <div class="legend">
              <span v-for="(g, i) in groups" :key="g.label" class="legend-item" :title="`${g.label}：${g.value}`">
                <i
                  class="legend-dot"
                  :style="{ background: ['#5b7bb5', '#2b8fa8', '#2f9e6e', '#d99a1c', '#d9622b', '#6a5acd'][i % 6] }"
                />
                <span class="legend-label">{{ g.label }}</span>
                <b class="legend-value">{{ g.value }}</b>
              </span>
              <NEmpty v-if="!groups.length" description="暂无图表数据，请调整维度、度量或下钻条件" size="small" />
            </div>
          </PanelCard>

          <PanelCard title="已保存" extra="图表与仪表盘">
            <NDataTable
              class="dt"
              :columns="savedColumns"
              :data="saved"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: SavedChart) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无已保存图表，可新建图表并保存当前分析口径" size="small">
                  <NButton size="small" type="primary" @click="openSave('chart')">新建图表</NButton>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>
        </div>
      </div>
    </NSpin>

    <!-- 保存弹窗 -->
    <NModal v-model:show="saveModal.show" preset="card" title="保存" class="save-modal">
      <div class="f-row">
        <label>
          名称
          <i>*</i>
        </label>
        <NInput v-model:value="saveModal.name" size="small" />
      </div>
      <div class="m-foot">
        <NButton size="small" @click="saveModal.show = false">取消</NButton>
        <NButton size="small" type="primary" :loading="saveModal.saving" @click="submitSave">保存</NButton>
      </div>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.main-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.main-col > .pc {
  flex: 1 1 0;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.ds-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ds-item {
  padding: 12px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  cursor: pointer;
  min-width: 0;
}
.ds-item:hover {
  border-color: var(--pv-primary);
}
.ds-item.active {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.ds-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.ds-meta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.chip-block {
  margin-bottom: 12px;
}
.chip-block label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip {
  cursor: pointer;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.f-filter {
  width: 160px;
}
.f-select {
  width: 130px;
}
.filter-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.save-modal {
  width: 460px;
  max-width: calc(100vw - 32px);
}
.extra-text {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 320px;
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
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.chart-svg {
  width: 100%;
  height: 220px;
  display: block;
}
.chart-svg.pie {
  max-width: 180px;
  height: 180px;
  margin: 0 auto;
}
.chart-bar {
  fill: var(--pv-primary);
}
.chart-line {
  fill: none;
  stroke: var(--pv-primary);
  stroke-width: 2;
}
.chart-dot {
  fill: var(--pv-primary);
}
.chart-label {
  font-size: 11px;
  fill: var(--pv-muted);
}
.pie-hole {
  fill: var(--pv-surface);
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 260px;
}
.legend-label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.legend-value {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: var(--pv-radius-sm);
}
.f-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
