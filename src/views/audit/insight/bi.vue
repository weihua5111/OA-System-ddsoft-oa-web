<script setup lang="ts">
// 20261225-chenweihua：FE-W09-07 自助看板 BI。
// 模板库 + 画布网格（卡片上下移动 / 移除）+ 图表类型切换（柱 / 条 / 折线 / 饼 / 指标卡，纯 SVG / CSS）+ 发布保存。
// 数据出口：insightCoreApi.bi。
import { defineOptions, onMounted, reactive, ref } from 'vue';
import { NButton, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { insightCoreApi } from '../api/insight-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { BI_CHART_MAP } from '../demo/ext/insight-core';
import type { BiCard, BiChartType, BiTemplate, NameValue } from '../demo/ext/insight-core';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C07';

defineOptions({ name: 'AuditInsightBi' });

const loading = ref(false);
const err = ref('');
const templates = ref<BiTemplate[]>([]);
const cards = ref<BiCard[]>([]);
const lastSaved = ref<string | null>(null);

const CHART_OPTIONS = (Object.keys(BI_CHART_MAP) as BiChartType[]).map(k => ({ label: BI_CHART_MAP[k], value: k }));
const PALETTE = ['#5b7bb5', '#2f9e6e', '#d99a1c', '#c0392b', '#2b8fa8', '#6a5acd'];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [tpl, card, saved] = await Promise.all([
      insightCoreApi.bi.templates(),
      insightCoreApi.bi.cards(),
      insightCoreApi.bi.lastSaved()
    ]);
    templates.value = tpl;
    cards.value = card;
    lastSaved.value = saved;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function addCard(tpl: BiTemplate): Promise<void> {
  try {
    await insightCoreApi.bi.addCard(tpl.id);
    toastOk(`已加入画布：${tpl.name}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeCard(c: BiCard): Promise<void> {
  try {
    await insightCoreApi.bi.removeCard(c.id);
    toastOk('卡片已移除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function moveCard(c: BiCard, dir: 'UP' | 'DOWN'): Promise<void> {
  try {
    await insightCoreApi.bi.moveCard(c.id, dir);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function setChartType(c: BiCard, chartType: BiChartType): Promise<void> {
  try {
    await insightCoreApi.bi.setChartType(c.id, chartType);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function save(): Promise<void> {
  if (!cards.value.length) {
    toastError('画布为空，至少加入一张卡片后再保存布局');
    return;
  }
  try {
    const res = await insightCoreApi.bi.saveLayout();
    lastSaved.value = res.savedAt;
    toastOk(`画布布局已保存：${res.cardCount} 张卡片，保存时间 ${res.savedAt}`);
  } catch (e) {
    toastError(e);
  }
}

async function publish(): Promise<void> {
  if (!cards.value.length) {
    toastError('画布为空，至少加入一张卡片后再发布');
    return;
  }
  try {
    const res = await insightCoreApi.bi.publish();
    toastOk(`看板已发布，共 ${res.cardCount} 张卡片，发布时间 ${res.publishedAt}`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- C07：卡片重命名 / 模板维护 / 数据导出 ----------------

const renameModal = reactive({ show: false, saving: false, id: '', title: '' });

function openRename(c: BiCard): void {
  renameModal.id = c.id;
  renameModal.title = c.title;
  renameModal.show = true;
}

async function submitRename(): Promise<void> {
  if (!renameModal.title.trim()) {
    toastError('卡片标题不能为空');
    return;
  }
  renameModal.saving = true;
  try {
    await insightCoreApi.bi.renameCard(renameModal.id, renameModal.title.trim());
    toastOk('卡片标题已更新');
    renameModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    renameModal.saving = false;
  }
}

const tplModal = reactive({
  show: false,
  saving: false,
  form: { name: '', chartType: 'BAR' as BiChartType, desc: '' }
});

function openTplCreate(): void {
  tplModal.form = { name: '', chartType: 'BAR', desc: '' };
  tplModal.show = true;
}

async function submitTpl(): Promise<void> {
  if (!tplModal.form.name.trim()) {
    toastError('模板名称不能为空');
    return;
  }
  tplModal.saving = true;
  try {
    await insightCoreApi.bi.templateCreate({ ...tplModal.form });
    toastOk('图表模板已新增');
    tplModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    tplModal.saving = false;
  }
}

async function removeTpl(t: BiTemplate): Promise<void> {
  try {
    await insightCoreApi.bi.templateRemove(t.id);
    toastOk(`模板「${t.name}」已删除（已加入画布的卡片不受影响）`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCanvasCsv(): void {
  if (!cards.value.length) {
    toastError('画布为空，暂无图表数据可导出');
    return;
  }
  const rows: Array<Array<string | number>> = [];
  cards.value.forEach(c => {
    c.dataset.forEach(d => {
      rows.push([c.title, BI_CHART_MAP[c.chartType], c.source, d.label, d.value]);
    });
  });
  downloadCsv(`BI看板画布数据_${fileStamp()}.csv`, ['卡片标题', '图表类型', '数据源', '维度', '数值'], rows);
  toastOk(`已导出 ${cards.value.length} 张卡片共 ${rows.length} 条数据（CSV）`);
}

// ---------------- 图表绘制 ----------------

const SVG_W = 320;
const SVG_H = 160;

function maxOf(ds: NameValue[]): number {
  return Math.max(1, ...ds.map(d => d.value));
}

function barBars(ds: NameValue[]): Array<{ label: string; value: number; pct: number; color: string }> {
  const max = maxOf(ds);
  return ds.map((d, i) => ({
    label: d.label,
    value: d.value,
    pct: Math.round((d.value / max) * 100),
    color: PALETTE[i % PALETTE.length]
  }));
}

function linePoints(ds: NameValue[]): string {
  const max = maxOf(ds);
  return ds
    .map((d, i) => {
      const x = ds.length <= 1 ? SVG_W / 2 : (SVG_W * i) / (ds.length - 1);
      const y = SVG_H - 20 - ((SVG_H - 40) * d.value) / max;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function pieSlices(ds: NameValue[]): Array<{ color: string; pct: number; label: string; value: number; path: string }> {
  const total = ds.reduce((s, d) => s + d.value, 0) || 1;
  let angle = -Math.PI / 2;
  const cx = 70;
  const cy = 70;
  const r = 52;
  return ds.map((d, i) => {
    const sweep = (d.value / total) * Math.PI * 2;
    const x1 = cx + r * Math.cos(angle);
    const y1 = cy + r * Math.sin(angle);
    const x2 = cx + r * Math.cos(angle + sweep);
    const y2 = cy + r * Math.sin(angle + sweep);
    const large = sweep > Math.PI ? 1 : 0;
    const path = `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    angle += sweep;
    return {
      color: PALETTE[i % PALETTE.length],
      pct: Math.round((d.value / total) * 100),
      label: d.label,
      value: d.value,
      path
    };
  });
}

function metricValue(c: BiCard): number {
  return c.dataset.reduce((s, d) => s + d.value, 0);
}
</script>

<template>
  <AuditPage
    title="自助看板 BI"
    desc="从模板库选取图表卡片编排个人审计看板，支持柱 / 条 / 折线 / 饼 / 指标卡切换与发布"
  >
    <PageAiAdvice page-key="insight/bi" />
    <template #actions>
      <span v-if="lastSaved" class="last-saved">最近保存：{{ lastSaved }}</span>
      <NButton size="small" @click="exportCanvasCsv">导出画布数据</NButton>
      <NButton size="small" @click="save">保存布局</NButton>
      <NButton size="small" type="primary" @click="publish">发布看板</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <div class="layout">
        <aside class="tpl-side">
          <div class="side-head">
            <span class="side-title">模板库</span>
            <NButton size="tiny" type="primary" ghost @click="openTplCreate">新建模板</NButton>
          </div>
          <NEmpty v-if="!templates.length" description="暂无可用模板，可新建" size="small">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openTplCreate">新建模板</NButton>
            </template>
          </NEmpty>
          <div v-for="t in templates" :key="t.id" class="tpl-card">
            <div class="tpl-name-row">
              <span class="tpl-name">{{ t.name }}</span>
              <NPopconfirm @positive-click="removeTpl(t)">
                <template #trigger>
                  <NButton size="tiny" text type="error">删除</NButton>
                </template>
                确认删除模板「{{ t.name }}」？已加入画布的卡片保留。
              </NPopconfirm>
            </div>
            <div class="tpl-desc">{{ t.desc }}</div>
            <div class="tpl-foot">
              <NTag size="tiny" :bordered="false" type="info">{{ BI_CHART_MAP[t.chartType] }}</NTag>
              <NButton size="tiny" type="primary" @click="addCard(t)">加入画布</NButton>
            </div>
          </div>
        </aside>

        <section class="canvas">
          <div v-if="cards.length" class="card-grid">
            <div v-for="c in cards" :key="c.id" class="bi-card">
              <div class="bi-head">
                <span class="bi-title">{{ c.title }}</span>
                <span class="bi-head-ops">
                  <NButton size="tiny" text type="primary" @click="openRename(c)">重命名</NButton>
                  <NSelect
                    :value="c.chartType"
                    size="tiny"
                    :options="CHART_OPTIONS"
                    style="width: 110px"
                    @update:value="(v: BiChartType) => setChartType(c, v)"
                  />
                </span>
              </div>

              <!-- 柱状图 -->
              <svg v-if="c.chartType === 'BAR'" :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="chart-svg">
                <g v-for="(b, bIdx) in barBars(c.dataset)" :key="b.label" class="bar-group">
                  <rect
                    :x="20 + ((SVG_W - 40) / Math.max(1, c.dataset.length)) * bIdx + 12"
                    :y="SVG_H - 24 - ((SVG_H - 44) * b.pct) / 100"
                    :width="Math.max(10, (SVG_W - 60) / Math.max(1, c.dataset.length) - 12)"
                    :height="((SVG_H - 44) * b.pct) / 100"
                    :fill="b.color"
                    rx="2"
                  />
                  <text
                    :x="20 + ((SVG_W - 40) / Math.max(1, c.dataset.length)) * bIdx + 12"
                    :y="SVG_H - 8"
                    class="axis-text"
                    text-anchor="middle"
                  >
                    {{ b.label }}
                  </text>
                </g>
              </svg>

              <!-- 条形图 -->
              <div v-else-if="c.chartType === 'HBAR'" class="hbar-list">
                <div v-for="b in barBars(c.dataset)" :key="b.label" class="hbar-row">
                  <span class="hbar-label">{{ b.label }}</span>
                  <div class="hbar-track">
                    <div class="hbar-fill" :style="{ width: b.pct + '%', background: b.color }" />
                  </div>
                  <span class="hbar-val">{{ b.value }}</span>
                </div>
              </div>

              <!-- 折线图 -->
              <svg v-else-if="c.chartType === 'LINE'" :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="chart-svg">
                <polyline
                  :points="linePoints(c.dataset)"
                  fill="none"
                  stroke="#5b7bb5"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <circle
                  v-for="(d, i) in c.dataset"
                  :key="d.code"
                  :cx="c.dataset.length <= 1 ? SVG_W / 2 : (SVG_W * i) / (c.dataset.length - 1)"
                  :cy="SVG_H - 20 - ((SVG_H - 40) * d.value) / maxOf(c.dataset)"
                  r="2.4"
                  fill="#5b7bb5"
                />
              </svg>

              <!-- 饼图 -->
              <div v-else-if="c.chartType === 'PIE'" class="pie-grid">
                <svg viewBox="0 0 140 140" class="pie-svg">
                  <path v-for="s in pieSlices(c.dataset)" :key="s.label" :d="s.path" :fill="s.color" />
                </svg>
                <div class="pie-legend">
                  <div v-for="s in pieSlices(c.dataset)" :key="s.label" class="legend-item">
                    <i class="dot" :style="{ background: s.color }" />
                    <span>{{ s.label }}</span>
                    <span class="num">{{ s.pct }}%</span>
                  </div>
                </div>
              </div>

              <!-- 指标卡 -->
              <div v-else class="metric">
                <div class="metric-value">{{ metricValue(c) }}</div>
                <div class="metric-sub">数据来源：{{ c.source }}</div>
              </div>

              <div class="bi-foot">
                <span class="bi-source">数据源：{{ c.source }}</span>
                <div class="bi-ops">
                  <NButton size="tiny" :disabled="cards.indexOf(c) === 0" @click="moveCard(c, 'UP')">上移</NButton>
                  <NButton size="tiny" :disabled="cards.indexOf(c) === cards.length - 1" @click="moveCard(c, 'DOWN')">
                    下移
                  </NButton>
                  <NButton size="tiny" type="error" @click="removeCard(c)">移除</NButton>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="panel empty-sm">
            <NEmpty description="画布为空，从左侧模板库选择图表卡片加入画布">
              <template #extra>
                <NButton size="small" type="primary" @click="templates[0] && addCard(templates[0])">
                  加入首个模板卡片
                </NButton>
              </template>
            </NEmpty>
          </div>
        </section>
      </div>
    </NSpin>

    <!-- 卡片重命名 -->
    <NModal v-model:show="renameModal.show" preset="card" title="重命名看板卡片" style="width: 440px">
      <NInput
        v-model:value="renameModal.title"
        size="small"
        maxlength="40"
        placeholder="请输入卡片标题"
        @keyup.enter="submitRename"
      />
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="renameModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="renameModal.saving" @click="submitRename">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新建模板 -->
    <NModal v-model:show="tplModal.show" preset="card" title="新建 BI 图表模板" style="width: 520px">
      <div class="tpl-form">
        <div class="f-row">
          <label>
            <i>*</i>
            模板名称
          </label>
          <NInput v-model:value="tplModal.form.name" size="small" maxlength="40" placeholder="如：整改率趋势图" />
        </div>
        <div class="f-row">
          <label>图表类型</label>
          <NSelect v-model:value="tplModal.form.chartType" size="small" :options="CHART_OPTIONS" />
        </div>
        <div class="f-row">
          <label>模板说明</label>
          <NInput v-model:value="tplModal.form.desc" type="textarea" size="small" :rows="3" maxlength="120" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="tplModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="tplModal.saving" @click="submitTpl">保存模板</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
  min-width: 0;
}
.tpl-side {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.side-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.side-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.tpl-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.bi-head-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.tpl-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.f-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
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
.tpl-card {
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.tpl-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.tpl-desc {
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.tpl-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.canvas {
  min-width: 0;
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 16px;
}
.bi-card {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.bi-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.bi-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.chart-svg {
  display: block;
  width: 100%;
  height: 160px;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
}
.hbar-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px 0;
}
.hbar-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.hbar-label {
  min-width: 0;
  color: var(--pv-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hbar-track {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill {
  height: 100%;
  border-radius: 2px;
}
.hbar-val {
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.pie-grid {
  display: flex;
  align-items: center;
  gap: 16px;
}
.pie-svg {
  width: 120px;
  flex: 0 0 auto;
}
.pie-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex: 0 0 auto;
}
.num {
  font-variant-numeric: tabular-nums;
}
.metric {
  padding: 16px 0;
}
.metric-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.metric-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.bi-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.bi-source {
  font-size: 11px;
  color: var(--pv-muted);
}
.bi-ops {
  display: flex;
  gap: 8px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.empty-sm {
  padding: 20px;
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
}
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.last-saved {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
