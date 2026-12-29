<script setup lang="ts">
/**
 * 流程域 approvalCard 受控块渲染器（写操作确认 / 审批 / 拒绝 / 取消 / L3 handoff）。
 * 交互统一 emits 上报父渲染器，不直接调用 runtime 或 router。
 */
import { computed } from 'vue';
import { riskLevelLabel } from '../capabilities/projection';
import {
  type ApprovalCardData,
  type WorkflowApprovalActionPayload,
  type WorkflowBlock,
  type WorkflowBlockAction
} from './types';

const props = withDefaults(
  defineProps<{
    block: WorkflowBlock;
    interactive?: boolean;
    approvalState?: string;
  }>(),
  { interactive: true, approvalState: '' }
);

const emit = defineEmits<{
  (e: 'approvalAction', payload: WorkflowApprovalActionPayload): void;
  (e: 'blockAction', payload: { blockId: string; action: WorkflowBlockAction }): void;
}>();

defineOptions({ name: 'WorkflowApprovalCard' });

const dataRecord = computed<Record<string, unknown>>(() => props.block.data ?? {});
const approvalData = computed<ApprovalCardData>(() => {
  const raw = dataRecord.value;
  const preview =
    raw.paramsPreview && typeof raw.paramsPreview === 'object'
      ? (raw.paramsPreview as Record<string, string | number | boolean>)
      : {};
  // 兼容历史 code：MEDIUM 归一到 MID（样式类），UNKNOWN 保留以显“数据未就绪”。
  const rawRisk = typeof raw.riskLevel === 'string' ? raw.riskLevel.toUpperCase() : '';
  let riskLevel: ApprovalCardData['riskLevel'] = 'UNKNOWN';
  if (rawRisk === 'LOW' || rawRisk === 'MID' || rawRisk === 'HIGH' || rawRisk === 'UNKNOWN') {
    riskLevel = rawRisk;
  } else if (rawRisk === 'MEDIUM') {
    riskLevel = 'MID';
  }
  return {
    capabilityId: typeof raw.capabilityId === 'string' ? raw.capabilityId : '',
    actionLabel: typeof raw.actionLabel === 'string' ? raw.actionLabel : '写操作',
    paramsPreview: preview,
    riskLevel,
    riskLevelLabel:
      typeof raw.riskLevelLabel === 'string' && raw.riskLevelLabel.trim() ? raw.riskLevelLabel : undefined,
    approvalRoute: typeof raw.approvalRoute === 'string' ? raw.approvalRoute : '',
    idempotencyKey: typeof raw.idempotencyKey === 'string' ? raw.idempotencyKey : '',
    state: 'pending_confirmation',
    reason: typeof raw.reason === 'string' ? raw.reason : undefined,
    hitlId: raw.hitlId as number | string | undefined,
    confirmCode: typeof raw.confirmCode === 'string' ? raw.confirmCode : undefined,
    dualReviewRequired: raw.dualReviewRequired === true,
    expireTime: typeof raw.expireTime === 'string' ? raw.expireTime : undefined,
    handoff: raw.handoff === true,
    handoffReason: typeof raw.handoffReason === 'string' ? raw.handoffReason : undefined
  };
});
const approvalStateValue = computed<string>(() => {
  if (props.approvalState) return props.approvalState;
  const raw = dataRecord.value.state;
  return typeof raw === 'string' && raw ? raw : 'pending_confirmation';
});
const approvalStateText = computed(() => {
  switch (approvalStateValue.value) {
    case 'pending_confirmation':
      return '待确认参数';
    case 'pending_approval':
      return '待人工审批';
    case 'confirmed':
      return '已确认，执行中';
    case 'approved':
      return '已审批，执行中';
    case 'rejected':
      return '已拒绝（未执行）';
    case 'cancelled':
      return '已取消（未执行）';
    case 'executed':
      return '已执行';
    case 'failed':
      return '执行失败';
    case 'handoff':
      return '需人工在经典页面办理';
    default:
      return approvalStateValue.value;
  }
});
const approvalHandoff = computed(
  () =>
    approvalData.value.handoff === true ||
    approvalStateValue.value === 'handoff' ||
    approvalData.value.capabilityId === ''
);
const showConfirm = computed(() => approvalStateValue.value === 'pending_confirmation' && !approvalHandoff.value);
const showApprove = computed(() => approvalStateValue.value === 'pending_approval' && !approvalHandoff.value);
const showReject = computed(
  () =>
    !approvalHandoff.value &&
    (approvalStateValue.value === 'pending_confirmation' || approvalStateValue.value === 'pending_approval')
);
const showCancel = computed(
  () =>
    !approvalHandoff.value &&
    (approvalStateValue.value === 'pending_confirmation' || approvalStateValue.value === 'pending_approval')
);
const approvalRoute = computed(() => {
  const route = approvalData.value.approvalRoute || props.block.fallbackRoute || '';
  return route.startsWith('/') && !route.startsWith('//') ? route : '';
});
const approvalParams = computed(() => Object.entries(approvalData.value.paramsPreview ?? {}));
// 芯片文案：优先用投影层下发的中文 riskLevelLabel（如“L2 中风险”），否则按 code 中文映射；
// 任何情况下都不直出 LOW/MID/HIGH/UNKNOWN 英文 code。
const riskChipText = computed(() => approvalData.value.riskLevelLabel || riskLevelLabel(approvalData.value.riskLevel));

