/**
 * 视口分档驱动面板宽度建议（P1-T27-09 / 文档 06 §6.3）。
 *
 * 20260923-chenweihua
 * 依赖：core/responsiveLayout、stores/prefs|ui、core/constants
 * 被依赖：editor/index.vue
 * 约束：仅在档位切换时改建议宽度；折叠态由用户操作 + prefs 记忆，不因档位自动折栏。
 */

import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue';
import { storeToRefs } from 'pinia';
import { PANEL_WIDTH_DEFAULT } from '../core/constants';
import {
  isTierManagedWidth,
  resolveLayoutTier,
  tierSuggestedWidth,
  STUDIO_UNSUPPORTED_MESSAGE,
  type StudioLayoutTier
} from '../core/responsiveLayout';
import { usePrefsStore } from '../stores/prefs';
import { useUiStore } from '../stores/ui';

/** 取消「紧凑档自动折栏」后，一次性把历史写入的折叠纠正为展开。20260923-chenweihua */
const PANEL_EXPAND_MIGRATE_KEY = 'studio.panelDefaultExpand.v1';
/** 左右内容区统一 280（清掉历史 240/260）。20260923-chenweihua */
const PANEL_WIDTH_280_MIGRATE_KEY = 'studio.panelWidth280.v1';

export interface UseResponsiveLayoutResult {
  tier: Ref<StudioLayoutTier>;
  blocked: Ref<boolean>;
  message: string;
}

export function useResponsiveLayout(): UseResponsiveLayoutResult {
  const prefsStore = usePrefsStore();
  const ui = useUiStore();
  const { prefs } = storeToRefs(prefsStore);

  const tier = ref<StudioLayoutTier>(resolveLayoutTier(typeof window !== 'undefined' ? window.innerWidth : 1920));
  const blocked = ref(tier.value === 'blocked');

  let resizeTimer: ReturnType<typeof setTimeout> | null = null;

  function applyTier(next: StudioLayoutTier) {
    blocked.value = next === 'blocked';
    tier.value = next;

    if (next === 'blocked') return;

    // 左右面板默认展开：折叠只跟用户操作走，紧凑档不再自动折栏。20260923-chenweihua

    const suggested = tierSuggestedWidth(next);
    if (
      suggested != null &&
      isTierManagedWidth(prefs.value.leftPanelWidth, PANEL_WIDTH_DEFAULT) &&
      isTierManagedWidth(prefs.value.rightPanelWidth, PANEL_WIDTH_DEFAULT)
    ) {
      if (prefs.value.leftPanelWidth !== suggested || prefs.value.rightPanelWidth !== suggested) {
        prefsStore.updatePrefs({ leftPanelWidth: suggested, rightPanelWidth: suggested });
      }
    }
  }

  /** 一次性展开双栏，清掉紧凑档自动折栏留下的落盘态。 */
  function migrateDefaultExpandOnce() {
    try {
      if (globalThis.localStorage?.getItem(PANEL_EXPAND_MIGRATE_KEY) === '1') return;
      globalThis.localStorage?.setItem(PANEL_EXPAND_MIGRATE_KEY, '1');
    } catch {
      // 隐私模式读不了 LS 时仍尽量展开当前会话
    }
    if (ui.leftCollapsed) ui.toggleLeftCollapse();
    if (ui.rightCollapsed) ui.toggleRightCollapse();
  }

  /** 左右内容区对齐为 280，避免右栏属性换行、与左栏不一致。 */
  function migratePanelWidth280Once() {
    let shouldWrite = true;
    try {
      if (globalThis.localStorage?.getItem(PANEL_WIDTH_280_MIGRATE_KEY) === '1') {
        shouldWrite = false;
      } else {
        globalThis.localStorage?.setItem(PANEL_WIDTH_280_MIGRATE_KEY, '1');
      }
    } catch {
      // 读不了 LS 时本会话仍对齐一次
    }
    if (!shouldWrite) return;
    const w = PANEL_WIDTH_DEFAULT;
    if (prefs.value.leftPanelWidth !== w || prefs.value.rightPanelWidth !== w) {
      prefsStore.updatePrefs({ leftPanelWidth: w, rightPanelWidth: w });
    }
  }

  function syncFromViewport() {
    applyTier(resolveLayoutTier(window.innerWidth));
  }

  function onResize() {
    if (resizeTimer != null) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      syncFromViewport();
    }, 100);
  }

  onMounted(() => {
    migrateDefaultExpandOnce();
    migratePanelWidth280Once();
    syncFromViewport();
    window.addEventListener('resize', onResize);
  });

  onBeforeUnmount(() => {
    if (resizeTimer != null) clearTimeout(resizeTimer);
    window.removeEventListener('resize', onResize);
  });

  return {
    tier,
    blocked,
    message: STUDIO_UNSUPPORTED_MESSAGE
  };
}
