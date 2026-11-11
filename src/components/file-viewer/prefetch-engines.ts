/**
 * 预热：同步后台 kk 状态 + 按需拉引擎 chunk。
 * open-file-viewer（@open-file-viewer/*）为最优先通道，始终预热；
 * Flyfish 为第二通道始终预热；kk 可用时再 preconnect + 预拉 kk chunk 作后备。
 *
 * 20261025-chenweihua：新增 OnlyOffice 通道的预热。
 */
import { isKkLikelyAvailable, preconnectKkServer, syncKkStatusFromBackend } from './kk-availability';
import { isPreviewLikelyNeededAt } from './host-bootstrap';
import { isOnlyOfficeLikelyAvailable, syncOnlyOfficeStatusFromBackend } from './onlyoffice-availability';
import { prefetchOnlyOfficeSdk } from './office-sdk';

/**
 * 20261012-chenweihua：非紧急预热的等待时长（毫秒）。
 *
 * 原实现是「200ms 后 + idleCallback(timeout 1200)」双保险抢跑，等价于在首屏
 * 关键路径上立刻下载预览引擎（实测 @file-viewer 共 67 个文件 3.9MB，编辑器页面
 * 根本用不到），与 naive-ui 等首屏资源抢同一带宽窗口。
 *
 * 对齐同仓 scheduleIdleDesignerWarmup（utils/preload.ts）的 12s 口径，并同样
 * 尊重省流模式：预热只是「提前备好」，真正打开预览走 urgent 通道立刻加载
 * （open-file-preview.ts / CascadeFilePreviewModal），不会让用户多等。
 */
const IDLE_WARMUP_DELAY_MS = 12_000;

let warmed = false;
let statusSynced = false;
/** 20261025-chenweihua：OnlyOffice 状态是否已同步过（避免每次预热都打一次接口） */
let onlyOfficeStatusSynced = false;

export function prefetchFilePreviewEngines(opts?: { urgent?: boolean }): void {
  if (typeof window === 'undefined') return;

  const run = async () => {
    if (!statusSynced) {
      statusSynced = true;
      await syncKkStatusFromBackend();
    }

    // 20261111-chenweihua：首通道 chunk 先预热，打开文件时不至于现下载
    await import('./OaOfficePreview.vue').catch(() => undefined);
    // open-file-viewer 最优先通道，包体最大，最该提前预热
    await import('./OpenFileViewerAdapter.vue').catch(() => undefined);
    // Flyfish 第二通道：open-file-viewer 失败/关闭时接管
    void import('./DeptFileViewer.vue').catch(() => undefined);

    if (isKkLikelyAvailable()) {
      preconnectKkServer();
      void import('./KkFileViewPreview.vue').catch(() => undefined);
    }

    // 20261025-chenweihua：OnlyOffice 通道预热。
    // 【为什么这步最值钱】DS 的 api.js 是一整个编辑器前端包，
    // 等用户点开文件再开始下载，这段时间用户只能干等。
    // 提前把它拉下来，用户点开时基本是秒开。
    if (!onlyOfficeStatusSynced) {
      onlyOfficeStatusSynced = true;
      await syncOnlyOfficeStatusFromBackend();
    }
    if (isOnlyOfficeLikelyAvailable()) {
      prefetchOnlyOfficeSdk();
      import('./OnlyOfficePreview.vue').catch(() => undefined);
    }

    if (warmed) return;
    warmed = true;
  };

  // urgent（真要打开预览 / 悬停文件）立刻加载，不延时
  if (opts?.urgent) {
    void run();
    return;
  }

  // 非紧急：只在该页面确实用得到文件预览时才后台预热（白名单见 host-bootstrap）
  if (!isPreviewLikelyNeededAt()) return;

  window.setTimeout(() => {
    const ric = (window as any).requestIdleCallback as
      ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
    // 预热失败一律静默：引擎拉不到还有 kk / 下载兜底，不该打断页面
    if (typeof ric === 'function') {
      ric(
        () => {
          run().catch(() => undefined);
        },
        { timeout: 30_000 }
      );
    } else {
      run().catch(() => undefined);
    }
  }, IDLE_WARMUP_DELAY_MS);
}

/** 悬停文件：同步状态 + 预热对应引擎 */
export function warmPreviewOnIntent(): void {
  prefetchFilePreviewEngines({ urgent: true });
}
