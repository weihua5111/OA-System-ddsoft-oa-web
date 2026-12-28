<script setup lang="ts">
/**
 * AI 生成工作台容器（STUDIO-FE-04）：组合起点表单 / 计划卡 / 流式进度 / 沙箱预览 / 差异动作 /
 * HITL 确认卡 / 文案辅助 / 生成历史。
 * 状态与写入全部在 useGenerationWorkbench 内收敛（写操作经 Action Mesh）。
 * 20261228-chenweihua STUDIO-FE-04
 * 20261228-chenweihua STUDIO-FE-06：接入低置信度转人工提示与回执转人工入口。
 * 20261228-chenweihua STUDIO-FE-05：挂载接线 selectionEditBridge（工作台就绪标记、消费选区编辑请求、预填 prompt）。
 */
import { computed, onActivated, onMounted, onUnmounted, ref, watch } from 'vue';
import type { WorkbenchMode } from '../../core/ai/workbenchPresets';
import { consumeSelectionEdit, markWorkbenchAttached, pendingSelectionEdit } from '../../core/ai/selectionEditBridge';
import { useGenerationWorkbench } from './useGenerationWorkbench';
import WorkbenchStartForm from './WorkbenchStartForm.vue';
import VisualClonePanel from './vision/VisualClonePanel.vue';
import PlanCard from './PlanCard.vue';
import GenerationProgress from './GenerationProgress.vue';
import SandboxPreview from './SandboxPreview.vue';
import DiffActions from './DiffActions.vue';
import HitlConfirmCard from './HitlConfirmCard.vue';
import CopywritingPanel from './CopywritingPanel.vue';
import GenerationHistory from './GenerationHistory.vue';

const wb = useGenerationWorkbench();
const {
  models,
  modelsLoading,
  modelsError,
  modelKey,
  mode,
  prompt,
  projectName,
  projectType,
  templateId,
  blockId,
  sessionId,
  sessionTurn,
  projectOptions,
  pageOptions,
  selectedProjectId,
  unavailable,
  modeHint,
  projectId,
  workingPage,
  busy,
  plan,
  deltaText,
  validations,
  validationOk,
  repairs,
  diff,
  draft,
  runError,
  usage,
  runId,
  runStatus,
  diagnostics,
  sir,
  visualDiffs,
  budgetNotice,
  maxOutputTokens,
  stageText,
  errorText,
  stageSteps,
  runFailureReasonText,
  previewModel,
  selectedPreviewPageKey,
  previewBlocks,
  selectedBlockIds,
  selectedBlocksCount,
  lowConfidence,
  lowConfidenceNotice,
  canApplyDraft,
  canApplyPartial,
  canRollback,
  appliedDraftId,
  appliedInfo,
  targetPath,
  lastReceipt,
  pending,
  executing,
  copyPrompt,
  copyBusy,
  copyError,
  copyCandidates,
  selectedCopy,
  canApplyCopy,
  copyTargetHint,
  historyRuns,
  historyLoading,
  historyError,
  historyNotice,
  historyDetail,
  historyDetailRunId,
  historyDetailLoading,
  reloadModels,
  refreshProjectOptions,
  refreshPageOptions,
  onGenerate,
  onStop,
  onDiscard,
  onRegenerate,
  onNewSession,
  onRefreshPage,
  toggleBlock,
  selectAllBlocks,
  clearBlockSelection,
  onApply,
  onApplyPartial,
  onRollback,
  onConfirmApprove,
  onConfirmReject,
  onGenerateCopy,
  onStopCopy,
  onDiscardCopy,
  onApplyCopy,
  loadHistory,
  onHistoryDetail,
  onHistoryRetry,
  onOpenGeneratedTarget,
  onHandoffToManual,
  historyFailureReason,
  applySelectionEditRequest
} = wb;

const historyRows = computed(() => historyRuns.value.map(run => ({ run, reason: historyFailureReason(run) })));

// STUDIO-FE-09：视觉复刻入口（图片 / 网址）与文本生成模式互斥；默认空字符串保持既有工作台 DOM 不变
const visualKind = ref<'' | 'image' | 'url'>('');

function useExample(text: string) {
  prompt.value = text;
}

function onSelectTextMode(value: WorkbenchMode) {
  visualKind.value = '';
  mode.value = value;
}

function onSelectVisual(value: 'image' | 'url') {
  visualKind.value = value;
}

