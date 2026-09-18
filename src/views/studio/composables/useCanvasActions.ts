/**
 * 20260918-chenweihua
 * 画布动作：切画布清选中、新建/重命名/重排（文档 17 N1）。
 *
 * 依赖：stores/document|selection|guides
 * 被依赖：StructureNavigator
 * 约束：画布级操作不进撤销栈；切画布必须清选中与参考线选中/transient。
 */

import { computed } from 'vue';
import type { Ref } from 'vue';
import { useDocumentStore, useGuidesStore, useSelectionStore } from '../stores';
import type { StudioCanvas } from '../types';

export interface UseCanvasActionsReturn {
  canvases: Ref<StudioCanvas[]>;
  currentCanvasId: Ref<string>;
  switchCanvas: (canvasId: string) => void;
  createCanvas: (name?: string) => string | null;
  renameCanvas: (canvasId: string, name: string) => boolean;
  reorderCanvases: (orderedIds: string[]) => boolean;
}

export function useCanvasActions(): UseCanvasActionsReturn {
  const document = useDocumentStore();
  const selection = useSelectionStore();
  const guides = useGuidesStore();

  const canvases = computed(() => document.canvasList);
  const currentCanvasId = computed(() => document.doc?.currentCanvasId ?? '');

  function clearUiState() {
    selection.clear();
    guides.clearSelection();
    guides.setTransient(null);
  }

  function switchCanvas(canvasId: string) {
    if (!document.doc || document.doc.currentCanvasId === canvasId) return;
    document.setCurrentCanvas(canvasId);
    clearUiState();
  }

  function createCanvas(name?: string): string | null {
    const id = document.addCanvas(name);
    if (id) clearUiState();
    return id;
  }

  function renameCanvas(canvasId: string, name: string): boolean {
    return document.renameCanvas(canvasId, name);
  }

  function reorderCanvases(orderedIds: string[]): boolean {
    return document.reorderCanvases(orderedIds);
  }

  return {
    canvases,
    currentCanvasId,
    switchCanvas,
    createCanvas,
    renameCanvas,
    reorderCanvases
  };
}
