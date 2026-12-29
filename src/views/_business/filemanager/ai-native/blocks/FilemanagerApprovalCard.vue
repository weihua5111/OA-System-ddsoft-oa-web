<script setup lang="ts">
/**
 * 文件域写操作确认卡（20261228-chenweihua）。
 * 确认/拒绝/取消全部上报 runtime；确认前零业务写入，handoff 仅提供传统视图入口。
 */
import { computed } from 'vue';
import type { FileApprovalCardData } from './types';

const props = defineProps<{
  data: FileApprovalCardData;
  busy?: boolean;
  interactive?: boolean;
}>();

const emit = defineEmits<{
  (e: 'action', payload: { proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel' | 'route'; route?: string }): void;
}>();

defineOptions({ name: 'FilemanagerApprovalCard' });

const RISK_LABELS: Record<string, string> = {
  LOW: 'L1 低风险',
  MEDIUM: 'L2 中风险',
  HIGH: 'L3 高风险',
  CRITICAL: 'L4 禁止自动执行'
};

const previewEntries = computed(() => Object.entries(props.data.paramsPreview ?? {}));
const isHandoff = computed(() => props.data.handoff === true || props.data.state === 'handoff');
const isPending = computed(() => props.data.state === 'pending_confirmation' || props.data.state === 'pending_approval');
const riskText = computed(() => RISK_LABELS[props.data.riskLevel] || props.data.riskLevel);

function onRoute(): void {
  emit('action', { proposalAction: 'route', route: props.data.approvalRoute });
}
</script>

<template>
  <div class="fm-approval" :class="{ 'fm-approval-handoff': isHandoff }" role="group" aria-label="写操作确认">
    <div class="fm-approval-head">
      <strong>{{ data.actionLabel }}</strong>
      <span class="fm-approval-risk" :class="`risk-${data.riskLevel.toLowerCase()}`">{{ riskText }}</span>
    </div>
    <p v-if="data.handoffReason || data.reason" class="fm-approval-reason">
      {{ data.handoffReason || data.reason }}
    </p>
    <dl v-if="previewEntries.length" class="fm-approval-params">
      <template v-for="[label, value] in previewEntries" :key="label">
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </template>
    </dl>
    <p class="fm-approval-meta">
      幂等键：<code>{{ data.idempotencyKey }}</code>
    </p>
    <div v-if="interactive !== false" class="fm-approval-actions">
      <template v-if="isHandoff">
        <button type="button" class="fm-btn fm-btn-primary" @click="onRoute">去传统视图办理</button>
      </template>
      <template v-else-if="isPending">
        <button
          type="button"
          class="fm-btn"
          :disabled="busy"
          aria-label="拒绝写提案"
          @click="emit('action', { proposalAction: 'reject' })"
        >
          拒绝
        </button>
        <button
          type="button"
          class="fm-btn fm-btn-primary"
          :disabled="busy"
          aria-label="批准写提案"
          @click="emit('action', { proposalAction: 'approve' })"
        >
          批准执行
        </button>
        <button
          type="button"
          class="fm-btn fm-btn-quiet"
          :disabled="busy"
          aria-label="取消任务"
          @click="emit('action', { proposalAction: 'cancel' })"
        >
          取消
        </button>
      </template>
      <button v-else type="button" class="fm-btn" @click="onRoute">打开传统视图</button>
    </div>
  </div>
</template>

<style scoped>
.fm-approval {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: var(--fill-2);
}
.fm-approval-handoff {
  border-color: var(--danger-text);
  background: var(--danger-soft);
}
.fm-approval-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}
.fm-approval-risk {
  padding: 1px 6px;
  border: 1px solid var(--line-color);
  border-radius: 999px;
  color: var(--text-2);
  font-size: 11px;
  white-space: nowrap;
}
.risk-critical {
  border-color: var(--danger-text);
  color: var(--danger-text);
}
.fm-approval-reason,
.fm-approval-meta {
  margin: 0;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.6;
}
.fm-approval-params {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 10px;
  margin: 0;
  font-size: 12px;
}
.fm-approval-params dt {
  color: var(--text-2);
}
.fm-approval-params dd {
  margin: 0;
  color: var(--text-1);
  word-break: break-word;
}
.fm-approval-meta code {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.fm-approval-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.fm-btn {
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
  background: var(--mix-base);
  color: var(--text-1);
  font-size: 12px;
  cursor: pointer;
}
.fm-btn:hover:not(:disabled) {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.fm-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.fm-btn-primary {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color));
  color: #fff;
}
.fm-btn-primary:hover:not(:disabled) {
  opacity: 0.9;
  color: #fff;
}
.fm-btn-quiet {
  border-color: transparent;
  background: transparent;
  color: var(--text-2);
}
</style>
