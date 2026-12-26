<script setup lang="ts">
// 20261225-chenweihua：FE-W31-05 GRC 成熟度。
// 六维度等级与得分条 + 历年趋势（纯 SVG 折线）+ 对标差距表 + 详情抽屉 + 发起评估弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NModal, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcArchMainApi } from '../api/grc-arch-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { MaturityDimension } from '../demo/ext/grc-arch-main';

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
    dimensions.value = await grcArchMainApi.maturity.dimensions();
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
  detail.value = d;
  detailShow.value = true;
}

// ---------------- 发起评估 ----------------

const evalModal = reactive({ show: false, saving: false });

function openEvaluate(): void {
  evalModal.show = true;
}

async function submitEvaluate(): Promise<void> {
  evalModal.saving = true;
  try {
    dimensions.value = await grcArchMainApi.maturity.evaluate();
    toastOk('本轮成熟度评估已完成，得分已更新');
    evalModal.show = false;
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
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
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
          <label>历年得分</label>
          <div class="trend-list">
            <div v-for="t in detail.trend" :key="t.year" class="trend-row">
              <span class="trend-year">{{ t.year }}</span>
              <div class="score-bar">
                <span class="score-fill" :style="{ width: t.score + '%', background: 'var(--pv-primary)' }"></span>
              </div>
              <span class="num">{{ t.score }}</span>
            </div>
          </div>
          <NEmpty v-if="!detail.trend.length" description="暂无历年得分" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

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
</style>
