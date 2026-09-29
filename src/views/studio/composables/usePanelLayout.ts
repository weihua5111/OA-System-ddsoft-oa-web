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
/**
 * 布局宽度的真源是 studio.css 的令牌（挂在 .studio-app 上，不是 :root），
 * 这里运行时读一次并缓存。缓存是必须的：拖动时每次 pointermove 都会问一次宽度，
 * 而 getComputedStyle 会强制样式重算，不缓存会拖得卡手。
 * 读不到（组件尚未挂载 / 主题块还没注入）时不写缓存，留待下次再读；
 * 兜底值只保证不会算出 NaN，不参与正常路径。20260929-chenweihua
 */
interface StudioLayoutTokens {
  /** 左栏 rail 宽度，对应 --studio-rail-w */
  railW: number;
  /** 折叠窄条宽度，对应 --studio-panel-w-collapsed */
  collapsedW: number;
}

let tokensCache: StudioLayoutTokens | null = null;

function studioLayoutTokens(): StudioLayoutTokens {
  if (tokensCache) return tokensCache;
  const host = document.querySelector('.studio-app');
  if (host) {
    const style = getComputedStyle(host);
    const railW = Number.parseFloat(style.getPropertyValue('--studio-rail-w'));
    const collapsedW = Number.parseFloat(style.getPropertyValue('--studio-panel-w-collapsed'));
    if (Number.isFinite(railW) && railW > 0 && Number.isFinite(collapsedW) && collapsedW > 0) {
      tokensCache = { railW, collapsedW };
      return tokensCache;
    }
  }
  return { railW: 45, collapsedW: 40 };
}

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
    // 宽度真源在 CSS 令牌，运行时读取（见 studioLayoutTokens）。20260929-chenweihua
    return prefs.value.leftPanelWidth + studioLayoutTokens().railW;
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
    const w = leftCollapsed.value ? studioLayoutTokens().railW : leftOuterWidth();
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
    const w = rightCollapsed.value ? studioLayoutTokens().collapsedW : rightOuterWidth();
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
      // 左右内容区同宽：先按左限再按右限钳，落在 [280, 320]。20260923-chenweihua
      const clamped = clampPanelWidth('right', clampPanelWidth('left', next));
      prefsStore.updatePrefs({ leftPanelWidth: clamped, rightPanelWidth: clamped });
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
    void side;
    // 双击复位：左右一并回到默认 280。20260923-chenweihua
    prefsStore.updatePrefs({
      leftPanelWidth: PANEL_WIDTH_DEFAULT,
      rightPanelWidth: PANEL_WIDTH_DEFAULT
    });
  }

  /**
   * 浮动面板标题栏拖位。
   * 右栏 Tab 本身是 button：仅跳过 head-actions / rail 上的操作钮，
   * Tab 与标题空白区按下后超阈值才进入拖位，避免吞掉单击切 Tab。20260923-chenweihua
   */
  function startFloatDrag(side: PanelSide, event: PointerEvent) {
    if (event.button !== 0) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest(
        '.studio-panel__head-actions button, .studio-rail .studio-icon-btn, a, input, textarea, select, label'
      )
    ) {
      return;
    }
    const floating = side === 'left' ? leftFloating.value : rightFloating.value;
    if (!floating) return;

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

    let dragging = false;
    const DRAG_THRESHOLD_PX = 4;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        dragging = true;
        ev.preventDefault();
      }
      const w = side === 'left' ? leftOuterWidth() : rightOuterWidth();
      const h = floatHeight();
      const next = clampFloatPosition(
        { x: origin.x + dx, y: origin.y + dy },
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
      // 已进入拖位则吞掉随后的 click，避免右栏 Tab 拖完又被切页。20260923-chenweihua
      if (dragging) {
        const suppressClick = (ev: Event) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        window.addEventListener('click', suppressClick, { capture: true, once: true });
      }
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
