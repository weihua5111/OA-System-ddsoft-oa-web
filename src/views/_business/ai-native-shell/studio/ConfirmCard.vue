<script setup lang="ts">
/**
 * Studio 确认卡片（20261227-chenweihua）：ConfirmCard 白名单组件。
 * 只消费网关返回的 PENDING_CONFIRMATION 确认单上下文（confirmCard / hitlId / risk / dualReviewRequired），
 * 批准后由上层执行器携带 confirmCode 与同一 requestKey 重放原调用；本组件只发事件，不做策略判断。
 */
import { computed } from 'vue';
import type { ActionReceipt, PendingActionConfirmation } from '../useActionExecutor';

const props = withDefaults(
  defineProps<{
    pending?: PendingActionConfirmation | null;
    receipt?: ActionReceipt | null;
    executing?: boolean;
    title?: string;
  }>(),
  { pending: null, receipt: null, executing: false, title: '人工确认' }
);

const emit = defineEmits<{
  approve: [];
  reject: [];
}>();

function toJson(value: unknown): string {
  if (value === null || value === undefined) return '';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

const parametersJson = computed(() => {
  const item = props.pending;
  if (!item) return '';
  return toJson(item.confirmCard?.parameters ?? item.args ?? {});
});

const effectsJson = computed(() => toJson(props.pending?.confirmCard?.effects));
const preconditionsJson = computed(() => toJson(props.pending?.confirmCard?.preconditions));
</script>

<template>
  <NCard v-if="pending" size="small" class="sc-confirm" :data-hitl-id="pending.hitlId" role="alertdialog">
    <template #header>
      <span class="sc-confirm-title">{{ title }} · 确认单 {{ pending.hitlId }}</span>
    </template>
    <div class="sc-confirm-body">
      <div class="sc-confirm-head">
        <strong>{{ pending.confirmCard?.displayName || pending.action }}</strong>
        <span class="sc-confirm-risk">风险 {{ pending.risk || pending.confirmCard?.risk || '未知' }}</span>
      </div>
      <p v-if="pending.action" class="sc-confirm-line">动作：{{ pending.action }}</p>
      <p v-if="pending.confirmCard?.businessDefinition" class="sc-confirm-line">
        {{ pending.confirmCard.businessDefinition }}
      </p>
      <p v-if="preconditionsJson" class="sc-confirm-line">前置条件：{{ preconditionsJson }}</p>
      <p v-if="effectsJson" class="sc-confirm-line">影响：{{ effectsJson }}</p>
      <pre v-if="parametersJson" class="sc-confirm-params">{{ parametersJson }}</pre>
      <NAlert v-if="pending.dualReviewRequired" type="warning" :bordered="false" title="需要双人复核">
        批准后将登记一级确认并进入待二级复核，不会立即写入业务数据。
      </NAlert>
      <p v-if="receipt" class="sc-confirm-receipt" role="status">{{ receipt.message }}</p>
      <div class="sc-confirm-actions">
        <NButton
          size="small"
          :disabled="executing"
          data-role="confirm-reject"
          aria-label="拒绝本次动作"
          @click="emit('reject')"
        >
          拒绝
        </NButton>
        <NButton
          size="small"
          type="primary"
          :loading="executing"
          data-role="confirm-approve"
          aria-label="批准执行本次动作"
          @click="emit('approve')"
        >
          批准执行
        </NButton>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.sc-confirm-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--danger-text, #d03050);
}
.sc-confirm-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sc-confirm-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  color: var(--text-1);
}
.sc-confirm-risk {
  color: var(--text-2);
  font-size: 12px;
}
.sc-confirm-line {
  margin: 0;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.6;
  word-break: break-word;
  white-space: pre-wrap;
}
.sc-confirm-params {
  margin: 0;
  max-height: 140px;
  overflow: auto;
  padding: 6px 8px;
  border-radius: 4px;
  background: var(--fill-2);
  color: var(--text-2);
  font: 11.5px/1.5 Consolas, 'SFMono-Regular', Menlo, monospace;
}
.sc-confirm-receipt {
  margin: 0;
  color: var(--text-1);
  font-size: 12px;
}
.sc-confirm-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
</style>
