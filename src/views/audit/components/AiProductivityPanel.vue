<script setup lang="ts">
/**
 * 20261227-chenweihua：AUDIT-TOP-TIER 3.0 L3 —— AI 生产力研判面板。
 *
 * 渲染确定性生产力引擎的 5 个区块：动态解读 / 风险识别 / 证据核验清单 / 草稿提纲 / 整改建议，
 * 并提供真实 Blob 下载：草稿 Word(.doc) 与证据核验清单 CSV（复用 depth-C10 导出工具）。
 * 口径固定标注「本地规则引擎 · 演示数据 · 不修改业务事实」；无实时数据时展示诚实提示与重试。
 * 本组件只做展示与本地导出，不调用后端、不修改任何业务字段。
 */
import { computed, ref } from 'vue';
import { NButton } from 'naive-ui';
import { downloadWord, escapeHtml, exportTableCsv, fileStamp } from '../demo/ext/depth-C10';
import type { EvidenceStatus, ProductivityResult, ProductivityRiskLevel } from '../ai/productivity/types';

const props = defineProps<{
  result: ProductivityResult;
  compact?: boolean;
}>();

const emit = defineEmits<{
  (e: 'retry'): void;
}>();

type TabKey = 'interpret' | 'risk' | 'evidence' | 'draft' | 'remedy';
const activeTab = ref<TabKey>('interpret');

const tabs = computed<Array<{ key: TabKey; label: string; count: number | null }>>(() => [
  { key: 'interpret', label: '动态解读', count: props.result.interpretation.length },
  { key: 'risk', label: '风险识别', count: props.result.risks.length },
  { key: 'evidence', label: '证据清单', count: props.result.evidenceChecklist.length },
  { key: 'draft', label: '草稿提纲', count: props.result.draftOutline.sections.length },
  { key: 'remedy', label: '整改建议', count: props.result.remediationAdvice.length }
]);

const LEVEL_LABEL: Record<ProductivityRiskLevel, string> = { HIGH: '高风险', MID: '中风险', LOW: '低风险' };
const STATUS_LABEL: Record<EvidenceStatus, string> = { READY: '已具备', PARTIAL: '部分具备', MISSING: '缺失' };

function levelLabel(level: ProductivityRiskLevel): string {
  return LEVEL_LABEL[level] || level;
}
function statusLabel(status: EvidenceStatus): string {
  return STATUS_LABEL[status] || status;
}

function safeFileKey(key: string): string {
  return (
    (key || 'audit-page')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'audit-page'
  );
}

/** 导出草稿 Word（.doc，HTML 内核，本地 Blob 下载，无后端请求） */
function exportWord(): void {
  const r = props.result;
  const interpretationHtml = r.interpretation.map(x => `<li>${escapeHtml(x)}</li>`).join('');
  const riskRows = r.risks
    .map(
      x =>
        `<tr><td>${escapeHtml(levelLabel(x.level))}</td><td>${escapeHtml(x.title)}</td><td>${escapeHtml(x.evidence)}</td><td>${escapeHtml(x.suggestion)}</td></tr>`
    )
    .join('');
  const evidenceRows = r.evidenceChecklist
    .map(
      x =>
        `<tr><td>${escapeHtml(x.item)}</td><td>${escapeHtml(statusLabel(x.status))}</td><td>${escapeHtml(x.source)}</td></tr>`
    )
    .join('');
  const outlineHtml = r.draftOutline.sections
    .map(s => `<h3>${escapeHtml(s.heading)}</h3><ul>${s.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`)
    .join('');
  const remedyHtml = r.remediationAdvice.map(x => `<li>${escapeHtml(x)}</li>`).join('');

  const html = `
  <h1>${escapeHtml(r.draftOutline.title)}</h1>
  <p>页面：${escapeHtml(r.pageTitle)}（${escapeHtml(r.pageKey)}）｜分组：${escapeHtml(r.group || '-')}｜生成时间：${escapeHtml(r.generatedAt)}</p>
  <p>口径：本地规则引擎 · 演示数据 · 不修改业务事实；本草稿由确定性规则生成，须经审计人员复核后使用。</p>
  <h2>一、动态解读</h2><ul>${interpretationHtml}</ul>
  <h2>二、风险识别</h2>
  <table border="1" cellspacing="0" cellpadding="6"><thead><tr><th>等级</th><th>风险</th><th>证据</th><th>建议</th></tr></thead><tbody>${riskRows}</tbody></table>
  <h2>三、证据核验清单</h2>
  <table border="1" cellspacing="0" cellpadding="6"><thead><tr><th>核验项</th><th>状态</th><th>来源</th></tr></thead><tbody>${evidenceRows}</tbody></table>
  <h2>四、草稿提纲</h2>${outlineHtml}
  <h2>五、整改跟踪建议</h2><ol>${remedyHtml}</ol>`;

  downloadWord(`audit-draft-${safeFileKey(r.pageKey)}-${fileStamp()}.doc`, r.draftOutline.title, html);
}

