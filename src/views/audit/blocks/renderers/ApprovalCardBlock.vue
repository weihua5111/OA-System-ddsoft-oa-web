<script setup lang="ts">
// 20261227-chenweihua：W4 approvalCard 块 —— WRITE 提案的确认/审批/拒绝/取消。
// 按钮只 emit approval-action（含 capabilityId + idempotencyKey），块内不调用能力/runtime、不直接改状态；
// 状态优先取 prop approvalState（workspace 注入），其次 data.state；终态不提供执行按钮。
import { computed, nextTick, ref, watch } from 'vue';
import type { ApprovalCardBlock, AuditBlockAction, BlockEmitPayload } from '../types';
import type { ApprovalActionPayload } from '../contracts';
import { type BlockLocale, getBlockMessages } from '../i18n';
import {
  type ApprovalStateKey,
  approvalStateLabel,
  formatDateTime,
  isTerminalApprovalState,
  normalizeApprovalState
} from '../block-utils';
import { focusResult, preserveFocusAfterAction } from '../focus-utils';

const props = withDefaults(
  defineProps<{
    block: ApprovalCardBlock;
    locale?: BlockLocale;
    approvalState?: string;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', approvalState: '', interactive: true }
);

const emit = defineEmits<{
  (e: 'approval-action', payload: ApprovalActionPayload): void;
  (e: 'block-action', payload: BlockEmitPayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const rootRef = ref<HTMLElement | null>(null);
const data = computed(() => props.block.data);
const stateKey = computed<ApprovalStateKey>(() =>
  normalizeApprovalState(props.approvalState, data.value?.state)
);
const stateText = computed(() => approvalStateLabel(stateKey.value, props.locale));
const terminal = computed(() => isTerminalApprovalState(stateKey.value));

const riskMeta = computed(() => {
  const level = data.value?.riskLevel || 'MID';
  if (level === 'HIGH') return { label: messages.value.risk.HIGH, tone: 'danger' };
  if (level === 'LOW') return { label: messages.value.risk.LOW, tone: 'success' };
  return { label: messages.value.risk.MID, tone: 'warning' };
});

const paramEntries = computed(() => Object.entries(data.value?.paramsPreview ?? {}));

function paramText(value: string | number | boolean): string {
  if (typeof value === 'boolean') return value ? messages.value.common.yes : messages.value.common.no;
  // D-WB-06：paramsPreview 中的 createdAt/时间字段若为原始 ISO，同样本地化展示。
  if (typeof value === 'string') return formatDateTime(value);
  return String(value);
}

function emitProposal(proposalAction: ApprovalActionPayload['proposalAction']): void {
  if (!props.interactive) return;
  emit('approval-action', {
    blockId: props.block.id,
    proposalAction,
    capabilityId: data.value.capabilityId,
    idempotencyKey: data.value.idempotencyKey
  });
}

async function onProposalClick(event: MouseEvent, proposalAction: ApprovalActionPayload['proposalAction']): Promise<void> {
  if (!props.interactive) return;
  const trigger = event.currentTarget as HTMLElement | null;
  emitProposal(proposalAction);
  await preserveFocusAfterAction(trigger, rootRef.value, '[data-focus-result]');
}

async function openApprovalRoute(event: MouseEvent): Promise<void> {
  const route = data.value?.approvalRoute;
  if (!route || !props.interactive) return;
  const trigger = event.currentTarget as HTMLElement | null;
  const action: AuditBlockAction = {
    id: `${props.block.id}-approval-route`,
    label: messages.value.approval.viewApproval,
    kind: 'ROUTE',
    route
  };
  emit('block-action', { blockId: props.block.id, action });
  await preserveFocusAfterAction(trigger, rootRef.value, '[data-focus-result]');
}

// 父级 runtime 异步回写状态、按钮组被替换后，若焦点掉到 body，落到 aria-live 状态区。
watch(stateKey, async () => {
  await nextTick();
  const active = document.activeElement as HTMLElement | null;
  if (!active || active === document.body) focusResult(rootRef.value, '[data-focus-result]');
});
</script>

<template>
  <div ref="rootRef" class="ab-block-body ab-approval-block">
    <section class="ab-approval" :data-approval-state="stateKey" :aria-label="data.actionLabel">
      <div class="ab-approval-head">
        <h4 class="ab-approval-action-label">{{ data.actionLabel }}</h4>
        <span class="ab-badge" :class="`is-${riskMeta.tone}`" :data-risk-level="data.riskLevel">
          {{ messages.approval.riskLevel }}：{{ riskMeta.label }}
        </span>
      </div>

      <div
        class="ab-approval-status ab-focus-target"
        :class="`is-${stateKey}`"
        role="status"
        aria-live="polite"
        tabindex="-1"
        data-focus-result="true"
        :data-state="stateKey"
      >
        <span class="ab-status-dot" aria-hidden="true"></span>
        {{ messages.approval.statusLabel }}：{{ stateText }}
      </div>

      <dl v-if="paramEntries.length" class="ab-params">
        <template v-for="[key, value] in paramEntries" :key="key">
          <dt>{{ key }}</dt>
          <dd>{{ paramText(value) }}</dd>
        </template>
      </dl>

      <div class="ab-approval-meta">
        <div v-if="data.applicant">
          {{ messages.approval.applicant }}：<span>{{ data.applicant }}</span>
        </div>
        <div>
          {{ messages.approval.idempotencyKey }}：<code class="ab-idem-key">{{ data.idempotencyKey }}</code>
        </div>
        <div v-if="data.approvalRoute" class="ab-approval-route-row">
          <span>{{ messages.approval.approvalRoute }}：<code class="ab-idem-key">{{ data.approvalRoute }}</code></span>
          <button
            type="button"
            class="ab-btn ab-btn-sm"
            :disabled="!interactive"
            :aria-label="messages.approval.viewApproval"
            @click="openApprovalRoute($event)"
          >
            {{ messages.approval.viewApproval }}
          </button>
        </div>
        <div>
          {{ messages.approval.actionLabel }}：<code class="ab-idem-key">{{ data.capabilityId }}</code>
        </div>
      </div>

      <!-- 待确认：确认提交 / 拒绝 / 取消 -->
      <div v-if="stateKey === 'pending'" class="ab-approval-actions" role="group" :aria-label="data.actionLabel">
        <button
          type="button"
          class="ab-btn ab-btn-primary"
          :disabled="!interactive"
          :aria-label="`${messages.approval.confirmSubmit}：${data.actionLabel}`"
          data-proposal-action="confirm"
          @click="onProposalClick($event, 'confirm')"
        >
          {{ messages.approval.confirmSubmit }}
        </button>
        <button
          type="button"
          class="ab-btn ab-btn-danger"
          :disabled="!interactive"
          :aria-label="`${messages.approval.reject}：${data.actionLabel}`"
          data-proposal-action="reject"
          @click="onProposalClick($event, 'reject')"
        >
          {{ messages.approval.reject }}
        </button>
        <button
          type="button"
          class="ab-btn"
          :disabled="!interactive"
          :aria-label="`${messages.approval.cancel}：${data.actionLabel}`"
          data-proposal-action="cancel"
          @click="onProposalClick($event, 'cancel')"
        >
          {{ messages.approval.cancel }}
        </button>
      </div>

      <!-- 待审批：审批通过 / 拒绝 / 取消 -->
      <div v-else-if="stateKey === 'confirmed'" class="ab-approval-actions" role="group" :aria-label="data.actionLabel">
        <button
          type="button"
          class="ab-btn ab-btn-success"
          :disabled="!interactive"
          :aria-label="`${messages.approval.approve}：${data.actionLabel}`"
          data-proposal-action="approve"
          @click="onProposalClick($event, 'approve')"
        >
          {{ messages.approval.approve }}
        </button>
        <button
          type="button"
          class="ab-btn ab-btn-danger"
          :disabled="!interactive"
          :aria-label="`${messages.approval.reject}：${data.actionLabel}`"
          data-proposal-action="reject"
          @click="onProposalClick($event, 'reject')"
        >
          {{ messages.approval.reject }}
        </button>
        <button
          type="button"
          class="ab-btn"
          :disabled="!interactive"
          :aria-label="`${messages.approval.cancel}：${data.actionLabel}`"
          data-proposal-action="cancel"
          @click="onProposalClick($event, 'cancel')"
        >
          {{ messages.approval.cancel }}
        </button>
      </div>

      <!-- 已通过/已执行：禁用按钮 + 状态 -->
      <div v-else-if="stateKey === 'approved' || stateKey === 'executed'" class="ab-approval-actions">
        <button type="button" class="ab-btn ab-btn-success" disabled :aria-label="stateText">
          {{ stateText }}
        </button>
      </div>

      <!-- 拒绝/取消/失败终态：仅状态提示，不提供执行按钮 -->
      <p
        v-else-if="terminal"
        class="ab-terminal-hint ab-focus-target"
        role="status"
        tabindex="-1"
        data-focus-result="true"
      >
        {{ messages.approval.terminalHint }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.ab-approval-block {
  min-width: 0;
}
.ab-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  flex: 0 0 auto;
}
.ab-approval-route-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
