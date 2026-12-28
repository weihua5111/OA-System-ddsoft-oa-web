<script setup lang="ts">
/**
 * 差异摘要与确认动作（STUDIO-FE-04）：接受全部 / 逐块应用 / 放弃 / 回退 / 打开生成目标。
 * 所有写操作经父级组合式走 Action Mesh；此处仅展示与派发事件。
 * 20261228-chenweihua STUDIO-FE-04
 */
import { computed } from 'vue';
import type { GenerationDiffPayload, GenerationDraftPayload } from '../../core/ai/generationTypes';
import type { SandboxPreviewModel } from '../../core/ai/previewModel';
import type { AppliedInfo } from './useGenerationWorkbench';

const props = defineProps<{
  diff: GenerationDiffPayload | null;
  draft: GenerationDraftPayload | null;
  previewModel: SandboxPreviewModel;
  selectedCount: number;
  totalBlocks: number;
  canApplyDraft: boolean;
  canApplyPartial: boolean;
  busy: boolean;
  executing: boolean;
  appliedDraftId: string;
  canRollback: boolean;
  appliedInfo: AppliedInfo | null;
  targetPath: string;
}>();

defineEmits<{
  (e: 'apply'): void;
  (e: 'applyPartial'): void;
  (e: 'discard'): void;
  (e: 'rollback'): void;
  (e: 'openTarget'): void;
  (e: 'selectAll'): void;
  (e: 'clearSelection'): void;
}>();

const modeLabel = computed(() => {
  const mode = props.diff?.summary.mode ?? String(props.draft?.preview?.mode ?? '');
  if (mode === 'patch') return '元素级补丁（patch）';
  if (mode === 'replace') return '整页替换（replace）';
  if (mode === 'merge') return '合并（merge）';
  return '未提供 diff';
});

const changesCount = computed(() => {
  const changes = props.draft?.preview?.changes;
  return Array.isArray(changes) ? changes.length : 0;
});

const partialSupported = computed(
  () => props.draft?.targetType === 'PAGE_PATCH' && props.previewModel.partialSupported
);
const partialReason = computed(() => {
  if (!props.draft) return '';
  if (props.draft.targetType !== 'PAGE_PATCH') {
    return (
      props.previewModel.partialReason ||
      '新建目标（NEW_PAGE / NEW_PROJECT）不支持逐块应用：请先整体确认应用草稿，再在页面上按节点 Patch。'
    );
  }
  return props.previewModel.partialReason;
});

const addedIds = computed(() => (props.diff?.added ?? []).slice(0, 8));
const updatedIds = computed(() => (props.diff?.updated ?? []).slice(0, 8));
const removedIds = computed(() => (props.diff?.removed ?? []).slice(0, 8));
</script>

