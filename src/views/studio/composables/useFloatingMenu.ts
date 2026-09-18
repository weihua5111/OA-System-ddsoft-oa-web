/**
 * 浮层菜单：@floating-ui 定位（flip/shift/scroll）+ 外点/Esc/焦点。
 * 底栏画布尺寸 / 帮助 / 缩放预设共用。
 *
 * 依赖：vue、@floating-ui/dom
 * 被依赖：StatusCanvasSize、ZoomControl、HelpMenu
 * 20260918-chenweihua
 */

import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';

export type FloatingAlign = 'start' | 'end';

export interface UseFloatingMenuOptions {
  open: Ref<boolean>;
  anchorRef: Ref<HTMLElement | null>;
  panelRef: Ref<HTMLElement | null>;
  /** top-start / top-end */
  align?: FloatingAlign;
  gap?: number;
  onClose?: () => void;
  /** 打开后焦点落到面板（配合 aria-activedescendant） */
  focusOnOpen?: boolean;
}

export interface UseFloatingMenuReturn {
  panelStyle: Ref<Record<string, string>>;
  place: () => void;
  close: () => void;
}

export function useFloatingMenu(options: UseFloatingMenuOptions): UseFloatingMenuReturn {
  const gap = options.gap ?? 6;
  const align = options.align ?? 'start';
  const panelStyle = ref<Record<string, string>>({
    left: '0px',
    top: '0px',
    visibility: 'hidden'
  });

  let previousFocus: HTMLElement | null = null;
  let stopAutoUpdate: (() => void) | null = null;

  function teardownAutoUpdate() {
    stopAutoUpdate?.();
    stopAutoUpdate = null;
  }

  async function place() {
    const anchor = options.anchorRef.value;
    const panel = options.panelRef.value;
    if (!anchor || !panel) return;
    try {
      const { x, y } = await computePosition(anchor, panel, {
        strategy: 'fixed',
        placement: align === 'end' ? 'top-end' : 'top-start',
        middleware: [offset(gap), flip({ padding: 8 }), shift({ padding: 8 })]
      });
      panelStyle.value = {
        left: `${x}px`,
        top: `${y}px`,
        visibility: 'visible'
      };
    } catch {
      // 锚点已卸载时 computePosition 可能抛；保持隐藏即可
      panelStyle.value = { ...panelStyle.value, visibility: 'hidden' };
    }
  }

  function close() {
    if (!options.open.value) return;
    options.open.value = false;
    options.onClose?.();
    teardownAutoUpdate();
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
    previousFocus = null;
  }

  function onDocPointerDown(event: PointerEvent) {
    if (!options.open.value) return;
    const t = event.target;
    if (!(t instanceof Node)) return;
    if (options.anchorRef.value?.contains(t) || options.panelRef.value?.contains(t)) return;
    close();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.code !== 'Escape' || !options.open.value) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }

  watch(options.open, value => {
    if (!value) {
      teardownAutoUpdate();
      panelStyle.value = { ...panelStyle.value, visibility: 'hidden' };
      return;
    }
    const active = globalThis.document.activeElement;
    previousFocus = active instanceof HTMLElement ? active : null;
    nextTick(() => {
      const anchor = options.anchorRef.value;
      const panel = options.panelRef.value;
      if (!anchor || !panel) return;
      teardownAutoUpdate();
      stopAutoUpdate = autoUpdate(anchor, panel, () => {
        place().catch(() => undefined);
      });
      place().catch(() => undefined);
      if (options.focusOnOpen) {
        panel.focus();
      }
    }).catch(() => undefined);
  });

  onMounted(() => {
    globalThis.document.addEventListener('pointerdown', onDocPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
  });

  onBeforeUnmount(() => {
    teardownAutoUpdate();
    globalThis.document.removeEventListener('pointerdown', onDocPointerDown, true);
    window.removeEventListener('keydown', onKeyDown, true);
  });

  return { panelStyle, place, close };
}

/**
 * 菜单键盘漫游：跳过 disabled；Home/End 落到首尾可选；Enter 选中。
 * 20260918-chenweihua
 */
export function useMenuRoaming(options: {
  open: Ref<boolean>;
  count: Ref<number>;
  activeIndex: Ref<number>;
  /** 该索引不可选则跳过 */
  isDisabled?: (index: number) => boolean;
  onSelect: (index: number) => void;
  /** 有则漫游后把活动项滚进视口 */
  panelRef?: Ref<HTMLElement | null>;
  /** 与模板 id 前缀一致，供 scrollIntoView */
  itemIdPrefix?: string;
}) {
  function disabled(index: number): boolean {
    return options.isDisabled?.(index) === true;
  }

  function firstEnabled(): number {
    const n = options.count.value;
    for (let i = 0; i < n; i += 1) {
      if (!disabled(i)) return i;
    }
    return 0;
  }

  function lastEnabled(): number {
    const n = options.count.value;
    for (let i = n - 1; i >= 0; i -= 1) {
      if (!disabled(i)) return i;
    }
    return Math.max(0, n - 1);
  }

  function move(delta: 1 | -1) {
    const n = options.count.value;
    if (n <= 0) return;
    let i = options.activeIndex.value + delta;
    while (i >= 0 && i < n) {
      if (!disabled(i)) {
        options.activeIndex.value = i;
        scrollActiveIntoView();
        return;
      }
      i += delta;
    }
  }

  function scrollActiveIntoView() {
    const prefix = options.itemIdPrefix;
    const panel = options.panelRef?.value;
    if (!prefix || !panel) return;
    const el = panel.querySelector(`#${CSS.escape(`${prefix}-${options.activeIndex.value}`)}`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }

  function onPanelKeydown(event: KeyboardEvent) {
    if (!options.open.value || options.count.value <= 0) return;
    if (event.code === 'ArrowDown') {
      event.preventDefault();
      move(1);
    } else if (event.code === 'ArrowUp') {
      event.preventDefault();
      move(-1);
    } else if (event.code === 'Home') {
      event.preventDefault();
      options.activeIndex.value = firstEnabled();
      scrollActiveIntoView();
    } else if (event.code === 'End') {
      event.preventDefault();
      options.activeIndex.value = lastEnabled();
      scrollActiveIntoView();
    } else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      const idx = options.activeIndex.value;
      if (!disabled(idx)) options.onSelect(idx);
    }
  }

  watch(options.open, value => {
    if (value) {
      options.activeIndex.value = firstEnabled();
      nextTick(scrollActiveIntoView).catch(() => undefined);
    }
  });

  watch(options.count, () => {
    if (options.activeIndex.value > options.count.value - 1 || disabled(options.activeIndex.value)) {
      options.activeIndex.value = firstEnabled();
    }
  });

  return { onPanelKeydown, firstEnabled, lastEnabled };
}