function canRoute(route: unknown): route is string {
  return typeof route === 'string' && route.startsWith('/') && !route.startsWith('//');
}

function emitRoute(route: string, id?: string, label?: string): void {
  if (!props.interactive || !canRoute(route)) return;
  emit('blockAction', {
    blockId: props.block.id,
    action: { id: id || `${props.block.id}-route`, label: label || '打开页面', kind: 'ROUTE', route }
  });
}

function onApprovalClick(proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel'): void {
  if (!props.interactive) return;
  emit('approvalAction', {
    blockId: props.block.id,
    proposalAction,
    capabilityId: approvalData.value.capabilityId,
    idempotencyKey: approvalData.value.idempotencyKey
  });
}
</script>

<template>
  <div class="wf-approval" :data-approval-state="approvalStateValue">
    <div class="wf-approval-meta">
      <span
        class="wf-chip wf-chip-risk"
        :class="`risk-${approvalData.riskLevel.toLowerCase()}`"
        :data-risk-level="approvalData.riskLevel"
      >
        风险 {{ riskChipText }}
      </span>
      <span class="wf-chip" :data-approval-state-text="approvalStateValue">{{ approvalStateText }}</span>
      <span v-if="approvalData.capabilityId" class="wf-approval-action">{{ approvalData.capabilityId }}</span>
    </div>
    <p v-if="approvalData.reason || approvalData.handoffReason" class="wf-approval-reason">
      {{ approvalData.handoff ? approvalData.handoffReason : approvalData.reason }}
    </p>
    <dl v-if="approvalParams.length" class="wf-approval-params">
      <div v-for="[label, value] in approvalParams" :key="label" class="wf-approval-param">
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </div>
    </dl>
    <p v-if="approvalData.hitlId !== undefined" class="wf-approval-hitl">
      确认单 {{ approvalData.hitlId }}
      <template v-if="approvalData.dualReviewRequired">· 需双人复核</template>
      <template v-if="approvalData.expireTime">· 有效期至 {{ approvalData.expireTime }}</template>
    </p>
    <div class="wf-approval-actions">
      <button
        v-if="showConfirm"
        type="button"
        class="wf-btn wf-btn-primary"
        :disabled="!interactive"
        :aria-label="`确认参数并提交：${approvalData.actionLabel}`"
        @click="onApprovalClick('confirm')"
      >
        确认参数并提交
      </button>
      <button
        v-if="showApprove"
        type="button"
        class="wf-btn wf-btn-primary"
        :disabled="!interactive"
        :aria-label="`审批通过并执行：${approvalData.actionLabel}`"
        @click="onApprovalClick('approve')"
      >
        审批通过并执行
      </button>
      <button
        v-if="showReject"
        type="button"
        class="wf-btn wf-btn-danger"
        :disabled="!interactive"
        :aria-label="`拒绝，不执行：${approvalData.actionLabel}`"
        @click="onApprovalClick('reject')"
      >
        拒绝
      </button>
      <button
        v-if="showCancel"
        type="button"
        class="wf-btn wf-btn-ghost"
        :disabled="!interactive"
        :aria-label="`取消：${approvalData.actionLabel}`"
        @click="onApprovalClick('cancel')"
      >
        取消
      </button>
      <button
        v-if="approvalRoute"
        type="button"
        class="wf-btn wf-btn-ghost"
        :disabled="!interactive"
        :aria-label="`去经典页面办理：${approvalData.actionLabel}`"
        @click="emitRoute(approvalRoute, `${block.id}-approval-classic`, '去经典页面办理')"
      >
        {{ approvalHandoff ? '去经典页面办理' : '去经典页面核对' }}
      </button>
    </div>
    <p v-if="approvalHandoff" class="wf-approval-handoff">
      该操作不会在工作台调用 /action/invoke；请前往经典页面人工核对并办理。
    </p>
  </div>
</template>
