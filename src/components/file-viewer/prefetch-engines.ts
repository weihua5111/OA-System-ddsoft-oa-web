/**
 * 预热：同步后台 kk 状态 + 按需拉引擎 chunk。
 * open-file-viewer（@open-file-viewer/*）为最优先通道，始终预热；
 * Flyfish 为第二通道始终预热；kk 可用时再 preconnect + 预拉 kk chunk 作后备。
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

    // open-file-viewer 最优先通道，包体最大，最该提前预热
    await import('./OpenFileViewerAdapter.vue').catch(() => undefined);
    // Flyfish 第二通道：open-file-viewer 失败/关闭时接管
    void import('./DeptFileViewer.vue').catch(() => undefined);

    if (isKkLikelyAvailable()) {
      preconnectKkServer();
      void import('./KkFileViewPreview.vue').catch(() => undefined);
    }

    if (warmed) return;
    warmed = true;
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
