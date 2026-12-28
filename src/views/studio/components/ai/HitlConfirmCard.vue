<script setup lang="ts">
/**
 * HITL 人工确认卡 + 执行回执展示（STUDIO-FE-04 / STUDIO-FE-06）。
 * 前端只透传网关返回的风险/确认卡/幂等键/双人复核标记，不自行判断授权。
 * 20261228-chenweihua STUDIO-FE-04
 * 20261228-chenweihua STUDIO-FE-06：回执展示 invocationId / eventsPublished / idempotentReplay /
 * confirmCode / confirmation / errorCode；拒绝、超时、失败与低置信度转人工并给出传统编辑器手工路径。
 */
import { computed } from 'vue';
import type { PendingActionConfirmation } from '@/views/_business/ai-native-shell/useActionExecutor';
import type { ReceiptView } from './useGenerationWorkbench';

const props = defineProps<{
  pending: PendingActionConfirmation | null;
  executing: boolean;
  receipt: ReceiptView | null;
}>();

const emit = defineEmits<{
  (e: 'approve'): void;
  (e: 'reject'): void;
  (e: 'handoff'): void;
}>();

const MANUAL_HANDOFF_STATUSES = new Set(['REJECTED', 'TIMEOUT', 'FAILED', 'PENDING_REVIEW', 'LOW_CONFIDENCE']);
const HANDOFF_HINT = '可前往传统编辑器（左栏「结构」页签）手动处理或重试；系统不会自动重试写操作，也不伪造成功。';

const needsHandoff = computed(() => {
  const current = props.receipt;
  if (!current) return false;
  if (MANUAL_HANDOFF_STATUSES.has(current.status)) return true;
  return /LOW_CONFIDENCE|EXPIRED|TIMEOUT/.test(current.errorCode || '');
});

const eventsText = computed(() => (props.receipt?.eventsPublished ?? []).join('、'));

function receiptTone(status: string): string {
  if (status === 'SUCCESS') return 'is-success';
  if (status === 'PENDING_CONFIRMATION' || status === 'PENDING_REVIEW') return 'is-warn';
  if (status === 'TIMEOUT') return 'is-timeout';
  if (status === 'FAILED') return 'is-failed';
  if (status === 'REJECTED') return 'is-rejected';
  return '';
}

function argSummary(args: Record<string, unknown> | undefined): string {
  if (!args) return '';
  const parts: string[] = [];
  if (args.draftId !== undefined) parts.push(`草稿 ${String(args.draftId)}`);
  if (args.pageId !== undefined) parts.push(`页面 ${String(args.pageId)}`);
  if (args.revision !== undefined) parts.push(`revision ${String(args.revision)}`);
  if (args.runId !== undefined) parts.push(`运行 ${String(args.runId)}`);
  return parts.join(' · ');
}
</script>

