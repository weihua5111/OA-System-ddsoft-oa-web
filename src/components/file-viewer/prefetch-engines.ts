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
 * 对齐同仓全局闲时预加载调度器（utils/idle-preload.ts）的 12s 口径，并同样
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

/**
 * 20261128-chenweihua：oa-office 编辑器外壳预热（悬停文件即预载）。
 *
 * <p>【为什么需要】oa-office 是 classic script 的多页站点，打开一个 docx 要先拉 40~60 个脚本、
 * 约 2MB JS 再编译执行；这段等待与「文档下载 + 排版」串行相加，就是用户看到的「正在打开」。</p>
 *
 * <p>【怎么做】悬停时用一个隐藏 iframe 打 {@code ?embedded=1&warm=1}：整套编辑器脚本加载并执行，
 * 进浏览器资源缓存与 V8 代码缓存，但不读文档、不碰后端（桥接层见到 warm 直接返回）。
 * 用户真正点开时只剩文档下载与排版，配合静态资源的 ETag/缓存就是「秒开」的体感。</p>
 *
 * <p>【失败静默】oa-office 没部署、iframe 加载慢都不影响正常使用：宽限期到点就摘掉，
 * 真正的打开仍走原有的探活与级联降级，这里不做任何可用性判断。</p>
 */
const OA_OFFICE_APP_BY_EXT: Record<string, string> = { docx: 'quire', xlsx: 'ledger', pptx: 'lectern' };
const EXT_OF_NAME = /\.([^./\\]+)$/;
/** 每种应用每页只预热一次：预热有 CPU 成本，反复建 iframe 只会拖慢宿主页面 */
const oaWarmed = new Set<string>();
/** 预热 iframe 的最长存活时间：没等到壳子就绪的回执也要摘掉，别让隐藏页面长期占着 */
const OA_WARM_TIMEOUT_MS = 20_000;
/** 就绪回执之后再留一会儿：内核初始化可能还在跑，立刻摘掉会在它自己的控制台里冒错 */
const OA_WARM_LINGER_MS = 4_000;
/** 悬停到点开通常有几百毫秒，延迟一拍可避免鼠标划过列表时把整套编辑器都启动一遍 */
const OA_WARM_DELAY_MS = 120;

export function warmOaOfficeShell(fileName?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const app = OA_OFFICE_APP_BY_EXT[(EXT_OF_NAME.exec(fileName || '') || ['', ''])[1].toLowerCase()];
  if (!app || oaWarmed.has(app)) return;
  oaWarmed.add(app);

  window.setTimeout(() => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.title = 'oa-office 预热';
    // 移出视口而不是 display:none：后者在部分浏览器里会推迟 iframe 内的加载，预热就白做了
    frame.style.cssText =
      'position:fixed;left:-9999px;top:0;width:320px;height:240px;border:0;opacity:0;pointer-events:none;';
    let timer = 0;
    function done(): void {
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      frame.remove();
    }
    function onMessage(event: MessageEvent): void {
      if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
      if ((event.data as { type?: string } | null)?.type !== 'oa-office:warmed') return;
      window.removeEventListener('message', onMessage);
      window.clearTimeout(timer);
      timer = window.setTimeout(done, OA_WARM_LINGER_MS);
    }
    timer = window.setTimeout(done, OA_WARM_TIMEOUT_MS);
    window.addEventListener('message', onMessage);
    frame.src = `/oa-office/${app}/?embedded=1&warm=1`;
    document.body.appendChild(frame);
  }, OA_WARM_DELAY_MS);
}
