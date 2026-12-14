/**
 * 20260918-chenweihua
 * 图层树动作：选中联动、显隐/锁定、重命名、新建 Frame、扁平拖拽（文档 17 N2 / M7）。
 * 20260922-chenweihua：多选时显隐/锁定作用于整批选中（P1-T26-11 / §7.5 7.28）。
 *
 * 依赖：core/layerTree、materials、stores
 * 被依赖：navigator/LayerTree
 * 约束：拖拽只用 vuedraggable（Sortable）；不碰 es-drager / pragmatic。
 */

import { computed, nextTick, ref } from 'vue';
import type { Ref } from 'vue';
import { buildLayerRows } from '../core/layerTree';
import type { LayerRow } from '../core/layerTree';
import { resolveLayerToggleIds } from '../core/layerBatch';
import { clampFrameSide } from '../core/framePresets';
import { getMaterial, materialTypeLabel } from '../materials';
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
  createFrame: (sizeOverride?: { width: number; height: number; name?: string }) => string | null;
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
      // 与图层显示同口径：无名节点按素材中文名参与搜索；type 原名仍可命中（如搜 rect）
      const name = ((row.node.name || '').trim() || materialTypeLabel(row.node.type)).toLowerCase();
      return name.includes(q) || row.node.type.toLowerCase().includes(q);
    });
  });

  function selectRow(id: string, additive = false) {
    selection.select(id, additive);
  }

  /**
   * 点行上的眼/锁：若该行已在多选集内，整批改；否则只改本行。
   * 目标态取被点行当前值的反相，保证一次点击语义清晰。20260922-chenweihua
   */
  function idsForBatchToggle(id: string): string[] {
    return resolveLayerToggleIds(id, selection.selectedIds, i => selection.selectedSet.has(i));
  }

  function toggleHidden(id: string) {
    const page = document.currentPage;
    const node = page?.components.find(item => item.id === id);
    if (!node) return;
    document.setHidden(idsForBatchToggle(id), !node.hidden);
  }

  function toggleLocked(id: string) {
    const page = document.currentPage;
    const node = page?.components.find(item => item.id === id);
    if (!node) return;
    document.setLocked(idsForBatchToggle(id), !node.locked);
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

  /**
   * 当前页中心放一个 Frame。
   * 可传入设备预设尺寸（P1-T26-12）；未传则用素材默认。
   * 20260922-chenweihua
   */
  function createFrame(sizeOverride?: { width: number; height: number; name?: string }): string | null {
    const material = getMaterial('layout.frame');
    const doc = document.doc;
    if (!material || !doc || !document.currentPage) return null;
    const size = sizeOverride
      ? { width: clampFrameSide(sizeOverride.width), height: clampFrameSide(sizeOverride.height) }
      : material.defaultSize;
    const left = Math.max(0, Math.round((doc.width - size.width) / 2));
    const top = Math.max(0, Math.round((doc.height - size.height) / 2));
    const node = material.create(left, top);
    if (sizeOverride) {
      node.width = size.width;
      node.height = size.height;
      if (sizeOverride.name) node.name = sizeOverride.name;
    }
    if (!document.addComponent(node)) return null;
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