watch(
  projectId,
  id => {
    if (id && !selectedProjectId.value) selectedProjectId.value = id;
  },
  { immediate: true }
);

watch([mode, selectedProjectId], () => {
  if (mode.value === 'CREATE_PAGE') void refreshPageOptions(selectedProjectId.value || projectId.value);
});

function focusPromptInput(): void {
  if (typeof document === 'undefined') return;
  const input = document.querySelector<HTMLElement>('[data-role="prompt-input"]');
  if (input && typeof input.focus === 'function') input.focus();
}

function consumePendingSelectionEdit(): void {
  const selectionRequest = consumeSelectionEdit();
  if (!selectionRequest) return;
  applySelectionEditRequest(selectionRequest);
  if (!selectionRequest.hint) focusPromptInput();
}

watch(pendingSelectionEdit, selectionPending => {
  if (selectionPending) consumePendingSelectionEdit();
});

onMounted(() => {
  markWorkbenchAttached(true);
  consumePendingSelectionEdit();
  void reloadModels();
  void refreshProjectOptions();
  void refreshPageOptions(selectedProjectId.value || projectId.value);
  void loadHistory();
});

onActivated(() => {
  markWorkbenchAttached(true);
  consumePendingSelectionEdit();
});

onUnmounted(() => {
  markWorkbenchAttached(false);
});

// 仅暴露父级（AIAssistantPanel 的模板 ref）所需方法；状态与其余动作留在组件内部
defineExpose({ reloadModels });
</script>