/** 导出证据核验清单 CSV（带 BOM，Excel 中文不乱码） */
function exportCsv(): void {
  const rows = props.result.evidenceChecklist.map(e => ({
    item: e.item,
    statusLabel: statusLabel(e.status),
    source: e.source
  }));
  exportTableCsv(
    `audit-evidence-${safeFileKey(props.result.pageKey)}-${fileStamp()}.csv`,
    [
      { title: '核验项', key: 'item' },
      { title: '状态', key: 'statusLabel' },
      { title: '来源', key: 'source' }
    ],
    rows
  );
}
</script>

<template>
  <section class="aip" :class="{ 'aip--compact': compact }" data-testid="ai-productivity-panel">
    <header class="aip-head">
      <div class="aip-title-row">
        <span class="aip-logo" aria-hidden="true">AI</span>
        <div class="aip-titles">
          <strong>AI 生产力研判</strong>
          <span class="aip-badge">本地规则引擎 · 演示数据 · 不修改业务事实</span>
        </div>
        <NButton size="tiny" quaternary class="aip-retry" @click="emit('retry')">重新采集</NButton>
      </div>
      <div class="aip-meta">
        <span class="aip-chip aip-chip--id">{{ result.profileId }}</span>
        <span v-for="src in result.dataSources" :key="src" class="aip-chip aip-chip--src" :title="src">{{ src }}</span>
      </div>
    </header>

    <div v-if="!result.dataReady && result.notice" class="aip-notice" role="status">
      <span class="aip-notice-icon" aria-hidden="true">!</span>
      <span class="aip-notice-text">{{ result.notice }}</span>
      <NButton size="tiny" type="warning" ghost @click="emit('retry')">重试</NButton>
    </div>

    <nav class="aip-tabs" role="tablist">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.key"
        :class="{ 'aip-tab--on': activeTab === tab.key }"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}
        <i v-if="tab.count !== null" class="aip-tab-count">{{ tab.count }}</i>
      </button>
    </nav>

    <div class="aip-body">
      <div v-show="activeTab === 'interpret'" class="aip-pane">
        <ul class="aip-bullets">
          <li v-for="(line, idx) in result.interpretation" :key="`i-${idx}`">{{ line }}</li>
        </ul>
        <details class="aip-trace">
          <summary>规则计算痕迹（{{ result.ruleTrace.length }} 条，可复核取数口径）</summary>
          <ul>
            <li v-for="(trace, idx) in result.ruleTrace" :key="`t-${idx}`">{{ trace }}</li>
          </ul>
        </details>
      </div>

      <div v-show="activeTab === 'risk'" class="aip-pane">
        <article
          v-for="(risk, idx) in result.risks"
          :key="`r-${idx}`"
          class="aip-risk"
          :class="`aip-risk--${risk.level.toLowerCase()}`"
        >
          <div class="aip-risk-head">
            <span class="aip-level">{{ levelLabel(risk.level) }}</span>
            <strong>{{ risk.title }}</strong>
          </div>
          <p class="aip-line">
            <label>证据</label>
            <span>{{ risk.evidence }}</span>
          </p>
          <p class="aip-line">
            <label>建议</label>
            <span>{{ risk.suggestion }}</span>
          </p>
        </article>
      </div>

      <div v-show="activeTab === 'evidence'" class="aip-pane">
        <div class="aip-table-wrap">
          <table class="aip-table">
            <thead>
              <tr>
                <th class="aip-col-item">核验项</th>
                <th class="aip-col-status">状态</th>
                <th class="aip-col-source">来源</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, idx) in result.evidenceChecklist" :key="`e-${idx}`">
                <td>{{ item.item }}</td>
                <td>
                  <span class="aip-status" :class="`aip-status--${item.status.toLowerCase()}`">
                    {{ statusLabel(item.status) }}
                  </span>
                </td>
                <td class="aip-src-cell">{{ item.source }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-show="activeTab === 'draft'" class="aip-pane">
        <h4 class="aip-draft-title">{{ result.draftOutline.title }}</h4>
        <section v-for="(section, idx) in result.draftOutline.sections" :key="`d-${idx}`" class="aip-draft-sec">
          <h5>{{ section.heading }}</h5>
          <ul>
            <li v-for="(point, pidx) in section.points" :key="`dp-${idx}-${pidx}`">{{ point }}</li>
          </ul>
        </section>
      </div>

      <div v-show="activeTab === 'remedy'" class="aip-pane">
        <ol class="aip-ordered">
          <li v-for="(advice, idx) in result.remediationAdvice" :key="`m-${idx}`">{{ advice }}</li>
        </ol>
      </div>
    </div>

    <footer class="aip-foot">
      <NButton size="small" type="primary" ghost @click="exportWord">导出草稿 Word(.doc)</NButton>
      <NButton size="small" @click="exportCsv">导出证据核验清单 CSV</NButton>
      <span class="aip-foot-note">本地浏览器 Blob 生成，不上传服务器</span>
    </footer>
  </section>
</template>

<style scoped>
.aip {
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border);
  border-radius: 10px;
  background: var(--pv-layout);
  color: var(--pv-text);
  font-size: 12px;
  line-height: 1.65;
  min-width: 0;
  box-sizing: border-box;
}
.aip--compact {
  padding: 8px 10px;
}
.aip-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.aip-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.aip-logo {
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: var(--pv-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.aip-titles {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}
.aip-titles strong {
  font-size: 13px;
  color: var(--pv-text);
}
.aip-badge {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aip-retry {
  flex: none;
}
.aip-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
}
.aip-chip {
  display: inline-block;
  max-width: 100%;
  padding: 1px 8px;
  border-radius: var(--pv-radius);
  font-size: 12px;
  background: var(--pv-fill);
  color: var(--pv-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aip-chip--id {
  background: rgba(22, 93, 255, 0.1);
  color: var(--pv-primary);
  font-weight: 600;
}
.aip-chip--src {
  max-width: 320px;
}
.aip-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 8px;
  padding: 7px 10px;
  border-radius: 8px;
  background: rgba(255, 125, 0, 0.1);
  border: 1px solid rgba(255, 125, 0, 0.35);
  color: var(--pv-warning);
  font-size: 12px;
}
.aip-notice-icon {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--pv-warning);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
}
.aip-notice-text {
  flex: 1;
  min-width: 0;
}
.aip-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 10px;
  border-bottom: 1px solid var(--pv-border);
  padding-bottom: 6px;
}
.aip-tabs button {
  appearance: none;
  border: 1px solid transparent;
  /* 20261227-chenweihua：未选中页签使用白色背景 */
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12px;
  padding: 3px 10px;
  border-radius: var(--pv-radius);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  line-height: 1.6;
}
.aip-tabs button:hover {
  background: var(--pv-fill);
}
.aip-tabs button.aip-tab--on {
  background: rgba(22, 93, 255, 0.12);
  color: var(--pv-primary);
  font-weight: 600;
}
.aip-tab-count {
  font-style: normal;
  font-size: 12px;
  padding: 0 5px;
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  color: var(--pv-muted);
}
.aip-tab--on .aip-tab-count {
  background: var(--pv-primary);
  color: #fff;
}
.aip-body {
  margin-top: 8px;
  min-width: 0;
}
.aip-pane {
  min-width: 0;
}
.aip-bullets,
.aip-ordered {
  margin: 0;
  padding-left: 18px;
}
.aip-bullets li,
.aip-ordered li {
  margin: 4px 0;
  overflow-wrap: anywhere;
}
.aip-trace {
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.aip-trace summary {
  cursor: pointer;
  user-select: none;
}
.aip-trace ul {
  margin: 6px 0 0;
  padding-left: 18px;
}
/* 20261227-chenweihua：移除风险卡片左侧彩色边框，保持统一描边 */
.aip-risk {
  border: 1px solid var(--pv-border);
  border-radius: 8px;
  padding: 7px 10px;
  margin-bottom: 8px;
  background: var(--pv-surface);
  min-width: 0;
}
.aip-risk-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
  min-width: 0;
}
.aip-risk-head strong {
  font-size: 12px;
  color: var(--pv-text);
  overflow-wrap: anywhere;
}
.aip-level {
  flex: none;
  font-size: 12px;
  font-weight: 700;
  padding: 1px 8px;
  border-radius: 4px;
  color: #fff;
}
.aip-risk--high .aip-level {
  background: var(--pv-error);
}
.aip-risk--mid .aip-level {
  background: var(--pv-warning);
}
.aip-risk--low .aip-level {
  background: var(--pv-success);
}
.aip-line {
  margin: 3px 0;
  display: flex;
  gap: 6px;
  min-width: 0;
}
.aip-line label {
  flex: none;
  color: var(--pv-muted);
  font-size: 12px;
}
.aip-line span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.aip-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--pv-border);
  border-radius: 8px;
  background: var(--pv-surface);
}
.aip-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  min-width: 460px;
}
.aip-table th,
.aip-table td {
  text-align: left;
  padding: 6px 9px;
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: top;
}
.aip-table th {
  background: var(--pv-layout);
  color: var(--pv-text-2);
  font-weight: 600;
  white-space: nowrap;
}
.aip-table tbody tr:last-child td {
  border-bottom: none;
}
.aip-col-status {
  width: 76px;
}
.aip-col-source {
  width: 200px;
}
.aip-src-cell {
  color: var(--pv-muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.aip-status {
  display: inline-block;
  padding: 0 8px;
  border-radius: var(--pv-radius);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.aip-status--ready {
  color: var(--pv-success);
  background: rgba(0, 180, 42, 0.12);
}
.aip-status--partial {
  color: var(--pv-warning);
  background: rgba(255, 125, 0, 0.14);
}
.aip-status--missing {
  color: var(--pv-error);
  background: rgba(245, 63, 63, 0.12);
}
.aip-draft-title {
  margin: 2px 0 8px;
  font-size: 13px;
  color: var(--pv-text);
}
.aip-draft-sec {
  margin-bottom: 8px;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
}
.aip-draft-sec h5 {
  margin: 0 0 4px;
  font-size: 12px;
  color: var(--pv-primary);
}
.aip-draft-sec ul {
  margin: 0;
  padding-left: 18px;
}
.aip-draft-sec li {
  margin: 2px 0;
  overflow-wrap: anywhere;
}
.aip-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--pv-border);
}
.aip-foot-note {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
