/**
 * 面板拖宽 / 浮动拖位：指针手势与 prefs 回写。
 *
 * 20260922-chenweihua
 * 依赖：stores/prefs.ts、stores/ui.ts、core/panelLayout.ts、core/constants.ts
 * 被依赖：PanelLeft.vue、PanelRight.vue、editor/index.vue
 * 约束：
 *   1. 宽度真源在 prefs；拖动中高频 updatePrefs，localStorage 由 prefs 的 deep watch 落盘。
 *   2. 拖宽时给 documentElement 打 is-resizing-panel，关掉面板 width transition，避免拖一手抖一手动画。
 *   3. 折叠态由 ui store 管；分隔条仅在内容区可见且未折叠时启用。
 */

import { computed, onBeforeUnmount, ref, type CSSProperties } from 'vue';
import { storeToRefs } from 'pinia';
import {
  PANEL_FLOAT_DEFAULT_TOP,
  PANEL_WIDTH_DEFAULT,
  PANEL_WIDTH_LEFT_MAX,
  PANEL_WIDTH_LEFT_MIN,
  PANEL_WIDTH_RIGHT_MAX,
  PANEL_WIDTH_RIGHT_MIN
} from '../core/constants';
import {
  clampFloatPosition,
  clampPanelWidth,
  defaultLeftFloat,
  defaultRightFloat,
  type PanelSide
} from '../core/panelLayout';
import { usePrefsStore } from '../stores/prefs';
import { useUiStore } from '../stores/ui';

const RESIZING_CLASS = 'is-resizing-panel';
/** 与 studio.css --studio-rail-w 对齐；浮动外框含 rail */
const RAIL_W = 40;

