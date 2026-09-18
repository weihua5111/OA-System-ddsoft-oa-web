<script setup lang="ts">
/**
 * 底栏缩放：可输入、方向键/滚轮增减、预设菜单（放大缩小 / 档位 / 适应）。
 *
 * 依赖：stores/viewport|document|selection、core/zoomPresets|zoomPercent|constants、useFloatingMenu、core/arrange
 * 被依赖：editor/index.vue
 * 20260918-chenweihua
 */

import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { unionRect } from '../core/arrange';
import { ZOOM_PERCENT_WHEEL_STEP, ZOOM_PERCENT_WHEEL_STEP_FAST } from '../core/constants';
import { clampZoomPercent, parseZoomPercentInput } from '../core/zoomPercent';
import { ZOOM_MENU_ITEMS } from '../core/zoomPresets';
import type { ZoomPreset } from '../core/zoomPresets';
import { useFloatingMenu, useMenuRoaming } from '../composables/useFloatingMenu';
import { useDocumentStore, usePrefsStore, useSelectionStore, useViewportStore } from '../stores';

defineOptions({ name: 'StudioStatusZoom' });

const MENU_ID = 'studio-zoom-menu';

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
const activeDescendant = computed(() => (menuOpen.value ? `${MENU_ID}-${activeIndex.value}` : undefined));

const { panelStyle, close: closeMenu } = useFloatingMenu({
  open: menuOpen,
  anchorRef: btnRef,
  panelRef,
  align: 'end',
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
  itemIdPrefix: MENU_ID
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
</script>

<template>
  <div class="studio-status-zoom">
    <label class="studio-statusbar__slot studio-status-zoom__field" title="输入百分比；↑↓ / 滚轮增减；双击 100%">
      <span>缩放</span>
      <input
        v-model="draft"
        class="studio-status-zoom__input"
        type="text"
        inputmode="numeric"
        aria-label="缩放百分比"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="onKeydown"
        @wheel.prevent="onWheel"
        @dblclick.stop="onDblClick"
      />
      <span class="studio-status-zoom__suffix">%</span>
    </label>
    <button
      ref="btnRef"
      type="button"
      class="studio-status-zoom__menu-btn"
      title="缩放选项"
      aria-label="缩放选项"
      :aria-expanded="menuOpen"
      aria-haspopup="menu"
      :aria-controls="MENU_ID"
      @click.stop="toggleMenu"
    >
      <span class="i-lucide-chevron-up" :class="{ 'is-open': menuOpen }" />
    </button>

    <Teleport to="body">
      <div
        v-if="menuOpen"
        :id="MENU_ID"
        ref="panelRef"
        class="studio-status-pop studio-status-pop--zoom"
        :data-theme="resolvedTheme"
        :style="panelStyle"
        role="menu"
        tabindex="0"
        aria-label="缩放选项"
        :aria-activedescendant="activeDescendant"
        @keydown="onPanelKeydown"
      >
        <template v-for="(item, index) in ZOOM_MENU_ITEMS">
          <div v-if="isSepBefore(item.id)" :key="`sep-${item.id}`" class="studio-status-pop__sep" role="separator" />
          <button
            :id="`${MENU_ID}-${index}`"
            :key="item.id"
            type="button"
            class="studio-status-pop__item"
            role="menuitem"
            tabindex="-1"
            :class="{ 'is-active': index === activeIndex }"
            :disabled="itemDisabled(item)"
            @mouseenter="activeIndex = index"
            @click="runItem(item)"
          >
            <span class="studio-status-pop__label">{{ item.label }}</span>
            <span v-if="item.percent === zoomPercent" class="studio-status-pop__check i-lucide-check" />
          </button>
        </template>
      </div>
    </Teleport>
  </div>
</template>
