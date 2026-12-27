<script setup lang="ts">
// 20261226：需求追溯 FE-W41-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W41 框架对标体检。
// 框架选择（基本规范 5 要素 / COSO IC 2013 17 原则 / COSO ERM 2017 20 原则 / ISO 19600）+ 评估范围 + 填写进度；
// 左侧要素树（得分徽标），中间原则列表（星级 1–5、证据状态、备注），右侧评分汇总；保存 / 生成体检报告为内存操作。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NInput, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { frmApi } from '../api/frm-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { EvidenceStatus, Framework, FwComponent, FwPrinciple } from '../demo/ext/frm-core';

defineOptions({ name: 'FrameworkCheckup' });

const loading = ref(false);
const err = ref('');
const frameworks = ref<Framework[]>([]);
const components = ref<Array<FwComponent & { score: number; count: number }>>([]);
const principles = ref<FwPrinciple[]>([]);
const summary = reactive({ total: 0, filled: 0, avgScore: 0, readyCount: 0, partialCount: 0, missingCount: 0 });
const activeFw = ref('basic');
const activeComponent = ref<string | null>(null);

const EVIDENCE_MAP: Record<EvidenceStatus, string> = { READY: '证据齐备', PARTIAL: '部分齐备', MISSING: '证据缺失' };
const EVIDENCE_OPTIONS = [
  { label: '证据齐备', value: 'READY' },
  { label: '部分齐备', value: 'PARTIAL' },
  { label: '证据缺失', value: 'MISSING' }
];
const SCORE_OPTIONS = [5, 4, 3, 2, 1].map(v => ({ label: `${v} 分`, value: v }));

const EVIDENCE_TAG_TYPE: Record<EvidenceStatus, 'success' | 'warning' | 'error'> = {
  READY: 'success',
  PARTIAL: 'warning',
  MISSING: 'error'
};
function evidenceTagType(s: EvidenceStatus): 'success' | 'warning' | 'error' {
  return EVIDENCE_TAG_TYPE[s];
}

const frameworkOptions = computed(() =>
  frameworks.value.map(f => ({ label: `${f.name}（${f.principleLabel}）`, value: f.code }))
);
const currentFramework = computed(() => frameworks.value.find(f => f.code === activeFw.value));

