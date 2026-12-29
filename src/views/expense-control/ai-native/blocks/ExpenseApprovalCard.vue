<script setup lang="ts">
// 20261229-chenweihua：费控写操作审批卡（确认 → 审批 → 执行一次 → 留痕，确认前零写入）。
import { computed } from 'vue';
import type { ExpenseApprovalCardData } from './types';

const props = defineProps<{
  data: ExpenseApprovalCardData;
  busy?: boolean;
  interactive?: boolean;
}>();

const emit = defineEmits<{
  action: [payload: { proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel' | 'route'; route?: string }];
}>();

defineOptions({ name: 'ExpenseApprovalCard' });

const RISK_LABELS: Record<string, string> = {
  LOW: 'L1 低风险',
  MEDIUM: 'L2 中风险',
  HIGH: 'L3 高风险（需确认与审批）',
  CRITICAL: 'L4 禁止自动执行'
};

const STATE_LABELS: Record<string, string> = {
  pending_confirmation: '待确认',
  pending_approval: '待审批',
  approved: '已批准执行',
  rejected: '已拒绝',
  cancelled: '已取消'
};

const previewEntries = computed(() => Object.entries(props.data.paramsPreview ?? {}));
const stateLabel = computed(() => STATE_LABELS[props.data.state] || props.data.state);
const riskText = computed(() => RISK_LABELS[props.data.riskLevel] || props.data.riskLevel);
const isPendingConfirm = computed(() => props.data.state === 'pending_confirmation');
const isPendingApproval = computed(() => props.data.state === 'pending_approval');

function onRoute(): void {
  emit('action', { proposalAction: 'route', route: props.data.approvalRoute });
}
</script>

<template>
  <div class="ec-approval" role="group" aria-label="写操作确认与审批">
    <div class="ec-approval-head">
      <strong>{{ data.actionLabel }}</strong>
      <span class="ec-approval-tags">
        <span class="ec-approval-risk" :class="`risk-${data.riskLevel.toLowerCase()}`">{{ riskText }}</span>
        <span class="ec-approval-state" :class="`state-${data.state}`">{{ stateLabel }}</span>
      </span>
    </div>
    <p v-if="data.reason" class="ec-approval-reason">{{ data.reason }}</p>
    <dl v-if="previewEntries.length" class="ec-approval-params">
      <template v-for="[label, value] in previewEntries" :key="label">
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </template>
    </dl>
    <p class="ec-approval-meta">
      幂等键：
      <code>{{ data.idempotencyKey }}</code>
      <span v-if="data.confirmCard?.backendAction" class="ec-approval-meta-extra">
        · 后端动作：
        <code>{{ data.confirmCard.backendAction }}</code>
      </span>
    </p>
    <div v-if="interactive !== false" class="ec-approval-actions">
      <template v-if="isPendingConfirm">
        <button
          type="button"
          class="ec-btn"
          :disabled="busy"
          aria-label="拒绝写提案"
          @click="emit('action', { proposalAction: 'reject' })"
        >
          拒绝
        </button>
        <button
          type="button"
          class="ec-btn ec-btn-primary"
          :disabled="busy"
          aria-label="确认写提案"
          @click="emit('action', { proposalAction: 'confirm' })"
        >
          确认提案
        </button>
        <button
          type="button"
          class="ec-btn ec-btn-quiet"
          :disabled="busy"
          aria-label="取消任务"
          @click="emit('action', { proposalAction: 'cancel' })"
        >
          取消
        </button>
      </template>
      <template v-else-if="isPendingApproval">
        <button
          type="button"
          class="ec-btn"
          :disabled="busy"
          aria-label="拒绝写提案"
          @click="emit('action', { proposalAction: 'reject' })"
        >
          驳回
        </button>
        <button
          type="button"
          class="ec-btn ec-btn-primary"
          :disabled="busy"
          aria-label="批准并执行一次"
          @click="emit('action', { proposalAction: 'approve' })"
        >
          批准并执行
        </button>
        <button
          type="button"
          class="ec-btn ec-btn-quiet"
          :disabled="busy"
          aria-label="取消任务"
          @click="emit('action', { proposalAction: 'cancel' })"
        >
          取消
        </button>
      </template>
      <template v-else>
        <button type="button" class="ec-btn" @click="onRoute">打开传统视图核对</button>
      </template>
    </div>
  </div>
</template>

<style src="./expense-blocks.css"></style>
