/**
 * Studio：PWA 新版本提示（P2-T35-02）。
 * 依赖：@/utils/serviceWorker
 * 被依赖：editor/index.vue
 * 20260923-chenweihua
 */

import { onScopeDispose, ref } from 'vue';
import {
  isServiceWorkerUpdateAvailable,
  onServiceWorkerUpdate,
  skipServiceWorkerWaiting
} from '@/utils/serviceWorker';

export function useStudioPwaUpdate() {
  const pwaUpdateNotice = ref(
    isServiceWorkerUpdateAvailable() ? '应用有新版本，刷新后生效' : ''
  );

  const stop = onServiceWorkerUpdate(() => {
    pwaUpdateNotice.value = '应用有新版本，刷新后生效';
  });
  onScopeDispose(stop);

  /** @returns 是否已向 waiting SW 发出激活 */
  function applyPwaUpdate(): Promise<boolean> {
    return skipServiceWorkerWaiting();
  }

  function dismissPwaUpdate() {
    pwaUpdateNotice.value = '';
  }

  return { pwaUpdateNotice, applyPwaUpdate, dismissPwaUpdate };
}