<template>
  <div class="studio-ai" data-role="generation-workbench">
    <header class="studio-ai__head">
      <strong>AI 生成工作台</strong>
      <span class="studio-ai__meta">SSE v2 · 沙箱预览只读不落库</span>
    </header>

    <WorkbenchStartForm
      :mode="mode"
      :models="models"
      :models-loading="modelsLoading"
      :models-error="modelsError"
      :model-key="modelKey"
      :prompt="prompt"
      :project-name="projectName"
      :project-type="projectType"
      :template-id="templateId"
      :block-id="blockId"
      :project-options="projectOptions"
      :page-options="pageOptions"
      :selected-project-id="selectedProjectId"
      :current-project-id="projectId"
      :current-page-name="workingPage?.name ?? ''"
      :session-id="sessionId"
      :session-turn="sessionTurn"
      :busy="busy"
      :unavailable="unavailable"
      :mode-hint="modeHint"
      :visual-kind="visualKind"
      @update:mode="onSelectTextMode"
      @update:model-key="modelKey = $event"
      @update:prompt="prompt = $event"
      @update:project-name="projectName = $event"
      @update:project-type="projectType = $event"
      @update:template-id="templateId = $event"
      @update:block-id="blockId = $event"
      @update:selected-project-id="selectedProjectId = $event"
      @generate="onGenerate"
      @stop="onStop"
      @new-session="onNewSession"
      @use-example="useExample"
      @select-visual="onSelectVisual"
      @retry-models="reloadModels"
    />

    <VisualClonePanel
      v-if="visualKind === 'image'"
      key="image"
      kind="image"
      :project-id="projectId"
      :page-id="workingPage?.id ?? ''"
    />
    <VisualClonePanel
      v-else-if="visualKind === 'url'"
      key="url"
      kind="url"
      :project-id="projectId"
      :page-id="workingPage?.id ?? ''"
    />

    <template v-else>
      <p v-if="errorText" class="studio-ai__error" data-role="workbench-error">{{ errorText }}</p>

      <PlanCard :plan="plan" :busy="busy" @regenerate="onRegenerate" />

      <GenerationProgress
        :busy="busy"
        :stage-text="stageText"
        :steps="stageSteps"
        :delta-text="deltaText"
        :validation-ok="validationOk"
        :validation-errors="validations"
        :repairs="repairs"
        :sir="sir"
        :visual-diffs="visualDiffs"
        :usage="usage"
        :run-id="runId"
        :run-status="runStatus"
        :diagnostics="diagnostics"
        :max-output-tokens="maxOutputTokens"
        :budget-notice="budgetNotice"
        @stop="onStop"
      />

      <section
        v-if="lowConfidence"
        class="wb-handoff"
        data-role="low-confidence-handoff"
        role="status"
        aria-live="polite"
      >
        <strong>低置信度已转人工</strong>
        <p class="wb-handoff__text">{{ lowConfidenceNotice }}</p>
        <button
          type="button"
          class="wb-btn"
          data-role="low-confidence-manual"
          aria-label="前往传统编辑器手动处理"
          @click="onHandoffToManual"
        >
          前往传统编辑器
        </button>
      </section>

      <section v-if="runError" class="wb-error" data-role="run-error">
        <header class="wb-error__head">
          <strong>生成失败</strong>
          <span class="studio-ai__meta">{{ runError.code }}</span>
        </header>
        <p class="wb-error__message">{{ runFailureReasonText }}</p>
        <p v-if="runError.message" class="studio-ai__meta">
          服务端信息：{{ runError.message }}（retryable {{ runError.retryable ? '是' : '否' }}）
        </p>
        <div class="wb-error__actions">
          <button
            type="button"
            class="wb-btn is-primary"
            :disabled="busy"
            data-role="retry-generate"
            @click="onGenerate"
          >
            重试
          </button>
          <button
            v-if="runError.category === 'conflict'"
            type="button"
            class="wb-btn"
            :disabled="busy"
            @click="onRefreshPage"
          >
            刷新当前页面
          </button>
        </div>
      </section>

      <SandboxPreview
        :model="previewModel"
        :active-page-key="selectedPreviewPageKey"
        :selected-block-ids="selectedBlockIds"
        @update:active-page-key="selectedPreviewPageKey = $event"
        @toggle-block="toggleBlock"
      />

      <DiffActions
        :diff="diff"
        :draft="draft"
        :preview-model="previewModel"
        :selected-count="selectedBlocksCount"
        :total-blocks="previewBlocks.length"
        :can-apply-draft="canApplyDraft"
        :can-apply-partial="canApplyPartial"
        :busy="busy"
        :executing="executing"
        :applied-draft-id="appliedDraftId"
        :can-rollback="canRollback"
        :applied-info="appliedInfo"
        :target-path="targetPath"
        @apply="onApply"
        @apply-partial="onApplyPartial"
        @discard="onDiscard"
        @rollback="onRollback()"
        @open-target="onOpenGeneratedTarget"
        @select-all="selectAllBlocks"
        @clear-selection="clearBlockSelection"
      />

      <HitlConfirmCard
        :pending="pending"
        :executing="executing"
        :receipt="lastReceipt"
        @approve="onConfirmApprove"
        @reject="onConfirmReject"
        @handoff="onHandoffToManual"
      />

      <p v-if="stageText" class="studio-ai__stage" data-role="stage-text">{{ stageText }}</p>

      <CopywritingPanel
        :prompt="copyPrompt"
        :busy="copyBusy"
        :error="copyError"
        :candidates="copyCandidates"
        :selected-index="selectedCopy"
        :can-apply="canApplyCopy"
        :target-hint="copyTargetHint"
        @update:prompt="copyPrompt = $event"
        @update:selected-index="selectedCopy = $event"
        @generate="onGenerateCopy"
        @stop="onStopCopy"
        @discard="onDiscardCopy"
        @apply="onApplyCopy"
      />

      <GenerationHistory
        :rows="historyRows"
        :loading="historyLoading"
        :error="historyError"
        :notice="historyNotice"
        :detail="historyDetail"
        :detail-run-id="historyDetailRunId"
        :detail-loading="historyDetailLoading"
        :busy="busy"
        @refresh="loadHistory"
        @detail="onHistoryDetail"
        @retry="onHistoryRetry"
      />
    </template>
  </div>
</template>

<style scoped>
.studio-ai {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px 10px 16px;
  min-height: 0;
  font-size: 12px;
}
.studio-ai__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.studio-ai__meta {
  margin: 0;
  font-size: 11px;
  color: var(--studio-fg-muted, #64748b);
}
.studio-ai__error {
  margin: 0;
  font-size: 12px;
  color: #dc2626;
}
.studio-ai__stage {
  margin: 0;
  font-size: 12px;
  color: var(--studio-fg-muted, #64748b);
}
.wb-handoff {
  border: 1px solid #fcd34d;
  background: #fffbeb;
  color: #92400e;
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}
.wb-handoff__text {
  margin: 0;
}
.wb-error {
  border: 1px solid #fecaca;
  background: #fef2f2;
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}
.wb-error__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: #991b1b;
}
.wb-error__message {
  margin: 0;
  color: #7f1d1d;
}
.wb-error__actions {
  display: flex;
  gap: 8px;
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