export function usePanelLayout() {
  const prefsStore = usePrefsStore();
  const ui = useUiStore();
  const { prefs } = storeToRefs(prefsStore);
  const { leftCollapsed, rightCollapsed, leftFloating, rightFloating } = storeToRefs(ui);

  const resizing = ref(false);
  let detachPointer: (() => void) | null = null;

  /** 挂到 .studio-app：左右内容区宽度 CSS 变量 */
  const appStyle = computed<CSSProperties>(() => ({
    '--studio-panel-w-left': `${prefs.value.leftPanelWidth}px`,
    '--studio-panel-w-right': `${prefs.value.rightPanelWidth}px`
  }));

  function leftOuterWidth(): number {
    return prefs.value.leftPanelWidth + RAIL_W;
  }

  function rightOuterWidth(): number {
    return prefs.value.rightPanelWidth;
  }

  function floatHeight(): number {
    return Math.max(120, window.innerHeight - PANEL_FLOAT_DEFAULT_TOP - 40);
  }

  /** 左浮动面板的 fixed 定位样式 */
  const leftFloatStyle = computed<CSSProperties>(() => {
    if (!leftFloating.value) return {};
    const w = leftCollapsed.value ? RAIL_W : leftOuterWidth();
    const h = floatHeight();
    const pos = clampFloatPosition(
      { x: prefs.value.leftFloatX, y: prefs.value.leftFloatY },
      w,
      Math.min(h, window.innerHeight - PANEL_FLOAT_DEFAULT_TOP),
      window.innerWidth,
      window.innerHeight
    );
    return {
      left: `${pos.x}px`,
      top: `${pos.y}px`,
      height: `${h}px`
    };
  });

  const rightFloatStyle = computed<CSSProperties>(() => {
    if (!rightFloating.value) return {};
    const w = rightCollapsed.value ? RAIL_W : rightOuterWidth();
    const h = floatHeight();
    const raw = { x: prefs.value.rightFloatX, y: prefs.value.rightFloatY };
    const seed = raw.x >= 50_000 ? defaultRightFloat(window.innerWidth, w) : raw;
    const pos = clampFloatPosition(
      seed,
      w,
      Math.min(h, window.innerHeight - PANEL_FLOAT_DEFAULT_TOP),
      window.innerWidth,
      window.innerHeight
    );
    return {
      left: `${pos.x}px`,
      top: `${pos.y}px`,
      height: `${h}px`
    };
  });

  function setResizing(active: boolean) {
    resizing.value = active;
    document.documentElement.classList.toggle(RESIZING_CLASS, active);
  }

  function clearPointer() {
    detachPointer?.();
    detachPointer = null;
    setResizing(false);
  }

  /**
   * 开始拖宽。side=left 时 pointer 右移加宽；side=right 时 pointer 左移加宽。
   */
  function startResize(side: PanelSide, event: PointerEvent) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startW = side === 'left' ? prefs.value.leftPanelWidth : prefs.value.rightPanelWidth;
    setResizing(true);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const next = side === 'left' ? startW + dx : startW - dx;
      const clamped = clampPanelWidth(side, next);
      if (side === 'left') prefsStore.updatePrefs({ leftPanelWidth: clamped });
      else prefsStore.updatePrefs({ rightPanelWidth: clamped });
    };

    const onUp = () => clearPointer();

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
    window.addEventListener('pointercancel', onUp, { once: true });
    detachPointer = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }

  function resetWidth(side: PanelSide) {
    if (side === 'left') prefsStore.updatePrefs({ leftPanelWidth: PANEL_WIDTH_DEFAULT });
    else prefsStore.updatePrefs({ rightPanelWidth: PANEL_WIDTH_DEFAULT });
  }

  /** 浮动面板标题栏拖位 */
  function startFloatDrag(side: PanelSide, event: PointerEvent) {
    if (event.button !== 0) return;
    const target = event.target;
    if (target instanceof Element && target.closest('button, a, input, textarea, select, label')) {
      return;
    }
    const floating = side === 'left' ? leftFloating.value : rightFloating.value;
    if (!floating) return;
    event.preventDefault();

    const startX = event.clientX;
    const startY = event.clientY;
    const origin =
      side === 'left'
        ? { x: prefs.value.leftFloatX, y: prefs.value.leftFloatY }
        : {
            x:
              prefs.value.rightFloatX >= 50_000
                ? defaultRightFloat(window.innerWidth, rightOuterWidth()).x
                : prefs.value.rightFloatX,
            y: prefs.value.rightFloatY
          };

    const onMove = (ev: PointerEvent) => {
      const w = side === 'left' ? leftOuterWidth() : rightOuterWidth();
      const h = floatHeight();
      const next = clampFloatPosition(
        { x: origin.x + (ev.clientX - startX), y: origin.y + (ev.clientY - startY) },
        w,
        Math.min(h, window.innerHeight - PANEL_FLOAT_DEFAULT_TOP),
        window.innerWidth,
        window.innerHeight
      );
      if (side === 'left') prefsStore.updatePrefs({ leftFloatX: next.x, leftFloatY: next.y });
      else prefsStore.updatePrefs({ rightFloatX: next.x, rightFloatY: next.y });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
    window.addEventListener('pointercancel', onUp, { once: true });
  }

  /** 切入浮动时若坐标仍是占位大数，写成贴右默认点 */
  function ensureRightFloatSeed() {
    if (prefs.value.rightFloatX < 50_000) return;
    const pos = defaultRightFloat(window.innerWidth, rightOuterWidth());
    prefsStore.updatePrefs({ rightFloatX: pos.x, rightFloatY: pos.y });
  }

  function toggleLeftFloat() {
    if (!leftFloating.value) {
      const d = defaultLeftFloat();
      prefsStore.updatePrefs({
        leftFloatX: Number.isFinite(prefs.value.leftFloatX) ? prefs.value.leftFloatX : d.x,
        leftFloatY: Number.isFinite(prefs.value.leftFloatY) ? prefs.value.leftFloatY : d.y
      });
    }
    ui.toggleLeftFloat();
  }

  function toggleRightFloat() {
    if (!rightFloating.value) ensureRightFloatSeed();
    ui.toggleRightFloat();
  }

  onBeforeUnmount(() => clearPointer());

  return {
    appStyle,
    resizing,
    leftCollapsed,
    rightCollapsed,
    leftFloating,
    rightFloating,
    leftFloatStyle,
    rightFloatStyle,
    leftWidthMin: PANEL_WIDTH_LEFT_MIN,
    leftWidthMax: PANEL_WIDTH_LEFT_MAX,
    rightWidthMin: PANEL_WIDTH_RIGHT_MIN,
    rightWidthMax: PANEL_WIDTH_RIGHT_MAX,
    startResize,
    resetWidth,
    startFloatDrag,
    toggleLeftFloat,
    toggleRightFloat
  };
}