<template>
  <section
    v-if="props.draft || props.diff || props.appliedDraftId || props.appliedInfo"
    class="wb-diff"
    data-role="diff-actions"
  >
    <template v-if="props.draft || props.diff">
      <header class="wb-diff__head">
        <strong>差异与确认</strong>
        <span class="wb-diff__meta">{{ modeLabel }}</span>
      </header>

      <div v-if="props.diff" class="wb-diff__summary">
        <span class="wb-diff__stat is-added">新增 {{ props.diff.summary.added }}</span>
        <span class="wb-diff__stat is-updated">更新 {{ props.diff.summary.updated }}</span>
        <span class="wb-diff__stat is-removed">删除 {{ props.diff.summary.removed }}</span>
        <span class="wb-diff__meta">
          变更后节点 {{ props.diff.summary.nodeCount }} · 原有节点 {{ props.diff.summary.existingNodeCount }}
        </span>
      </div>
      <p v-else class="wb-diff__meta">草稿已就绪，本次预览共 {{ changesCount }} 条变更记录。</p>

      <ul v-if="addedIds.length" class="wb-diff__ids">
        <li>
          <span class="wb-diff__meta">新增：</span>
          {{ addedIds.join('、') }}
        </li>
      </ul>
      <ul v-if="updatedIds.length" class="wb-diff__ids">
        <li>
          <span class="wb-diff__meta">更新：</span>
          {{ updatedIds.join('、') }}
        </li>
      </ul>
      <ul v-if="removedIds.length" class="wb-diff__ids">
        <li>
          <span class="wb-diff__meta">删除：</span>
          {{ removedIds.join('、') }}
        </li>
      </ul>

      <div v-if="partialSupported" class="wb-diff__select">
        <button type="button" class="wb-btn is-link" :disabled="props.executing" @click="$emit('selectAll')">
          全选区块
        </button>
        <button type="button" class="wb-btn is-link" :disabled="props.executing" @click="$emit('clearSelection')">
          清空选择
        </button>
        <span class="wb-diff__meta">已选 {{ props.selectedCount }}/{{ props.totalBlocks }}</span>
      </div>
      <p v-if="props.draft && partialReason" class="wb-diff__reason" data-role="partial-reason">{{ partialReason }}</p>

      <div class="wb-diff__actions">
        <button
          type="button"
          class="wb-btn is-primary"
          :disabled="!props.canApplyDraft"
          data-role="apply-all"
          @click="$emit('apply')"
        >
          确认应用（接受全部）
        </button>
        <button
          type="button"
          class="wb-btn"
          :disabled="!props.canApplyPartial"
          data-role="apply-partial"
          @click="$emit('applyPartial')"
        >
          应用所选区块（{{ props.selectedCount }}/{{ props.totalBlocks }}）
        </button>
        <button
          type="button"
          class="wb-btn"
          :disabled="props.busy || props.executing"
          data-role="discard"
          @click="$emit('discard')"
        >
          放弃
        </button>
      </div>
    </template>

    <div v-if="props.appliedDraftId" class="wb-diff__applied">
      <button
        type="button"
        class="wb-btn"
        :disabled="!props.canRollback"
        data-role="rollback"
        @click="$emit('rollback')"
      >
        回退本次应用（草稿 {{ props.appliedDraftId }}）
      </button>
      <span v-if="props.appliedInfo" class="wb-diff__meta">{{ props.appliedInfo.message }}</span>
    </div>

    <div v-if="props.appliedInfo && props.targetPath" class="wb-diff__applied">
      <button type="button" class="wb-btn" data-role="open-target" @click="$emit('openTarget')">打开生成目标</button>
      <span class="wb-diff__meta">{{ props.targetPath }}</span>
    </div>
    <p v-if="props.appliedInfo && props.appliedInfo.targetType !== 'PAGE_PATCH'" class="wb-diff__meta">
      新建项目/页面应用后不会自动切换当前编辑器画布，请从上方「打开生成目标」或项目列表进入。
    </p>
  </section>
</template>

<style scoped>
.wb-diff {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.wb-diff__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.wb-diff__meta {
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
}
.wb-diff__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.wb-diff__stat {
  border-radius: 4px;
  padding: 1px 6px;
  font-size: 11px;
}
.wb-diff__stat.is-added {
  background: #dcfce7;
  color: #166534;
}
.wb-diff__stat.is-updated {
  background: #dbeafe;
  color: #1e40af;
}
.wb-diff__stat.is-removed {
  background: #fee2e2;
  color: #991b1b;
}
.wb-diff__ids {
  margin: 0;
  padding-left: 16px;
}
.wb-diff__select {
  display: flex;
  align-items: center;
  gap: 8px;
}
.wb-diff__reason {
  margin: 0;
  color: #b45309;
  font-size: 11px;
}
.wb-diff__actions,
.wb-diff__applied {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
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
.wb-btn.is-link {
  border: none;
  background: transparent;
  color: rgb(var(--primary-color));
  padding: 2px 4px;
}
.wb-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
