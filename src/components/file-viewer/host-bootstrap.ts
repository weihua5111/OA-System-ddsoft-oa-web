/**
 * 预览宿主管家：只负责决定「何时」加载重量级预览宿主 FilePreviewHost。
 *
 * 20261012-chenweihua：本模块被 App.vue 静态引入，是全局根组件首发依赖链的一环。
 * 因此这里有一条硬约束 —— 只能 import vue，绝不能引任何预览引擎（@file-viewer /
 * @open-file-viewer / kk）。一旦引了，3.9MB 的引擎就会回到每个页面的首屏，
 * 这个模块也就失去存在意义。
 *
 * 拆分的由来：原实现 App.vue 直接静态 import FilePreviewHost 并无条件挂载，
 * 于是「点文件即预览」的便利被硬性摊派给了所有页面（含设计器、工作台这类
 * 整页没有文件可点的页面）。宿主弹层本身很轻（引擎是 defineAsyncComponent），
 * 真正的代价是它挂载后连带触发的引擎预热。这里把「挂载时机」收拢成一个开关，
 * 由路由白名单 / 用户意图 / 空闲兜底三条通道来放行。
 */

import { type Ref, ref } from 'vue';

/**
 * 会出现文件列表或附件的路由前缀白名单。
 *
 * 用白名单而非黑名单：漏配的页面只是首次预览少了提前挂载（仍有紧急通道兜底），
 * 错配则白白拖累首屏 —— 宁可少挂，不可错挂。
 *
 * 20261025-chenweihua-补齐：原先只有 5 个前缀，但 IM、项目、门户、人事、资料库、
 * 表单设计这些模块同样有文件附件（各有 openFilePreview 调用点）。
 * 漏在白名单外意味着这些页面第一次点文件要等紧急通道把宿主挂起来，
 * 而 OnlyOffice 的 SDK 比原来的引擎更重 —— 这段首击延迟会被放大得更明显。
 */
const PREVIEW_ROUTE_PREFIXES = [
  '/file',
  '/file-library',
  '/filemanager',
  '/contract',
  '/workflow',
  '/im',
  '/project',
  '/portal',
  '/personnelManagement',
  '/library',
  '/FormCreate',
  '/form-create'
];

/**
 * 该路径下是否可能用到文件预览。
 * 要求前缀后紧跟 '/' 或到此结束，避免 /file 误配到 /file-admin 这类无关路由。
 */
export function isPreviewLikelyNeededAt(path: string = window.location.pathname): boolean {
  return PREVIEW_ROUTE_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * 20261114-chenweihua：宿主管家的全部可变状态都放到 window 上，与模块实例解耦。
 *
 * <p>只修 `requested` 还不够：`mounted`、`readyPromise` 同样是模块级变量，
 * 热更新换了实例后，新实例以为宿主没挂载 —— 既会走 8 秒等待再误报「加载失败」，
 * 也让「宿主是否已在渲染」这件事在两个实例间各说各话。统一挂到 window 后，
 * 任何实例读到的都是同一份事实。</p>
 */
const HOST_STATE_KEY = '__oaPreviewHostBootstrap';

interface PreviewHostBootstrap {
  /** 供 App.vue 模板 v-if 的响应式开关 */
  requested: Ref<boolean>;
  /** 宿主实例是否已完成挂载 */
  mounted: boolean;
  readyPromise: Promise<void> | null;
  notifyReady: (() => void) | null;
}

function getBootstrap(): PreviewHostBootstrap {
  if (typeof window === 'undefined') {
    return { requested: ref(false), mounted: false, readyPromise: null, notifyReady: null };
  }
  const win = window as unknown as Record<string, unknown>;
  if (!win[HOST_STATE_KEY]) {
    win[HOST_STATE_KEY] = { requested: ref(false), mounted: false, readyPromise: null, notifyReady: null };
  }
  return win[HOST_STATE_KEY] as PreviewHostBootstrap;
}

/**
 * 宿主挂载的外部触发器（挂在 window 上）。
 *
 * 20261114-chenweihua：只靠模块内的 requested ref 有个隐患 —— Vite 热更新会让本模块
 * 出现两个实例，业务侧调用的是新实例的 requestFilePreviewHost，而 App.vue 模板 v-if 读的
 * 却是旧实例的 ref，于是「点了文件不弹预览、刷新页面又好了」。把触发器挂到 window 上，
 * 无论哪个实例发起请求，都能命中当前真正在渲染的那个 App。
 */
const LAUNCHER_KEY = '__oaPreviewHostLauncher';

export function registerFilePreviewHostLauncher(fn: () => void): void {
  (window as unknown as Record<string, unknown>)[LAUNCHER_KEY] = fn;
}

export function unregisterFilePreviewHostLauncher(): void {
  delete (window as unknown as Record<string, unknown>)[LAUNCHER_KEY];
}

/** 供 App.vue 模板做 v-if 的响应式开关（跨 HMR 模块实例共享同一个 ref） */
export function useFilePreviewHostRequested(): Ref<boolean> {
  return getBootstrap().requested;
}

export function isFilePreviewHostMounted(): boolean {
  return getBootstrap().mounted;
}

/**
 * 请求加载宿主。幂等：重复调用只会让开关保持为 true，不会重复创建 Promise。
 * 调用方：路由白名单命中、悬停/点击可预览目标、登录后空闲兜底。
 */
export function requestFilePreviewHost(): void {
  const bs = getBootstrap();
  bs.requested.value = true;
  const launch = (window as unknown as Record<string, unknown>)[LAUNCHER_KEY];
  if (typeof launch === 'function') launch();
  if (!bs.readyPromise) {
    bs.readyPromise = new Promise<void>(resolve => {
      bs.notifyReady = resolve;
    });
  }
}

/** 由 FilePreviewHost 自身 onMounted 回调，唤醒正在等待的紧急通道 */
export function markFilePreviewHostMounted(): void {
  const bs = getBootstrap();
  bs.mounted = true;
  bs.notifyReady?.();
}

/**
 * 等到宿主挂载完成；超时也照常 resolve。
 *
 * 超时放行的理由：宿主 chunk 若因网络问题拉不到，与其让用户点了文件毫无反应，
 * 不如照原样调用 openFilePreview（由弹层自己的降级逻辑给出提示），
 * 至少行为可预期。等待期间用户最多多等一个 chunk 的下载时间。
 */
export function waitForFilePreviewHost(timeoutMs = 8000): Promise<void> {
  if (getBootstrap().mounted) return Promise.resolve();
  requestFilePreviewHost();
  const ready = getBootstrap().readyPromise ?? Promise.resolve();
  return new Promise<void>(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    ready.then(finish);
    window.setTimeout(finish, timeoutMs);
  });
}

/** 仅供单测重置模块级状态（沿用 prefs.ts 的 resetXxxForTest 套路） */
export function resetFilePreviewHostBootstrapForTest(): void {
  const bs = getBootstrap();
  bs.requested.value = false;
  bs.mounted = false;
  bs.readyPromise = null;
  bs.notifyReady = null;
}
