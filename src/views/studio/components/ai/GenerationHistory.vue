<script setup lang="ts">
/**
 * 生成历史（STUDIO-FE-04）：状态/耗时/token/修复轮/失败原因/详情展开/重试。
 * 详情只读展示 run 记录摘要（不含 prompt 原文：服务端仅存 promptDigest/promptLength）。
 * 20261228-chenweihua STUDIO-FE-04
 */
import { computed } from 'vue';
import type { GenerationRunView } from '../../core/ai/generationTypes';

interface HistoryRow {
  run: GenerationRunView;
  reason: string;
}

const props = defineProps<{
  rows: HistoryRow[];
  loading: boolean;
  error: string;
  notice: string;
  detail: GenerationRunView | null;
  detailRunId: string;
  detailLoading: boolean;
  busy: boolean;
}>();

defineEmits<{
  (e: 'refresh'): void;
  (e: 'detail', runId: string): void;
  (e: 'retry', run: GenerationRunView): void;
}>();

const detailText = computed(() => {
  const run = props.detail;
  if (!run) return '';
  const record = run as unknown as Record<string, unknown>;
  const summary = {
    runId: run.runId,
    status: run.status,
    intent: run.intent,
    modelKey: run.modelKey,
    pageId: run.pageId,
    projectId: run.projectId,
    draftId: run.draftId,
    sessionId: run.sessionId,
    promptTokens: run.promptTokens,
    completionTokens: run.completionTokens,
    latencyMs: run.latencyMs,
    repairCount: run.repairCount,
    errorCode: run.errorCode,
    requestSummary: run.requestSummary,
    resultSummary: run.resultSummary,
    createTime: run.createTime,
    updateTime: record.updateTime
  };
  return JSON.stringify(summary, null, 2).slice(0, 1200);
});

function promptDigest(run: GenerationRunView): string {
  const summary = run.requestSummary;
  if (!summary) return '-';
  const digest = typeof summary.promptDigest === 'string' ? summary.promptDigest : '';
  const length =
    typeof summary.promptLength === 'number' || typeof summary.promptLength === 'string'
      ? String(summary.promptLength)
      : '';
  if (!digest && !length) return '-';
  return `${digest ? `${digest.slice(0, 12)}…` : '摘要缺失'}（长度 ${length || '-'}）`;
}
</script>

<template>
  <section class="wb-history" data-role="generation-history">
    <header class="wb-history__head">
      <strong>生成历史</strong>
      <button type="button" class="wb-btn" :disabled="props.loading" @click="$emit('refresh')">刷新</button>
    </header>

    <p v-if="props.notice" class="wb-history__notice" data-role="history-notice">{{ props.notice }}</p>
    <p v-if="props.error" class="wb-history__error">{{ props.error }}</p>
    <p v-if="props.loading && props.rows.length === 0" class="wb-history__meta">正在加载生成历史…</p>
    <p v-else-if="!props.loading && !props.error && props.rows.length === 0" class="wb-history__meta">暂无生成记录。</p>

    <ul v-if="props.rows.length" class="wb-history__list">
      <li v-for="row in props.rows" :key="row.run.runId" class="wb-history__item" :data-run-id="row.run.runId">
        <div class="wb-history__row">
          <span class="wb-history__status" :class="`is-${(row.run.status || 'unknown').toLowerCase()}`">
            {{ row.run.status || 'UNKNOWN' }}
          </span>
          <span class="wb-history__intent">{{ row.run.intent || 'INTENT未知' }}</span>
          <span class="wb-history__meta">{{ row.run.createTime || '-' }}</span>
        </div>
        <p class="wb-history__meta">
          耗时 {{ row.run.latencyMs ?? '-' }} ms · token {{ row.run.promptTokens ?? '-' }}/{{
            row.run.completionTokens ?? '-'
          }}
          · 修复 {{ row.run.repairCount ?? 0 }} 轮
          <span v-if="row.run.errorCode">· 错误码 {{ row.run.errorCode }}</span>
        </p>
        <p v-if="row.reason" class="wb-history__reason">失败原因：{{ row.reason }}</p>
        <p class="wb-history__meta">runId {{ row.run.runId }}</p>
        <div class="wb-history__actions">
          <button type="button" class="wb-btn" data-role="history-detail" @click="$emit('detail', row.run.runId)">
            {{ props.detailRunId === row.run.runId ? '收起详情' : '详情' }}
          </button>
          <button
            type="button"
            class="wb-btn"
            :disabled="props.busy"
            data-role="history-retry"
            @click="$emit('retry', row.run)"
          >
            重试
          </button>
        </div>
      </li>
    </ul>

    <div v-if="props.detail || props.detailLoading" class="wb-history__detail" data-role="history-detail-panel">
      <p v-if="props.detailLoading" class="wb-history__meta">正在加载 run 详情…</p>
      <template v-else-if="props.detail">
        <p class="wb-history__meta">提示词摘要：{{ promptDigest(props.detail) }}（服务端不保存原文）</p>
        <pre class="wb-history__pre">{{ detailText }}</pre>
      </template>
    </div>
  </section>
</template>

<style scoped>
.wb-history {
  border-top: 1px solid var(--studio-border, #e2e8f0);
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.wb-history__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.wb-history__meta {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
}
.wb-history__notice {
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  background: #fffbeb;
  color: #92400e;
}
.wb-history__error {
  margin: 0;
  color: #dc2626;
}
.wb-history__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 260px;
  overflow: auto;
}
.wb-history__item {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.wb-history__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.wb-history__status {
  border-radius: 999px;
  padding: 1px 8px;
  font-size: 11px;
  background: var(--studio-muted, #f1f5f9);
}
.wb-history__status.is-succeeded {
  background: #dcfce7;
  color: #166534;
}
.wb-history__status.is-failed {
  background: #fee2e2;
  color: #991b1b;
}
.wb-history__status.is-running {
  background: #dbeafe;
  color: #1e40af;
}
.wb-history__intent {
  font-weight: 600;
}
.wb-history__reason {
  margin: 0;
  color: #b45309;
  font-size: 11px;
}
.wb-history__actions {
  display: flex;
  gap: 6px;
}
.wb-history__detail {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.wb-history__pre {
  margin: 0;
  max-height: 180px;
  overflow: auto;
  font-size: 11px;
  white-space: pre-wrap;
  word-break: break-all;
  background: var(--studio-muted, #f8fafc);
  border-radius: 6px;
  padding: 6px;
}
.wb-btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 3px 8px;
  font-size: 12px;
  cursor: pointer;
}
.wb-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
