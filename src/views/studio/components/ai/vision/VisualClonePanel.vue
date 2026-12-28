<script setup lang="ts">
/**
 * 视觉复刻面板容器：按 kind（image / url）组合上传或网址表单、五阶段进度、SIR 审阅（可编辑）、
 * 并排对比（视口切换 / 差异高亮 / 区块操作）、应用回滚栏与 HITL 确认卡。
 * 状态与动作全部收敛在 useVisualClone；应用/回滚复用 FE-06 同一 Action 通道。
 * 20261228-chenweihua STUDIO-FE-09
 */
import { nextTick, ref } from 'vue';
import HitlConfirmCard from '../HitlConfirmCard.vue';
import { VISUAL_INSTRUCTION_MAX, type VisualBlockItem, type VisualCloneKind } from '../../../core/ai/visionTypes';
import CloneProgress from './CloneProgress.vue';
import SideBySideCompare from './SideBySideCompare.vue';
import SirReview from './SirReview.vue';
import UrlCloneForm from './UrlCloneForm.vue';
import VisionUploader from './VisionUploader.vue';
import { useVisualClone } from './useVisualClone';

const props = defineProps<{
  kind: VisualCloneKind;
  projectId: string;
  pageId: string;
}>();

const vc = useVisualClone({
  kind: () => props.kind,
  projectId: () => props.projectId,
  pageId: () => props.pageId
});

const {
  visionConfig,
  urlConfig,
  configLoaded,
  configLoading,
  configError,
  loadConfig,
  asset,
  referenceUrl,
  uploadBusy,
  uploadError,
  urlInput,
  instruction,
  busy,
  runResult,
  runError,
  statusText,
  polling,
  cancelBusy,
  selectedViewport,
  viewports,
  sir,
  blocks,
  stages,
  runId,
  draftId,
  previewUrl,
  sirEdits,
  sirValidationErrors,
  canClone,
  canRetryRun,
  canCancel,
  degradedNotice,
  applyUnavailableReason,
  canApply,
  canRollback,
  appliedDraftId,
  applyNotice,
  receipt,
  pending,
  executing,
  onReferencePreview,
  onUpload,
  onRetryUpload,
  runClone,
  onRetryRun,
  onCancelRun,
  onStopPolling,
  onUpdateEdits,
  onResetEdits,
  onRegenerateBlock,
  onAdjustBlock,
  onAcceptBlock,
  onApply,
  onRollback,
  onConfirmApprove,
  onConfirmReject,
  onHandoff
} = vc;

const urlFormRef = ref<{ focusInstruction: () => void } | null>(null);
const instructionRef = ref<HTMLTextAreaElement | null>(null);

function setUrlInput(value: string) {
  urlInput.value = value;
}

function setInstruction(value: string) {
  instruction.value = value;
}

function setViewport(value: number) {
  selectedViewport.value = value;
}

function onImageInstructionInput(event: Event) {
  const target = event.target as HTMLTextAreaElement | null;
  instruction.value = target?.value ?? '';
}

function submitClone() {
  void runClone();
}

function retryConfig() {
  void loadConfig();
}

function handleRegenerateBlock(block: VisualBlockItem) {
  void onRegenerateBlock(block);
}

function handleAcceptBlock(block: VisualBlockItem) {
  void onAcceptBlock(block);
}

function handleAdjustBlock(block: VisualBlockItem) {
  onAdjustBlock(block);
  void nextTick(() => {
    if (props.kind === 'url') urlFormRef.value?.focusInstruction();
    else instructionRef.value?.focus();
  });
}
</script>