<template>
  <section v-if="props.pending" class="wb-hitl" data-role="hitl-card" role="region" aria-label="人工确认">
    <header class="wb-hitl__head">
      <strong>人工确认{{ props.pending.risk ? ` · ${props.pending.risk}` : '' }}</strong>
      <span class="wb-hitl__meta">确认单 {{ props.pending.hitlId }}</span>
      <span v-if="props.pending.confirmCode" class="wb-hitl__meta">确认码 {{ props.pending.confirmCode }}</span>
    </header>
    <p class="wb-hitl__hint">
      {{ props.pending.confirmCard?.businessDefinition || props.pending.action }}
    </p>
    <p class="wb-hitl__meta">动作 {{ props.pending.action }}</p>
    <p v-if="argSummary(props.pending.args)" class="wb-hitl__meta">参数 {{ argSummary(props.pending.args) }}</p>
    <p v-if="props.pending.requestKey" class="wb-hitl__meta">幂等键 {{ props.pending.requestKey }}</p>
    <p v-if="props.pending.invocationId" class="wb-hitl__meta">调用单 {{ props.pending.invocationId }}</p>
    <p v-if="props.pending.expireTime" class="wb-hitl__meta">有效期至 {{ props.pending.expireTime }}</p>
    <p v-if="props.pending.dualReviewRequired" class="wb-hitl__notice">
      该动作需要双人复核：提交后需等待其他审批人完成二级复核才生效。
    </p>
    <div class="wb-hitl__actions">
      <button
        type="button"
        class="wb-btn is-primary"
        :disabled="props.executing"
        data-role="hitl-approve"
        aria-label="确认执行该动作"
        @click="emit('approve')"
      >
        确认执行
      </button>
      <button
        type="button"
        class="wb-btn"
        :disabled="props.executing"
        data-role="hitl-reject"
        aria-label="拒绝该动作，不产生写入"
        @click="emit('reject')"
      >
        拒绝
      </button>
    </div>
  </section>

  <section
    v-if="props.receipt"
    class="wb-receipt"
    data-role="action-receipt"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    <header class="wb-receipt__head">
      <strong>执行回执</strong>
      <span class="wb-receipt__status" :class="receiptTone(props.receipt.status)" data-role="receipt-status">
        {{ props.receipt.status }}
      </span>
      <span v-if="props.receipt.errorCode" class="wb-receipt__code" data-role="receipt-error-code">
        {{ props.receipt.errorCode }}
      </span>
      <span v-if="props.receipt.idempotentReplay" class="wb-receipt__replay" data-role="receipt-replay">幂等重放</span>
    </header>
    <p class="wb-receipt__message">{{ props.receipt.message }}</p>
    <p v-if="props.receipt.action" class="wb-receipt__meta">动作 {{ props.receipt.action }}</p>
    <p v-if="props.receipt.invocationId" class="wb-receipt__meta" data-role="receipt-invocation">
      调用单 {{ props.receipt.invocationId }}
    </p>
    <p v-if="props.receipt.hitlId" class="wb-receipt__meta" data-role="receipt-hitl">
      确认单 {{ props.receipt.hitlId }}
    </p>
    <p v-if="props.receipt.confirmCode" class="wb-receipt__meta" data-role="receipt-confirm-code">
      确认码 {{ props.receipt.confirmCode }}
    </p>
    <p v-if="props.receipt.confirmation" class="wb-receipt__meta" data-role="receipt-confirmation">
      确认状态 {{ props.receipt.confirmation }}
    </p>
    <p v-if="eventsText" class="wb-receipt__meta" data-role="receipt-events">事件 {{ eventsText }}</p>
    <p v-if="props.receipt.requestKey" class="wb-receipt__meta">幂等键 {{ props.receipt.requestKey }}</p>
    <div v-if="needsHandoff" class="wb-receipt__handoff" data-role="receipt-handoff">
      <p class="wb-receipt__handoff-text">{{ HANDOFF_HINT }}</p>
      <button
        type="button"
        class="wb-btn"
        data-role="handoff-manual"
        aria-label="前往传统编辑器手动处理"
        @click="emit('handoff')"
      >
        前往传统编辑器
      </button>
    </div>
  </section>
</template>

<style scoped>
.wb-hitl,
.wb-receipt {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
}
.wb-hitl {
  border-color: #f59e0b;
  background: #fffbeb;
}
.wb-hitl__head,
.wb-receipt__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.wb-hitl__meta,
.wb-receipt__meta,
.wb-hitl__hint,
.wb-receipt__message {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  word-break: break-word;
}
.wb-hitl__hint {
  color: var(--studio-fg, #0f172a);
}
.wb-hitl__notice {
  margin: 0;
  color: #b45309;
}
.wb-hitl__actions {
  display: flex;
  gap: 8px;
}
.wb-receipt__status {
  border-radius: 999px;
  padding: 1px 8px;
  background: var(--studio-muted, #f1f5f9);
}
.wb-receipt__status.is-success {
  background: #dcfce7;
  color: #166534;
}
.wb-receipt__status.is-warn {
  background: #fef3c7;
  color: #92400e;
}
.wb-receipt__status.is-timeout {
  background: #fee2e2;
  color: #991b1b;
}
.wb-receipt__status.is-failed,
.wb-receipt__status.is-rejected {
  background: #fee2e2;
  color: #7f1d1d;
}
.wb-receipt__code {
  border-radius: 4px;
  padding: 0 6px;
  background: var(--studio-muted, #f1f5f9);
  color: var(--studio-fg-muted, #475569);
  font-family: Consolas, 'SFMono-Regular', Menlo, monospace;
  font-size: 11px;
}
.wb-receipt__replay {
  border-radius: 999px;
  padding: 1px 8px;
  background: #e0f2fe;
  color: #075985;
}
.wb-receipt__handoff {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  border-top: 1px dashed var(--studio-border, #e2e8f0);
  padding-top: 6px;
}
.wb-receipt__handoff-text {
  margin: 0;
  color: #b45309;
}
.wb-btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 12px;
  cursor: pointer;
}
.wb-btn.is-primary {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: #fff;
}
.wb-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
