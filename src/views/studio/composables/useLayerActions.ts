/**
 * 20260918-chenweihua
 * 图层树动作：选中联动、显隐/锁定、重命名、新建 Frame、扁平拖拽（文档 17 N2 / M7）。
 *
 * 依赖：core/layerTree、materials、stores
 * 被依赖：navigator/LayerTree
 * 约束：拖拽只用 vuedraggable（Sortable）；不碰 es-drager / pragmatic。
 */

import { computed, nextTick, ref } from 'vue';
import type { Ref } from 'vue';
import { buildLayerRows } from '../core/layerTree';
import type { LayerRow } from '../core/layerTree';
import { getMaterial } from '../materials';
import { useDocumentStore, useSelectionStore } from '../stores';

export interface UseLayerActionsReturn {
  rows: Ref<LayerRow[]>;
  selectedSet: Ref<Set<string>>;
  search: Ref<string>;
  filteredRows: Ref<LayerRow[]>;
  selectRow: (id: string, additive?: boolean) => void;
  toggleHidden: (id: string) => void;
  toggleLocked: (id: string) => void;
  renameLayer: (id: string, name: string) => boolean;
  createFrame: () => string | null;
  applyDragOrder: (orderedIds: string[], movedId: string, nestIntoPrev?: boolean) => boolean;
  scrollRowIntoView: (id: string) => void;
}

export function useLayerActions(): UseLayerActionsReturn {
  const document = useDocumentStore();
  const selection = useSelectionStore();
  const search = ref('');

  const rows = computed(() => {
    // 依赖 version：shallowRef 文档内就地改 components 后须靠 version 重算树
    const version = document.version;
    const page = document.currentPage;
    if (!page || version < 0) return [] as LayerRow[];
    return buildLayerRows(page.components);
  });

  const selectedSet = computed(() => selection.selectedSet);

  const filteredRows = computed(() => {
    const q = search.value.trim().toLowerCase();
    if (!q) return rows.value;
    return rows.value.filter(row => {
      const name = (row.node.name || row.node.type).toLowerCase();
      return name.includes(q) || row.node.type.toLowerCase().includes(q);
    });
  });

  function selectRow(id: string, additive = false) {
    selection.select(id, additive);
  }

  function toggleHidden(id: string) {
    const page = document.currentPage;
    const node = page?.components.find(item => item.id === id);
    if (!node) return;
    document.setHidden([id], !node.hidden);
  }

  function toggleLocked(id: string) {
    const page = document.currentPage;
    const node = page?.components.find(item => item.id === id);
    if (!node) return;
    document.setLocked([id], !node.locked);
  }

  function renameLayer(id: string, name: string): boolean {
    const next = name.trim();
    if (!next) return false;
    const page = document.currentPage;
    const node = page?.components.find(item => item.id === id);
    if (!node || node.name === next) return false;
    document.setNodeField([id], { name: next });
    return true;
  }

  /** 当前页中心放一个默认 Frame，选中并滚入视野 */
  function createFrame(): string | null {
    const material = getMaterial('layout.frame');
    const doc = document.doc;
    if (!material || !doc || !document.currentPage) return null;
    const size = material.defaultSize;
    const left = Math.max(0, Math.round((doc.width - size.width) / 2));
    const top = Math.max(0, Math.round((doc.height - size.height) / 2));
    const node = material.create(left, top);
    document.addComponent(node);
    selection.select(node.id);
    nextTick(() => scrollRowIntoView(node.id)).catch(() => undefined);
    return node.id;
  }

  function applyDragOrder(orderedIds: string[], movedId: string, nestIntoPrev = false): boolean {
    return document.applyLayerFlatOrder(orderedIds, movedId, nestIntoPrev);
  }

  function scrollRowIntoView(id: string) {
    globalThis.document.getElementById(`studio-layer-${id}`)?.scrollIntoView({ block: 'nearest' });
  }

  return {
    rows,
    selectedSet,
    search,
    filteredRows,
    selectRow,
    toggleHidden,
    toggleLocked,
    renameLayer,
    createFrame,
    applyDragOrder,
    scrollRowIntoView
  };
}
