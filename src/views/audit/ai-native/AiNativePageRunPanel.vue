<script setup lang="ts">
/**
 * 20261228 任务 D：运行阶段条（理解→计划→调用能力→生成结果）+ 取消/重试/错误 +
 * AuditBlockRenderer 块画布。块事件原样上抛给页面编排层，本组件不直接调 runtime/router。
 */
/* eslint-disable vue/custom-event-name-casing -- approval-action/block-action/draft-export 为 blocks 冻结契约事件名，须逐字保留 */
import { computed, defineAsyncComponent } from 'vue';
import type { AuditBlockLike, BlockEmitPayload } from '../blocks/types';
import type { ApprovalActionPayload, AskPayload, DraftExportPayload } from '../blocks/contracts';
import BlockLoading from '../workspace/BlockLoading.vue';
import BlockLoadError from '../workspace/BlockLoadError.vue';
import WsIcon from '../workspace/WsIcon.vue';
import { type AiPageLocale, PAGE_COPY } from './page-shell';

const props = defineProps<{
  status: string;
  stageIndex: number;
  running: boolean;
  errorMessage: string;
  blocks: AuditBlockLike[];
  pending: boolean;
  approvalStateMap: Record<string, string>;
  locale: AiPageLocale;
}>();

const emit = defineEmits<{
  (e: 'cancel'): void;
  (e: 'retry'): void;
  (e: 'approval-action', payload: ApprovalActionPayload): void;
  (e: 'block-action', payload: BlockEmitPayload): void;
  (e: 'draft-export', payload: DraftExportPayload): void;
  (e: 'ask', payload: AskPayload): void;
}>();

const AuditBlockRenderer = defineAsyncComponent({
  loader: () => import('../blocks').then(mod => mod.AuditBlockRenderer),
  delay: 120,
  timeout: 20000,
  loadingComponent: BlockLoading,
  errorComponent: BlockLoadError
});

const copy = computed(() => PAGE_COPY[props.locale]);
const stages = computed(() => [
  copy.value.stageUnderstand,
  copy.value.stagePlan,
  copy.value.stageCall,
  copy.value.stageGenerate
]);

const statusText = computed(() => {
  const map: Record<string, string> = {
    idle: copy.value.statusIdle,
    planning: copy.value.statusPlanning,
    calling: copy.value.statusCalling,
    streaming: copy.value.statusStreaming,
    awaiting_confirm: copy.value.statusAwaitingConfirm,
    awaiting_approval: copy.value.statusAwaitingApproval,
    executing: copy.value.statusExecuting,
    completed: copy.value.statusCompleted,
    failed: copy.value.statusFailed,
    cancelled: copy.value.statusCancelled
  };
  return map[props.status] ?? props.status;
});

const showError = computed(() => Boolean(props.errorMessage) || props.status === 'failed');
const showEmpty = computed(() => !props.pending && props.blocks.length === 0 && !showError.value);

function onApproval(payload: ApprovalActionPayload) {
  emit('approval-action', payload);
}
function onBlockAction(payload: BlockEmitPayload) {
  emit('block-action', payload);
}
function onDraftExport(payload: DraftExportPayload) {
  emit('draft-export', payload);
}
function onAsk(payload: AskPayload) {
  emit('ask', payload);
}
</script>

