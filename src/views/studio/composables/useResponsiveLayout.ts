/**
 * 视口分档驱动面板默认态（P1-T27-09 / 文档 06 §6.3）。
 *
 * 20260923-chenweihua
 * 依赖：core/responsiveLayout、stores/ui|prefs、core/constants
 * 被依赖：editor/index.vue
 * 约束：仅在档位切换时改折叠/宽度；用户拖出的自定义宽不覆盖。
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

  let prevTier: StudioLayoutTier | null = null;
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;

  function applyTier(next: StudioLayoutTier) {
    const first = prevTier === null;
    const changed = first || prevTier !== next;
    blocked.value = next === 'blocked';
    tier.value = next;

    if (next === 'blocked') {
      prevTier = next;
      return;
    }

    // 进入紧凑档（含首屏即紧凑）：默认折起双栏
    if (changed && next === 'compact') {
      if (!ui.leftCollapsed) ui.toggleLeftCollapse();
      if (!ui.rightCollapsed) ui.toggleRightCollapse();
    }

    // 离开紧凑进入标准/宽松：展开（若用户在紧凑态已手动展开则已是 false）
    if (!first && changed && prevTier === 'compact' && (next === 'standard' || next === 'spacious')) {
      if (ui.leftCollapsed) ui.toggleLeftCollapse();
      if (ui.rightCollapsed) ui.toggleRightCollapse();
    }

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

    prevTier = next;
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