<template>
  <section class="vcp" :data-kind="props.kind" data-role="visual-clone-panel">
    <header class="vcp__head">
      <strong>{{ props.kind === 'image' ? '图片生成页面' : '网址生成页面' }}</strong>
      <span class="vcp__meta">参考内容 → 解析 → SIR 审阅 → 映射 → 视觉 diff → 草稿</span>
      <span v-if="configLoading" class="vcp__meta" role="status" aria-live="polite">正在读取配置…</span>
      <button
        v-if="configError"
        type="button"
        class="vcp__btn"
        data-role="vision-config-retry"
        aria-label="重新读取视觉配置"
        @click="retryConfig"
      >
        重新读取配置
      </button>
    </header>

    <p v-if="configError" class="vcp__error" role="alert" data-role="vision-config-error">
      视觉配置读取失败：{{ configError }}（未读取配置前不会发起上传或生成）
    </p>

    <VisionUploader
      v-if="props.kind === 'image'"
      :config="visionConfig"
      :busy="uploadBusy"
      :error="uploadError"
      :asset="asset"
      :disabled="busy"
      @preview="onReferencePreview"
      @upload="onUpload"
      @retry="onRetryUpload"
    />

    <section v-if="props.kind === 'image'" class="vcp__run" data-role="image-clone-actions">
      <label class="vcp__field">
        <span>补充指令（可选，{{ instruction.length }}/{{ VISUAL_INSTRUCTION_MAX }}）</span>
        <textarea
          ref="instructionRef"
          class="vcp__control vcp__textarea"
          rows="3"
          :maxlength="VISUAL_INSTRUCTION_MAX"
          :value="instruction"
          :disabled="busy"
          data-role="image-instruction-input"
          aria-label="图片复刻补充指令（例如保留哪些区块或如何调整）"
          placeholder="例如：保留顶部导航与卡片区，按钮文案改为「立即体验」"
          @input="onImageInstructionInput"
        />
      </label>
      <div class="vcp__row">
        <button
          type="button"
          class="vcp__btn is-primary"
          :disabled="!canClone"
          data-role="image-clone-submit"
          aria-label="开始图片复刻生成页面"
          @click="submitClone"
        >
          {{ busy ? '生成中…' : runResult ? '重新生成页面' : '开始生成页面' }}
        </button>
        <span v-if="!configLoaded || configError" class="vcp__meta">配置未就绪，暂不可生成。</span>
        <span v-else-if="!asset" class="vcp__meta">请先上传参考图片并勾选外发告知确认。</span>
        <span v-else-if="sirValidationErrors.length" class="vcp__meta" data-role="sir-blocking-hint">
          审阅修改未通过本地校验，修正后才能生成。
        </span>
      </div>
    </section>

    <UrlCloneForm
      v-else
      ref="urlFormRef"
      :config="urlConfig"
      :busy="busy"
      :instruction="instruction"
      :url-value="urlInput"
      :disabled="!configLoaded || Boolean(configError)"
      :has-result="Boolean(runResult)"
      @update:url="setUrlInput"
      @update:instruction="setInstruction"
      @submit="submitClone"
    />

    <CloneProgress
      :kind="props.kind"
      :stages="stages"
      :busy="busy"
      :status-text="statusText"
      :run-id="runId"
      :error="runError"
      :degraded-notice="degradedNotice"
      :can-cancel="canCancel"
      :cancel-busy="cancelBusy"
      :polling="polling"
      :can-retry="canRetryRun"
      @retry="onRetryRun"
      @cancel="onCancelRun"
      @stop-polling="onStopPolling"
    />

    <SirReview
      :sir="sir"
      :blocks="blocks"
      :edits="sirEdits"
      :errors="sirValidationErrors"
      :disabled="busy"
      @update:edits="onUpdateEdits"
      @reset="onResetEdits"
    />

    <SideBySideCompare
      v-if="runResult"
      :kind="props.kind"
      :reference-url="referenceUrl"
      :asset="asset"
      :result="runResult"
      :blocks="blocks"
      :viewport="selectedViewport"
      :viewport-options="viewports"
      :preview-url="previewUrl"
      :busy="busy"
      :draft-id="draftId"
      :apply-unavailable-reason="applyUnavailableReason"
      :can-apply="canApply"
      :can-rollback="canRollback"
      :applied-draft-id="appliedDraftId"
      :apply-notice="applyNotice"
      :executing="executing"
      @update:viewport="setViewport"
      @accept-block="handleAcceptBlock"
      @regenerate-block="handleRegenerateBlock"
      @adjust-block="handleAdjustBlock"
      @apply="onApply"
      @rollback="onRollback"
    />

    <HitlConfirmCard
      :pending="pending"
      :executing="executing"
      :receipt="receipt"
      @approve="onConfirmApprove"
      @reject="onConfirmReject"
      @handoff="onHandoff"
    />
  </section>
</template>

<style scoped>
.vcp {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  color: var(--studio-fg, #0f172a);
}
.vcp__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.vcp__meta {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
  word-break: break-word;
}
.vcp__error {
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--studio-danger, #fecaca);
  background: var(--studio-muted, #fef2f2);
  color: var(--studio-danger, #991b1b);
  word-break: break-word;
}
.vcp__run {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: var(--studio-surface, #fff);
}
.vcp__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--studio-fg-muted, #64748b);
}
.vcp__control {
  width: 100%;
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  padding: 6px 8px;
  font: inherit;
  box-sizing: border-box;
}
.vcp__textarea {
  resize: vertical;
  min-height: 64px;
}
.vcp__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.vcp__btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 12px;
  cursor: pointer;
}
.vcp__btn.is-primary {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: var(--studio-on-primary, #fff);
}
.vcp__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