<template>
  <section class="anp-run">
    <div
      class="anp-status"
      data-testid="ai-native-page-status"
      :data-status="status"
      :class="{ 'anp-status--active': running, 'anp-status--failed': status === 'failed' }"
    >
      <ol class="anp-steps">
        <li
          v-for="(step, idx) in stages"
          :key="step"
          class="anp-step"
          :class="{
            'anp-step--done': stageIndex > idx || status === 'completed',
            'anp-step--active': stageIndex === idx && running
          }"
        >
          <span class="anp-step__dot">
            <WsIcon v-if="stageIndex > idx || status === 'completed'" name="check" :size="11" />
            <template v-else>{{ idx + 1 }}</template>
          </span>
          <span class="anp-step__label">{{ step }}</span>
          <span v-if="idx < stages.length - 1" class="anp-step__line" />
        </li>
      </ol>
      <div class="anp-status__side">
        <span class="anp-status__text">{{ statusText }}</span>
        <button
          v-if="running"
          type="button"
          class="anp-cancel"
          data-testid="ai-native-page-cancel"
          @click="emit('cancel')"
        >
          <WsIcon name="stop" :size="12" />
          {{ copy.cancel }}
        </button>
      </div>
    </div>

    <div v-if="showError" class="anp-error" role="alert" data-testid="ai-native-page-error">
      <div class="anp-error__head">
        <WsIcon name="warning" :size="16" />
        <strong>{{ copy.errorTitle }}</strong>
      </div>
      <p v-if="errorMessage" class="anp-error__message">{{ errorMessage }}</p>
      <button type="button" class="anp-error__retry" data-testid="ai-native-page-retry" @click="emit('retry')">
        <WsIcon name="refresh" :size="13" />
        {{ copy.retry }}
      </button>
    </div>

    <div class="anp-blocks" data-testid="ai-native-page-blocks">
      <div
        v-for="block in blocks"
        :key="block.id"
        class="anp-block"
        :data-block-type="block.type"
        :data-block-id="block.id"
      >
        <AuditBlockRenderer
          :block="block"
          :locale="locale"
          :approval-state="approvalStateMap[block.id] ?? ''"
          :interactive="true"
          @approval-action="onApproval"
          @block-action="onBlockAction"
          @draft-export="onDraftExport"
          @ask="onAsk"
        />
      </div>
      <p v-if="pending" class="anp-blocks__pending">
        <span class="anp-typing-dot" aria-hidden="true" />
        {{ copy.pending }}
      </p>
      <p v-else-if="showEmpty" class="anp-blocks__empty">{{ copy.blocksEmpty }}</p>
    </div>
  </section>
</template>

<style scoped>
.anp-run {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.anp-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border, #eef2f7);
  border-radius: 12px;
  background: var(--pv-bg, #f8fafc);
}
.anp-status--active {
  border-color: color-mix(in srgb, var(--pv-primary, #2563eb) 30%, var(--pv-border, #e3e8f0));
}
.anp-steps {
  display: flex;
  align-items: center;
  gap: 4px;
  list-style: none;
  margin: 0;
  padding: 0;
  flex-wrap: wrap;
}
.anp-step {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-secondary, #94a3b8);
}
.anp-step__dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--pv-surface, #fff);
  border: 1px solid var(--pv-border, #cbd5e1);
  font-size: 11px;
  font-weight: 700;
}
.anp-step--active .anp-step__dot {
  border-color: var(--pv-primary, #2563eb);
  color: var(--pv-primary, #2563eb);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--pv-primary, #2563eb) 15%, transparent);
}
.anp-step--done {
  color: #16a34a;
}
.anp-step--done .anp-step__dot {
  background: #16a34a;
  border-color: #16a34a;
  color: #fff;
}
.anp-step__line {
  width: 20px;
  height: 1px;
  margin: 0 4px;
  background: var(--pv-border, #cbd5e1);
}
.anp-status__side {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}
.anp-status__text {
  font-size: 12px;
  color: var(--pv-text-secondary, #64748b);
  white-space: nowrap;
}
.anp-cancel {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, #dc2626 40%, var(--pv-border, #e3e8f0));
  background: var(--pv-surface, #fff);
  color: #dc2626;
  font-size: 12px;
  cursor: pointer;
}
.anp-cancel:hover {
  background: color-mix(in srgb, #dc2626 7%, var(--pv-surface, #fff));
}
.anp-error {
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, #dc2626 35%, var(--pv-border, #e3e8f0));
  background: color-mix(in srgb, #dc2626 6%, var(--pv-surface, #fff));
}
.anp-error__head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #dc2626;
  font-size: 13px;
}
.anp-error__message {
  margin: 8px 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text, #334155);
  word-break: break-word;
}
.anp-error__retry {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid #dc2626;
  background: #dc2626;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.anp-blocks {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.anp-block {
  min-width: 0;
}
.anp-blocks__pending,
.anp-blocks__empty {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0;
  font-size: 12px;
  color: var(--pv-text-secondary, #94a3b8);
}
.anp-typing-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--pv-primary, #2563eb);
  animation: anp-blink 1s infinite;
}
@keyframes anp-blink {
  50% {
    opacity: 0.25;
  }
}
@media (max-width: 767px) {
  .anp-status {
    padding: 12px;
  }
  .anp-step__line {
    width: 12px;
  }
}
html.dark .anp-cancel,
html.dark .anp-error__head {
  color: #f87171;
}
html.dark .anp-step--done {
  color: #4ade80;
}
html.dark .anp-error__message {
  color: var(--pv-text, #cbd5e1);
}
@media (prefers-reduced-motion: reduce) {
  .anp-typing-dot {
    animation: none;
  }
}
</style>
