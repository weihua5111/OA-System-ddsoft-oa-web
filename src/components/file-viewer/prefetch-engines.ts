/**
 * 预热：同步后台 kk 状态 + 按需拉引擎 chunk。
 * kk 未启动时不 preconnect、不加载 Kk 组件 chunk（仍预热 Flyfish）。
 */
import { isKkLikelyAvailable, preconnectKkServer, syncKkStatusFromBackend } from './kk-availability';

let warmed = false;
let statusSynced = false;

export function prefetchFilePreviewEngines(opts?: { urgent?: boolean }): void {
  if (typeof window === 'undefined') return;

  const run = async () => {
    if (!statusSynced) {
      statusSynced = true;
      await syncKkStatusFromBackend();
    }

    if (isKkLikelyAvailable()) {
      preconnectKkServer();
      void import('./KkFileViewPreview.vue').catch(() => undefined);
    }

    if (warmed) return;
    warmed = true;
    // Flyfish 始终可能用到（kk 挂时必走）
    void import('./DeptFileViewer.vue').catch(() => undefined);
  };

  if (opts?.urgent) {
    void run();
    return;
  }

  window.setTimeout(() => void run(), 200);
  const ric = (window as any).requestIdleCallback as
    ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
  if (typeof ric === 'function') {
    ric(() => void run(), { timeout: 1200 });
  }
}

/** 悬停文件：同步状态 + 预热对应引擎 */
export function warmPreviewOnIntent(): void {
  prefetchFilePreviewEngines({ urgent: true });
}