const filteredPrinciples = computed(() => {
  if (!activeComponent.value) return principles.value;
  return principles.value.filter(p => p.componentCode === activeComponent.value);
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [fwList, compList, principleList, sum] = await Promise.all([
      frmApi.frameworks(),
      frmApi.components(activeFw.value),
      frmApi.principles(activeFw.value),
      frmApi.summary(activeFw.value)
    ]);
    frameworks.value = fwList;
    components.value = compList;
    principles.value = principleList;
    Object.assign(summary, sum);
    activeComponent.value = null;
  } catch (e) {
    err.value = errText(e);
    components.value = [];
    principles.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function switchFramework(code: string): Promise<void> {
  activeFw.value = code;
  await load();
}

function selectComponent(code: string): void {
  activeComponent.value = activeComponent.value === code ? null : code;
}

// ---------------- 评分编辑抽屉 ----------------

const detail = reactive({
  show: false,
  item: null as FwPrinciple | null,
  saving: false,
  form: { score: 1, evidenceStatus: 'PARTIAL' as EvidenceStatus, remark: '' }
});

function openEdit(p: FwPrinciple): void {
  detail.item = p;
  detail.form = { score: p.score, evidenceStatus: p.evidenceStatus, remark: p.remark };
  detail.show = true;
}

async function submitEdit(): Promise<void> {
  if (!detail.item) return;
  detail.saving = true;
  try {
    await frmApi.update(detail.item.id, { ...detail.form });
    toastOk('评分已保存');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    detail.saving = false;
  }
}

const batchSaving = ref(false);

/** 批量保存：将当前框架全部原则评分逐条写回演示内存库（幂等），并刷新汇总 */
async function saveAll(): Promise<void> {
  if (!principles.value.length) {
    toastError('当前框架暂无可保存的原则条目');
    return;
  }
  batchSaving.value = true;
  try {
    await Promise.all(
      principles.value.map(p =>
        frmApi.update(p.id, { score: p.score, evidenceStatus: p.evidenceStatus, remark: p.remark || '' })
      )
    );
    toastOk(`已批量保存 ${principles.value.length} 条原则评分并留痕`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    batchSaving.value = false;
  }
}

function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 真实导出：生成可直接用浏览器/Word 打开的框架体检 HTML 报告并下载 */
function generateReport(): void {
  const fw = currentFramework.value;
  const componentRows = components.value
    .map(
      c =>
        `<tr><td>${escapeHtml(c.name)}</td><td style="text-align:center">${c.count}</td><td style="text-align:right">${c.score.toFixed(
          1
        )}</td></tr>`
    )
    .join('');
  const principleRows = principles.value
    .map(
      p => `<tr>
        <td>${escapeHtml(p.nameZh)}<div class="en">${escapeHtml(p.nameEn)}</div></td>
        <td style="text-align:center">${p.score} / 5</td>
        <td style="text-align:center">${escapeHtml(EVIDENCE_MAP[p.evidenceStatus])}</td>
        <td>${escapeHtml(p.remark || '—')}</td>
      </tr>`
    )
    .join('');
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>框架对标体检报告 - ${escapeHtml(fw?.name || activeFw.value)}</title>
<style>
  body { font-family: "Microsoft YaHei", "PingFang SC", sans-serif; color: #1f2937; margin: 32px; line-height: 1.7; }
  h1 { font-size: 20px; text-align: center; margin-bottom: 4px; }
  .sub { text-align: center; color: #6b7280; font-size: 12px; margin-bottom: 20px; }
  .kpis { display: flex; gap: 12px; margin: 16px 0; }
  .kpi { flex: 1; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; text-align: center; }
  .kpi .v { font-size: 22px; font-weight: 700; color: #1d4ed8; }
  .kpi .l { font-size: 12px; color: #6b7280; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 12px; }
  th, td { border: 1px solid #d1d5db; padding: 7px 10px; text-align: left; vertical-align: top; }
  th { background: #f3f4f6; }
  .en { color: #9ca3af; font-size: 11px; }
  h2 { font-size: 15px; margin-top: 24px; }
  .foot { margin-top: 28px; color: #9ca3af; font-size: 12px; text-align: right; }
</style>
</head>
<body>
  <h1>内控框架对标体检报告</h1>
  <div class="sub">框架：${escapeHtml(fw?.name || activeFw.value)} | ${escapeHtml(
    fw?.scope || ''
  )} | 导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}</div>
  <div class="kpis">
    <div class="kpi"><div class="v">${summary.filled}/${summary.total}</div><div class="l">已评原则</div></div>
    <div class="kpi"><div class="v">${summary.avgScore.toFixed(1)}</div><div class="l">平均得分</div></div>
    <div class="kpi"><div class="v">${summary.readyCount}</div><div class="l">证据齐备</div></div>
    <div class="kpi"><div class="v">${summary.partialCount}</div><div class="l">部分齐备</div></div>
    <div class="kpi"><div class="v">${summary.missingCount}</div><div class="l">证据缺失</div></div>
  </div>
  <h2>一、要素 / 组件得分</h2>
  <table><thead><tr><th>组件</th><th style="text-align:center">原则数</th><th style="text-align:right">平均分</th></tr></thead>
  <tbody>${componentRows}</tbody></table>
  <h2>二、原则评分明细（${principles.value.length} 项）</h2>
  <table><thead><tr><th>原则</th><th style="text-align:center">评分</th><th style="text-align:center">证据状态</th><th>备注</th></tr></thead>
  <tbody>${principleRows}</tbody></table>
  <div class="foot">DDSOFT-OA 内控审计 / GRC 演示态数据，仅用于产品演示</div>
</body>
</html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `框架体检报告-${activeFw.value}-${dayjs().format('YYYYMMDDHHmm')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk('体检报告已导出为 HTML 文件');
}

function stars(_score?: number): number[] {
  return [1, 2, 3, 4, 5];
}
</script>

<template>
  <AuditPage
    title="框架对标体检"
    desc="对照内控基本规范、COSO IC 2013、COSO ERM 2017 与 ISO 19600 评估要素与原则的落地情况，留存评分、证据状态与备注"
  >
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NPopconfirm @positive-click="saveAll">
        <template #trigger>
          <NButton size="small" :loading="batchSaving">批量保存评分</NButton>
        </template>
        确认将当前框架全部原则评分批量写回并留痕？
      </NPopconfirm>
      <NButton size="small" type="primary" @click="generateReport">导出体检报告（HTML）</NButton>
    </template>

    <div class="topbar">
      <div class="topbar-main">
        <NSelect
          v-model:value="activeFw"
          size="small"
          :options="frameworkOptions"
          style="width: 320px"
          @update:value="switchFramework"
        />
        <span class="scope">评估范围：{{ currentFramework?.scope || '-' }}</span>
      </div>
      <div class="progress">
        <div class="progress-text">
          已填 {{ summary.filled }} / {{ summary.total }} 项 · 均分 {{ summary.avgScore.toFixed(1) }}
        </div>
        <div class="progress-track">
          <div
            class="progress-fill"
            :style="{ width: `${summary.total ? (summary.filled / summary.total) * 100 : 0}%` }"
          ></div>
        </div>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <!-- 要素树 -->
      <aside class="tree-panel">
        <div class="panel-title">要素 / 组件</div>
        <div
          v-for="c in components"
          :key="c.code"
          class="tree-item"
          :class="{ active: activeComponent === c.code }"
          @click="selectComponent(c.code)"
        >
          <div class="tree-name">{{ c.name }}</div>
          <div class="tree-meta">
            <span class="tree-count">{{ c.count }} 项</span>
            <span class="tree-score">{{ c.score.toFixed(1) }}</span>
          </div>
        </div>
      </aside>

      <!-- 原则列表 -->
      <div class="panel">
        <div class="panel-title">原则 / 要求清单</div>
        <NSpin :show="loading">
          <div v-if="!filteredPrinciples.length"><NEmpty description="暂无原则条目" size="small" /></div>
          <div v-for="p in filteredPrinciples" :key="p.id" class="principle-row" @click="openEdit(p)">
            <div class="principle-main">
              <div class="principle-name">{{ p.nameZh }}</div>
              <div class="principle-en">{{ p.nameEn }}</div>
            </div>
            <div class="principle-side">
              <div class="stars">
                <span v-for="s in stars(p.score)" :key="s" class="star" :class="{ on: s <= p.score }">★</span>
              </div>
              <NTag size="tiny" :bordered="false" :type="evidenceTagType(p.evidenceStatus)">
                {{ EVIDENCE_MAP[p.evidenceStatus] }}
              </NTag>
              <span class="principle-evidence">{{ p.evidenceCount }} 份证据</span>
            </div>
            <div class="principle-remark">{{ p.remark }}</div>
          </div>
        </NSpin>
      </div>

      <!-- 汇总 -->
      <aside class="summary-panel">
        <div class="panel-title">评分汇总</div>
        <div class="summary-stat">
          <div class="stat-label">平均得分</div>
          <div class="stat-value">{{ summary.avgScore.toFixed(1) }}</div>
        </div>
        <div class="summary-list">
          <div class="summary-row">
            <span>证据齐备</span>
            <span class="num">{{ summary.readyCount }}</span>
          </div>
          <div class="summary-row">
            <span>部分齐备</span>
            <span class="num">{{ summary.partialCount }}</span>
          </div>
          <div class="summary-row">
            <span>证据缺失</span>
            <span class="num">{{ summary.missingCount }}</span>
          </div>
          <div class="summary-row">
            <span>已填 / 总数</span>
            <span class="num">{{ summary.filled }} / {{ summary.total }}</span>
          </div>
        </div>
        <div class="summary-note">点击原则条目可调整星级、证据状态与备注。</div>
      </aside>
    </div>

    <!-- 评分编辑抽屉 -->
    <NDrawer v-model:show="detail.show" :width="480" placement="right">
      <NDrawerContent v-if="detail.item" title="原则评分" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.nameZh }}</div>
          <div class="d-en">{{ detail.item.nameEn }}</div>
        </div>
        <div class="form-grid">
          <div class="f-row">
            <label>评分（1–5）</label>
            <NSelect v-model:value="detail.form.score" size="small" :options="SCORE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>证据状态</label>
            <NSelect v-model:value="detail.form.evidenceStatus" size="small" :options="EVIDENCE_OPTIONS" />
          </div>
          <div class="f-row span2">
            <label>备注</label>
            <NInput v-model:value="detail.form.remark" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="detail.saving" @click="submitEdit">保存评分</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.topbar-main {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.scope {
  font-size: 12px;
  color: var(--pv-muted);
}
.progress {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 240px;
}
.progress-text {
  font-size: 12px;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.progress-track {
  flex: 1;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 260px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.tree-panel,
.panel,
.summary-panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.tree-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  cursor: pointer;
}
.tree-item:last-child {
  border-bottom: 0;
}
.tree-item.active .tree-name {
  color: var(--pv-primary);
  font-weight: 600;
}
.tree-name {
  font-size: 12px;
  color: var(--pv-text);
}
.tree-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tree-count {
  font-size: 11px;
  color: var(--pv-muted);
}
.tree-score {
  min-width: 36px;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  text-align: center;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.principle-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  cursor: pointer;
}
.principle-row:last-child {
  border-bottom: 0;
}
.principle-row:hover {
  background: var(--pv-fill);
}
.principle-main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.principle-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.principle-en {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.principle-side {
  display: flex;
  align-items: center;
  gap: 10px;
}
.stars {
  display: flex;
  gap: 2px;
}
.star {
  font-size: 14px;
  color: rgb(var(--base-text-color) / 0.15);
}
.star.on {
  color: var(--pv-warning);
}
.principle-evidence {
  font-size: 11px;
  color: var(--pv-muted);
}
.principle-remark {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.summary-stat {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  margin-bottom: 12px;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.stat-value {
  margin-top: 4px;
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.summary-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-text-2);
}
.summary-row .num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.summary-note {
  margin-top: 16px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-en {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
