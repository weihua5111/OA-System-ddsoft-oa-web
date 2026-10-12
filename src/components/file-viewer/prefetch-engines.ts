/**
 * 预热：同步后台 kk 状态 + 按需拉引擎 chunk。
 * open-file-viewer（@open-file-viewer/*）为最优先通道，始终预热；
 * Flyfish 为第二通道始终预热；kk 可用时再 preconnect + 预拉 kk chunk 作后备。
 */
import { isKkLikelyAvailable, preconnectKkServer, syncKkStatusFromBackend } from './kk-availability';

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

/**
 * 20261012-chenweihua：非紧急预热的路由前缀白名单。
 *
 * 只有确实会出现文件列表/附件的页面才值得后台预热；其余页面（设计器、工作台、
 * 系统管理等）预热纯属浪费首屏带宽。用白名单而非黑名单：漏配的页面只是首次
 * 预览少一次预热，仍由 urgent 通道兜底，不会功能受损 —— 宁可少预热，不可错预热。
 */
const WARMUP_ROUTE_PREFIXES = ['/file', '/file-library', '/filemanager', '/contract', '/workflow'];

/** 当前页面是否会用到文件预览（非紧急预热的前置判断） */
function isPreviewLikelyNeeded(): boolean {
  const path = window.location.pathname;
  // 要求前缀后紧跟 '/' 或到此结束，避免 /file 误配到 /file-xxx 这类无关路由
  return WARMUP_ROUTE_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}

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

  // urgent（真要打开预览 / 悬停文件）立刻加载，不延时
  if (opts?.urgent) {
    void run();
    return;
  }

  // 非紧急：只在该页面确实用得到文件预览时才后台预热
  if (!isPreviewLikelyNeeded()) return;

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
