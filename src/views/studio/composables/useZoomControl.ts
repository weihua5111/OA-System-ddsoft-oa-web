/**
 * 20260918-chenweihua
 * 缩放交互：输入 / 滚轮 / 预设菜单（文档 16 附录 C SB-03：顶栏与底栏同壳）。
 *
 * 依赖：stores/viewport|document|selection、core/zoom*、useFloatingMenu、core/arrange
 * 被依赖：components/ZoomControl.vue
 */

import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { storeToRefs } from 'pinia';
import { unionRect } from '../core/arrange';
import { ZOOM_PERCENT_WHEEL_STEP, ZOOM_PERCENT_WHEEL_STEP_FAST } from '../core/constants';
import { clampZoomPercent, parseZoomPercentInput } from '../core/zoomPercent';
import { ZOOM_MENU_ITEMS } from '../core/zoomPresets';
import type { ZoomPreset } from '../core/zoomPresets';
import { useDocumentStore, usePrefsStore, useSelectionStore, useViewportStore } from '../stores';
import { useFloatingMenu, useMenuRoaming } from './useFloatingMenu';

export interface UseZoomControlOptions {
  /** 浮层菜单 id，顶栏/底栏各一份避免 activedescendant 撞车 */
  menuId: string;
  /** 菜单相对锚点对齐 */
  align?: 'start' | 'end';
}

export interface UseZoomControlReturn {
  zoomPercent: Ref<number>;
  draft: Ref<string>;
  menuOpen: Ref<boolean>;
  btnRef: Ref<HTMLButtonElement | null>;
  panelRef: Ref<HTMLElement | null>;
  activeIndex: Ref<number>;
  activeDescendant: Ref<string | undefined>;
  panelStyle: Ref<Record<string, string>>;
  resolvedTheme: Ref<string>;
  menuItems: typeof ZOOM_MENU_ITEMS;
  itemDisabled: (item: ZoomPreset) => boolean;
  onFocus: () => void;
  onBlur: () => void;
  onKeydown: (event: KeyboardEvent) => void;
  onWheel: (event: WheelEvent) => void;
  onDblClick: () => void;
  resetView: () => void;
  toggleMenu: () => void;
  runItem: (item: ZoomPreset | undefined) => void;
  onPanelKeydown: (event: KeyboardEvent) => void;
  isSepBefore: (id: string) => boolean;
}

