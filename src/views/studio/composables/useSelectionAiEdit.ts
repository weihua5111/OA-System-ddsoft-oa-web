/**
 * 选区 AI 编辑组合式（STUDIO-FE-05）：画布选区到 AI 助手的入口状态。
 * 职责：只读当前选区与页面节点，经 selectionEditBridge 带入选区请求，切到左栏 AI 页签并
 * 给出激活反馈；提供只读选区摘要与 patch 高亮矩形投影。不写文档 store、不发 REST、
 * 不操作生成历史。应用与撤销仍沿用 FE-04 工作台经 Action Mesh 的既有通道。
 * 20261228-chenweihua STUDIO-FE-05
 */

import { type ComputedRef, type Ref, computed, ref, watch } from 'vue';
import {
  type PatchHighlightState,
  type PendingSelectionEdit,
  type SelectionEditOutcome,
  clearPatchHighlight,
  isWorkbenchAttached,
  lastSelectionEditOutcome,
  patchHighlight,
  pendingSelectionEdit,
  requestSelectionEdit,
  selectionEditWorkbenchAttached,
  setPatchHighlight
} from '../core/ai/selectionEditBridge';
import {
  type PatchHighlightRect,
  type SelectionSummary,
  buildSelectionSummary,
  computePatchHighlightRects
} from '../core/ai/selectionEditTypes';
import { useDocumentStore, useSelectionStore, useUiStore, useViewportStore } from '../stores';

export interface SelectionAiEditController {
  activationFeedback: Ref<string>;
  selectedCount: ComputedRef<number>;
  selectionSummary: ComputedRef<SelectionSummary>;
  pendingSelectionEdit: ComputedRef<PendingSelectionEdit | null>;
  activeHighlight: ComputedRef<PatchHighlightState | null>;
  highlightRects: ComputedRef<PatchHighlightRect[]>;
  lastSelectionEditOutcome: ComputedRef<SelectionEditOutcome | null>;
  requestForSelection: (hint?: string) => PendingSelectionEdit | null;
  requestPatchHighlight: (nodeIds: readonly string[], source?: string) => PatchHighlightState | null;
  clearPatchPreview: () => boolean;
  dismissFeedback: () => void;
}

export function useSelectionAiEdit(): SelectionAiEditController {
  const document = useDocumentStore();
  const selection = useSelectionStore();
  const ui = useUiStore();
  const viewport = useViewportStore();

  const activationFeedback = ref('');
  const waitingNodeCount = ref(0);

  watch(selectionEditWorkbenchAttached, attached => {
    if (!attached || waitingNodeCount.value === 0) return;
    const count = waitingNodeCount.value;
    waitingNodeCount.value = 0;
    activationFeedback.value = `已切换到「AI 助手」：已带入选区 ${count} 个节点，请输入修改要求。`;
  });

  const selectedCount = computed(() => selection.selectedIds.length);
  const selectedNodes = computed(() => document.getComponentsByIds(selection.selectedIds));
  const selectionSummary = computed(() => buildSelectionSummary(selectedNodes.value, document.orderedComponents));
  const activeHighlight = computed(() => patchHighlight.value);
  const highlightRects = computed<PatchHighlightRect[]>(() => {
    const highlight = patchHighlight.value;
    if (!highlight || highlight.nodeIds.length === 0) return [];
    return computePatchHighlightRects(document.orderedComponents, highlight.nodeIds, viewport.view);
  });

  function dismissFeedback(): void {
    waitingNodeCount.value = 0;
    activationFeedback.value = '';
  }

  function requestForSelection(hint = ''): PendingSelectionEdit | null {
    const ids = selection.selectedIds;
    if (ids.length === 0) {
      activationFeedback.value = '请先选中画布中的节点，再用 AI 修改。';
      return null;
    }
    const request = requestSelectionEdit({ nodeIds: ids, hint });
    if (!request) {
      activationFeedback.value = '当前选区没有可用的节点，请重新选择后再试。';
      return null;
    }
    ui.setLeftTab('ai');
    const count = request.nodeIds.length;
    const attached = isWorkbenchAttached();
    waitingNodeCount.value = attached ? 0 : count;
    activationFeedback.value = attached
      ? `已切换到「AI 助手」：已带入选区 ${count} 个节点，请输入修改要求。`
      : `已切换到「AI 助手」：已带入选区 ${count} 个节点，等待工作台就绪后自动带入。`;
    return request;
  }

  function requestPatchHighlight(nodeIds: readonly string[], source = 'selection-edit'): PatchHighlightState | null {
    return setPatchHighlight(nodeIds, source);
  }

  function clearPatchPreview(): boolean {
    return clearPatchHighlight();
  }

  return {
    activationFeedback,
    selectedCount,
    selectionSummary,
    pendingSelectionEdit,
    activeHighlight,
    highlightRects,
    lastSelectionEditOutcome,
    requestForSelection,
    requestPatchHighlight,
    clearPatchPreview,
    dismissFeedback
  };
}
