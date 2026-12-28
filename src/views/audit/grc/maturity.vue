<script setup lang="ts">
// 20261225-chenweihua：FE-W31-05 GRC 成熟度。
// 六维度等级与得分条 + 历年趋势（纯 SVG 折线）+ 对标差距表 + 详情抽屉 + 发起评估弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcArchMainApi } from '../api/grc-arch-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { MaturityDimension, MaturityLevel } from '../demo/ext/grc-arch-main';

defineOptions({ name: 'AuditGrcMaturity' });

const loading = ref(false);
const err = ref('');
const dimensions = ref<MaturityDimension[]>([]);

const LEVEL_LABEL: Record<number, string> = { 1: '初始级', 2: '规范级', 3: '集成级', 4: '量化级', 5: '智能级' };

const SERIES_COLORS = ['#2f9e6e', '#5b7bb5', '#d99a1c', '#2b8fa8', '#6a5acd', '#8a6d3b'];

const years = computed(() => dimensions.value[0]?.trend.map(t => t.year) || []);

const chartSeries = computed(() =>
  dimensions.value.map((d, i) => ({
    id: d.id,
    name: d.name,
    color: SERIES_COLORS[i % SERIES_COLORS.length],
    points: d.trend.map((t, xi) => ({ x: xi, y: t.score }))
  }))
);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const data = await grcArchMainApi.maturity.dimensions();
    dimensions.value = overlayList('c01-maturity', data || []);
  } catch (e) {
    err.value = errText(e);
    dimensions.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<MaturityDimension | null>(null);

function openDetail(d: MaturityDimension): void {
  const [merged] = overlayList('c01-maturity', [d]);
  detail.value = merged ?? d;
  detailShow.value = true;
}

function persistDetail(): void {
  if (!detail.value) return;
  overlayUpsert('c01-maturity', detail.value, true);
  const idx = dimensions.value.findIndex(d => d.id === detail.value?.id);
  if (idx >= 0) dimensions.value[idx] = detail.value;
}

// ---------------- 评分编辑 / 趋势维护 / 导出 ----------------

const scoreModal = reactive({
  show: false,
  form: { score: 0, benchmark: 0, level: 1 as MaturityLevel, desc: '' }
});

const LEVEL_OPTIONS = [1, 2, 3, 4, 5].map(v => ({ label: LEVEL_LABEL[v], value: v }));

function openScoreEdit(): void {
  const d = detail.value;
  if (!d) return;
  scoreModal.form = { score: d.score, benchmark: d.benchmark, level: d.level, desc: d.desc };
  scoreModal.show = true;
}

function submitScore(): void {
  const d = detail.value;
  if (!d) return;
  const f = scoreModal.form;
  if (
    f.score === null ||
    f.score < 0 ||
    f.score > 100 ||
    f.benchmark === null ||
    f.benchmark < 0 ||
    f.benchmark > 100
  ) {
    toastError('得分与基准需为 0-100 的数值');
    return;
  }
  d.score = Number(f.score);
  d.benchmark = Number(f.benchmark);
  d.level = f.level;
  d.desc = f.desc.trim() || d.desc;
  persistDetail();
  addTrace(
    traceScope('grc-maturity', d.id),
    '编辑成熟度评分',
    `得分 ${d.score} / 基准 ${d.benchmark} / ${LEVEL_LABEL[d.level]}`
  );
  scoreModal.show = false;
  toastOk('评分已保存并留痕（演示内存态，刷新复位）');
}

const trendForm = reactive({ year: String(new Date().getFullYear()), score: 0 });

function addTrend(): void {
  const d = detail.value;
  if (!d) return;
  const year = trendForm.year.trim();
  if (!/^\d{4}$/.test(year)) {
    toastError('请填写 4 位年份');
    return;
  }
  if (trendForm.score === null || trendForm.score < 0 || trendForm.score > 100) {
    toastError('得分需为 0-100');
    return;
  }
  if (d.trend.some(t => t.year === year)) {
    toastError(`${year} 年趋势点已存在，请先删除原记录`);
    return;
  }
  d.trend.push({ year, score: Number(trendForm.score) });
  d.trend.sort((a, b) => a.year.localeCompare(b.year));
  persistDetail();
  addTrace(traceScope('grc-maturity', d.id), '追加历年得分', `${year} 年 ${trendForm.score} 分`);
  trendForm.score = 0;
  toastOk('趋势点已追加');
}

function removeTrend(year: string): void {
  const d = detail.value;
  if (!d) return;
  d.trend = d.trend.filter(t => t.year !== year);
  persistDetail();
  addTrace(traceScope('grc-maturity', d.id), '删除历年得分', year);
  toastOk('趋势点已删除');
}

const exportColumns: C01Column<MaturityDimension>[] = [
  { title: '编号', key: 'code' },
  { title: '维度', key: 'name' },
  { title: '等级', key: 'level', format: d => LEVEL_LABEL[d.level] },
  { title: '本企业得分', key: 'score' },
  { title: '行业基准', key: 'benchmark' },
  { title: '差距', key: 'gap', format: d => (d.benchmark - d.score > 0 ? `-${d.benchmark - d.score}` : '持平') },
  { title: '维度说明', key: 'desc' }
];

function exportMaturity(): void {
  const count = exportCsv(`GRC成熟度对标-${fileStamp()}`, exportColumns, dimensions.value);
  addTrace(traceScope('grc-maturity', '*'), '导出成熟度对标 CSV', `${count} 个维度`);
  toastOk(`已导出 ${count} 个维度（CSV）`);
}

// ---------------- 发起评估 ----------------

const evalModal = reactive({ show: false, saving: false });

function openEvaluate(): void {
  evalModal.show = true;
}

async function submitEvaluate(): Promise<void> {
  evalModal.saving = true;
  try {
    await grcArchMainApi.maturity.evaluate();
    addTrace(traceScope('grc-maturity', '*'), '发起本轮成熟度评估');
    toastOk('本轮成熟度评估已完成，得分已更新');
    evalModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    evalModal.saving = false;
  }
}

const chartLayout = {
  w: 640,
  h: 220,
  left: 36,
  right: 16,
  top: 16,
  bottom: 28
};

function xPos(i: number): number {
  const inner = chartLayout.w - chartLayout.left - chartLayout.right;
  const n = Math.max(1, years.value.length - 1);
  return chartLayout.left + (inner * i) / n;
}

function yPos(score: number): number {
  const inner = chartLayout.h - chartLayout.top - chartLayout.bottom;
  return chartLayout.top + inner * (1 - Math.min(100, Math.max(0, score)) / 100);
}

function polyline(points: Array<{ x: number; y: number }>): string {
  return points.map(p => `${xPos(p.x)},${yPos(p.y)}`).join(' ');
}

const gapColumns = [
  { title: '成熟度维度', key: 'name', minWidth: 160 },
  {
    title: '本企业得分',
    key: 'score',
    width: 120,
    render: (d: MaturityDimension) => h('span', { class: 'num' }, String(d.score))
  },
  {
    title: '行业基准',
    key: 'benchmark',
    width: 120,
    render: (d: MaturityDimension) => h('span', { class: 'num' }, String(d.benchmark))
  },
  {
    title: '差距',
    key: 'gap',
    width: 120,
    render: (d: MaturityDimension) =>
      h('span', { class: 'num' }, d.benchmark - d.score > 0 ? `-${d.benchmark - d.score}` : '持平')
  },
  {
    title: '差距判断',
    key: 'judge',
    minWidth: 180,
    render: (d: MaturityDimension) =>
      d.score >= d.benchmark
        ? h(NTag, { size: 'small', type: 'success', bordered: false }, () => '达到 / 高于基准')
        : h(NTag, { size: 'small', type: 'warning', bordered: false }, () => `低于基准 ${d.benchmark - d.score} 分`)
  }
];
</script>

<template>
  <AuditPage title="GRC 成熟度" desc="战略、组织、流程、数据、技术、文化六维度成熟度等级、历年趋势与行业对标差距">
    <PageAiAdvice page-key="grc/maturity" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportMaturity">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openEvaluate">发起评估</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="dim-grid">
        <PanelCard v-for="(d, i) in dimensions" :key="d.id" :title="d.name" :extra="LEVEL_LABEL[d.level]">
          <template #default>
            <div class="score-row">
              <div class="score-bar">
                <span
                  class="score-fill"
                  :style="{ width: d.score + '%', background: SERIES_COLORS[i % SERIES_COLORS.length] }"
                ></span>
              </div>
              <span class="score-num">{{ d.score }}</span>
            </div>
            <p class="dim-desc">{{ d.desc }}</p>
            <NButton text type="primary" size="tiny" @click="openDetail(d)">查看详情</NButton>
          </template>
        </PanelCard>
      </div>
      <NEmpty v-if="!dimensions.length" description="暂无成熟度维度" size="small" />

      <PanelCard
        title="历年成熟度趋势"
        :extra="years.length ? `${years[0]}—${years[years.length - 1]} 各维度得分` : '暂无历年数据'"
      >
        <svg class="trend-svg" :viewBox="`0 0 ${chartLayout.w} ${chartLayout.h}`" role="img">
          <g v-for="g in [25, 50, 75, 100]" :key="g">
            <line
              :x1="chartLayout.left"
              :x2="chartLayout.w - chartLayout.right"
              :y1="yPos(g)"
              :y2="yPos(g)"
              stroke="rgb(var(--base-text-color) / 0.08)"
              stroke-dasharray="4 4"
            />
            <text :x="chartLayout.left - 8" :y="yPos(g) + 4" text-anchor="end" class="axis-text">{{ g }}</text>
          </g>
          <text
            v-for="(yr, i) in years"
            :key="yr"
            :x="xPos(i)"
            :y="chartLayout.h - 8"
            text-anchor="middle"
            class="axis-text"
          >
            {{ yr }}
          </text>
          <g v-for="s in chartSeries" :key="s.id">
            <polyline :points="polyline(s.points)" fill="none" :stroke="s.color" stroke-width="2" />
            <circle v-for="p in s.points" :key="p.x" :cx="xPos(p.x)" :cy="yPos(p.y)" r="3" :fill="s.color" />
          </g>
        </svg>
        <div class="legend">
          <span v-for="s in chartSeries" :key="s.id" class="legend-item">
            <i class="legend-dot" :style="{ background: s.color }"></i>
            {{ s.name }}
          </span>
        </div>
      </PanelCard>

      <PanelCard title="对标差距表" extra="行业基准 vs 本企业得分">
        <NDataTable
          class="dt"
          :columns="gapColumns"
          :data="dimensions"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MaturityDimension) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无对标差距数据" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" :title="detail.name" closable>
        <div class="d-meta">
          <NTag size="small" type="info" :bordered="false">{{ LEVEL_LABEL[detail.level] }}</NTag>
          <span>得分 {{ detail.score }}</span>
          <span>行业基准 {{ detail.benchmark }}</span>
        </div>
        <div class="d-block">
          <label>维度说明</label>
          <p>{{ detail.desc }}</p>
        </div>
        <div class="d-block">
          <label>历年得分（{{ detail.trend.length }}）</label>
          <div class="trend-list">
            <div v-for="t in detail.trend" :key="t.year" class="trend-row">
              <span class="trend-year">{{ t.year }}</span>
              <div class="score-bar">
                <span class="score-fill" :style="{ width: t.score + '%', background: 'var(--pv-primary)' }"></span>
              </div>
              <span class="num">{{ t.score }}</span>
              <NPopconfirm @positive-click="removeTrend(t.year)">
                <template #trigger>
                  <NButton text type="error" size="tiny">删除</NButton>
                </template>
                确认删除 {{ t.year }} 年得分点？
              </NPopconfirm>
            </div>
          </div>
          <NEmpty v-if="!detail.trend.length" description="暂无历年得分，可在下方追加" size="small" />
          <div class="trend-add">
            <NInput v-model:value="trendForm.year" size="small" placeholder="年份" style="width: 90px" />
            <NInputNumber
              v-model:value="trendForm.score"
              size="small"
              :min="0"
              :max="100"
              :precision="0"
              placeholder="得分"
              style="width: 110px"
            />
            <NButton size="small" type="primary" ghost @click="addTrend">追加年度得分</NButton>
          </div>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.id" entity="grc-maturity" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detailShow = false">关闭</NButton>
            <NButton size="small" @click="exportMaturity">导出</NButton>
            <NButton size="small" type="primary" @click="openScoreEdit">编辑评分</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="scoreModal.show" preset="card" title="编辑成熟度评分" :style="{ width: '480px' }">
      <div class="score-form">
        <label>本企业得分（0-100）</label>
        <NInputNumber v-model:value="scoreModal.form.score" :min="0" :max="100" :precision="0" style="width: 100%" />
        <label>行业基准（0-100）</label>
        <NInputNumber
          v-model:value="scoreModal.form.benchmark"
          :min="0"
          :max="100"
          :precision="0"
          style="width: 100%"
        />
        <label>成熟度等级</label>
        <NSelect v-model:value="scoreModal.form.level" :options="LEVEL_OPTIONS" />
        <label>维度说明</label>
        <NInput v-model:value="scoreModal.form.desc" type="textarea" :rows="3" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="scoreModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitScore">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="evalModal.show" preset="card" :style="{ width: '480px' }" title="发起成熟度评估">
      <p class="modal-text">将按战略、组织、流程、数据、技术、文化六维度重新评分，本轮评估结果将覆盖当前得分。</p>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="evalModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="evalModal.saving" @click="submitEvaluate">启动评估</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.dim-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}
.trend-add {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.score-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.score-form label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.score-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.score-bar {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.score-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.score-num {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.dim-desc {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.trend-svg {
  width: 100%;
  height: auto;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 12px;
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.6;
}
.trend-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.trend-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.trend-year {
  flex: 0 0 44px;
  font-size: 12px;
  color: var(--pv-muted);
}
.trend-row .score-bar {
  flex: 1;
}
.modal-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
</style>