export function useZoomControl(options: UseZoomControlOptions): UseZoomControlReturn {
  const { menuId, align = 'end' } = options;
  const viewport = useViewportStore();
  const documentStore = useDocumentStore();
  const selection = useSelectionStore();
  const prefs = usePrefsStore();
  const { zoomPercent, canZoomIn, canZoomOut } = storeToRefs(viewport);
  const { resolvedTheme } = storeToRefs(prefs);

  const draft = ref(String(zoomPercent.value));
  const editing = ref(false);
  const menuOpen = ref(false);
  const btnRef = ref<HTMLButtonElement | null>(null);
  const panelRef = ref<HTMLElement | null>(null);
  const activeIndex = ref(0);

  const hasSelection = computed(() => selection.selectedIds.length > 0);
  const menuCount = computed(() => ZOOM_MENU_ITEMS.length);
  const activeDescendant = computed(() => (menuOpen.value ? `${menuId}-${activeIndex.value}` : undefined));

  const { panelStyle, close: closeMenu } = useFloatingMenu({
    open: menuOpen,
    anchorRef: btnRef,
    panelRef,
    align,
    focusOnOpen: true
  });

  function itemDisabled(item: ZoomPreset): boolean {
    if (item.action === 'zoom-in') return !canZoomIn.value;
    if (item.action === 'zoom-out') return !canZoomOut.value;
    if (item.action === 'fit-selection') return !hasSelection.value;
    return false;
  }

  const { onPanelKeydown } = useMenuRoaming({
    open: menuOpen,
    count: menuCount,
    activeIndex,
    isDisabled: index => itemDisabled(ZOOM_MENU_ITEMS[index]),
    onSelect: index => runItem(ZOOM_MENU_ITEMS[index]),
    panelRef,
    itemIdPrefix: menuId
  });

  watch(zoomPercent, value => {
    if (!editing.value) draft.value = String(value);
  });

  function commitDraft() {
    editing.value = false;
    const next = parseZoomPercentInput(draft.value);
    if (next === null) {
      draft.value = String(zoomPercent.value);
      return;
    }
    draft.value = String(next);
    if (next !== zoomPercent.value) viewport.setZoomPercent(next);
  }

  function onFocus() {
    editing.value = true;
  }

  function onBlur() {
    commitDraft();
  }

  function nudge(delta: number) {
    const base = editing.value ? Number(draft.value) || zoomPercent.value : zoomPercent.value;
    const next = clampZoomPercent(base + delta);
    draft.value = String(next);
    viewport.setZoomPercent(next);
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.code === 'Enter') {
      event.preventDefault();
      (event.target as HTMLInputElement).blur();
      return;
    }
    if (event.code === 'Escape') {
      event.preventDefault();
      draft.value = String(zoomPercent.value);
      editing.value = false;
      (event.target as HTMLInputElement).blur();
      return;
    }
    if (event.code === 'ArrowUp') {
      event.preventDefault();
      nudge(event.shiftKey ? ZOOM_PERCENT_WHEEL_STEP_FAST : ZOOM_PERCENT_WHEEL_STEP);
      return;
    }
    if (event.code === 'ArrowDown') {
      event.preventDefault();
      nudge(-(event.shiftKey ? ZOOM_PERCENT_WHEEL_STEP_FAST : ZOOM_PERCENT_WHEEL_STEP));
    }
  }

  function onWheel(event: WheelEvent) {
    const step = event.shiftKey ? ZOOM_PERCENT_WHEEL_STEP_FAST : ZOOM_PERCENT_WHEEL_STEP;
    nudge(event.deltaY < 0 ? step : -step);
  }

  function onDblClick() {
    draft.value = '100';
    viewport.setZoomPercent(100);
    editing.value = false;
  }

  /**
   * 恢复视图：100% + 画布居中（底栏「恢复」按钮）。
   * 输入框可能停在编辑态，先把草稿与编辑态一并归位再交给 store；
   * store 侧走 rAF 落盘，草稿若等 watch 回填会有一帧旧值闪动。
   * 20261002-chenweihua
   */
  function resetView() {
    editing.value = false;
    draft.value = '100';
    viewport.zoomReset();
  }

  function toggleMenu() {
    menuOpen.value = !menuOpen.value;
  }

  function canvasSize() {
    const canvas = documentStore.currentCanvas;
    return {
      width: canvas?.width ?? documentStore.doc?.width ?? 0,
      height: canvas?.height ?? documentStore.doc?.height ?? 0
    };
  }

  function fitSelection() {
    const ids = new Set(selection.selectedIds);
    if (ids.size === 0) return;
    const boxes = documentStore.orderedComponents
      .filter(node => ids.has(node.id))
      .map(node => ({ left: node.left, top: node.top, width: node.width, height: node.height }));
    if (boxes.length === 0) return;
    const bounds = unionRect(boxes);
    if (!bounds) return;
    viewport.fitToRect(bounds);
  }

  function runItem(item: ZoomPreset | undefined) {
    if (!item || itemDisabled(item)) return;
    if (item.action === 'zoom-in') {
      viewport.zoomStep(1);
    } else if (item.action === 'zoom-out') {
      viewport.zoomStep(-1);
    } else if (item.action === 'fit-canvas') {
      viewport.fitToCanvas(canvasSize());
    } else if (item.action === 'fit-selection') {
      fitSelection();
    } else if (item.percent !== null && item.percent !== undefined) {
      viewport.setZoomPercent(item.percent);
      draft.value = String(item.percent);
    }
    closeMenu();
  }

  function isSepBefore(id: string): boolean {
    return id === '50' || id === 'fit-canvas';
  }

  return {
    zoomPercent,
    draft,
    menuOpen,
    btnRef,
    panelRef,
    activeIndex,
    activeDescendant,
    panelStyle,
    resolvedTheme,
    menuItems: ZOOM_MENU_ITEMS,
    itemDisabled,
    onFocus,
    onBlur,
    onKeydown,
    onWheel,
    onDblClick,
    resetView,
    toggleMenu,
    runItem,
    onPanelKeydown,
    isSepBefore
  };
}
