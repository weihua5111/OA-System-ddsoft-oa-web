import { reactive } from 'vue';
import { cancelFlyfishPrefetch, startFlyfishPrefetch } from './flyfish-prefetch';
import { prefetchFilePreviewEngines } from './prefetch-engines';
import { isFileTooLargeForOnlinePreview, tooLargePreviewMessage } from './preview-limits';
import {
  fileNameFromPath,
  isBrowserNativePdf,
  isFileViewerEnabled,
  isFlyfishOfficePreviewable,
  isOpenFileViewerEnabled,
  isOpenFileViewerPreviewable,
  resolvePreviewFileUrl
} from './resolve-file-url';

/**
 * 全站统一文件预览入口参数。
 * 业务侧只需调用 openFilePreview({ ... })，无需各自对接各预览引擎。
 */
export interface OpenFilePreviewOptions {
  /** 展示名（含扩展名，用于选渲染器） */
  fileName?: string;
  /**
   * 存储相对路径或可访问 URL
   * 例：`/im/2026-09/a.docx`、`/filemanager/...`、完整 http(s)
   */
  fileHref?: string;
  /** 与 fileHref 同义，便于各业务字段兼容 */
  url?: string;
  fileUrl?: string;
  path?: string;
  /** filemanager 等有库表 ID 时传入，优先走后端 /file/preview/{id} */
  fileId?: string | number | null;
  /**
   * 浏览器鉴权拉取地址；一般可不传，由 fileHref 自动归一化。
   * IM 若已用 resolveImStaticUrl，也可直接传入。
   */
  viewerUrl?: string;
  title?: string;
  /** 文件字节数；超过配置上限则只提供下载，不在线预览 */
  fileSize?: number | null;
  /**
   * 20261025-chenweihua：打开模式。
   *
   * <p>view（默认）= 只读查看；edit = 可编辑。
   * 传 edit 时，弹窗会直接以可编辑模式打开（前提是 OnlyOffice 可用且该类型可编辑）。</p>
   */
  mode?: 'edit' | 'view';
}

/**
 * 20261106-chenweihua：全站统一预览页路径（页面实现见 FilePreviewStandalonePage.vue）。
 *
 * <p><b>为什么收到这里</b>：所有业务（文件管理、工作台、IM、工作流附件…）都从
 * openFilePreview 进来，预览改为新浏览器窗口后，路径必须只有一份定义，
 * 否则各业务各拼一份地址，改一次路由就要全仓搜索。
 * 必须与 router/routes/builtin.ts 的 FILE_PREVIEW_ROUTE.path 一致。</p>
 */
export const FILE_PREVIEW_PAGE_PATH = '/file-preview';

/**
 * 20261106-chenweihua：把预览所需字段拼成新窗口的 query。
 *
 * <p>新窗口是独立页面，拿不到调用方的内存态，文件 ID / 名称 / 地址 / 大小 / 模式
 * 只能通过 URL 带过去；用 URLSearchParams 保证中文名与 `&` 等字符正确转义。</p>
 */
function buildStandalonePreviewUrl(payload: {
  fileName: string;
  fileHref: string;
  viewerUrl: string;
  fileId: string | number | null;
  fileSize: number | null;
  mode: 'edit' | 'view';
}): string {
  // 部署在子路径时 BASE_URL 不是 '/'，这里去掉尾部斜杠再拼，避免出现 //file-preview
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const query = new URLSearchParams();
  query.set('mode', payload.mode);
  if (payload.fileId !== null && payload.fileId !== '') query.set('fileId', String(payload.fileId));
  if (payload.fileName) query.set('fileName', payload.fileName);
  if (payload.fileHref) query.set('fileHref', payload.fileHref);
  if (payload.viewerUrl) query.set('viewerUrl', payload.viewerUrl);
  if (payload.fileSize !== null) query.set('fileSize', String(payload.fileSize));
  return `${base}${FILE_PREVIEW_PAGE_PATH}?${query.toString()}`;
}

/** 20261106-chenweihua：blob:/data: 只在创建它的文档里有效，新窗口拿不到，只能留在站内弹层 */
function isDocumentOnlyUrl(url: string): boolean {
  return /^(blob|data):/i.test(url.trim());
}

interface FilePreviewState {
  show: boolean;
  fileName: string;
  fileHref: string;
  viewerUrl: string;
  fileId: string | number | null;
  title: string;
  fileSize: number | null;
  /** 过大：弹层只展示下载提示，不挂载预览引擎 */
  skipOnline: boolean;
  skipReason: string;
  /** 20261025-chenweihua：打开模式 */
  mode: 'edit' | 'view';
}

const state = reactive<FilePreviewState>({
  show: false,
  fileName: 'file',
  fileHref: '',
  viewerUrl: '',
  fileId: null,
  title: '文件预览',
  fileSize: null,
  skipOnline: false,
  skipReason: '',
  mode: 'view'
});

function pickRawHref(opts: OpenFilePreviewOptions): string {
  return String(opts.fileHref || opts.url || opts.fileUrl || opts.path || '').trim();
}

const FILE_NAME_EXT_RE = /\.[a-z0-9]{1,8}$/i;

/**
 * 展示名必须是以合法扩展名结尾的文件名：所有预览引擎都靠它选通道。
 * 业务侧偶尔会把整行文本或无扩展名的标签传进来，此时退回从 URL 路径推断，
 * 避免所有引擎都判不出类型、最后只剩「暂不支持在线预览」。
 */
function resolvePreviewName(opts: OpenFilePreviewOptions, raw: string, viewer: string): string {
  const explicit = (opts.fileName && String(opts.fileName).trim()) || '';
  if (explicit && FILE_NAME_EXT_RE.test(explicit)) return explicit;
  const fromPath = fileNameFromPath(raw) || fileNameFromPath(viewer) || '';
  if (fromPath && FILE_NAME_EXT_RE.test(fromPath)) return fromPath;
  return explicit || fromPath || '文件';
}

/** 20261106-chenweihua：预览入参归一，新窗口与站内弹层两条路径共用，避免两处算法漂移 */
function buildPreviewPayload(opts: OpenFilePreviewOptions) {
  const raw = pickRawHref(opts);
  const viewer = (opts.viewerUrl && String(opts.viewerUrl).trim()) || resolvePreviewFileUrl(raw);
  const name = resolvePreviewName(opts, raw, viewer);
  const hasFileId = opts.fileId !== null && opts.fileId !== undefined && opts.fileId !== '';
  const size = opts.fileSize != null && Number.isFinite(Number(opts.fileSize)) ? Number(opts.fileSize) : null;
  const mode: 'edit' | 'view' = opts.mode === 'edit' ? 'edit' : 'view';
  return { raw, viewer, name, hasFileId, size, mode };
}

/**
 * 20261106-chenweihua：只尝试新窗口打开，不碰站内弹层状态；返回 false 表示本次开不出来。
 *
 * <p><b>为什么要单独暴露</b>：全站点击拦截（file-preview-auto）原本要先等预览宿主 chunk
 * 加载完再调 openFilePreview，等待期间的 await 会让 window.open 丢掉「用户手势」，
 * Chrome 直接判为弹窗拦截 → 又退回弹层，等于白改。所以点击链路必须先同步走这里，
 * 开不出来才去等宿主渲染弹层。</p>
 *
 * <p>开不出来的两种情况：地址是 blob:/data:（跨窗口取不到），或 window.open 被拦截。</p>
 */
export function tryOpenFilePreviewWindow(opts: OpenFilePreviewOptions): boolean {
  const payload = buildPreviewPayload(opts);
  if (!payload.raw && !payload.viewer && !payload.hasFileId) return false;
  if (isDocumentOnlyUrl(payload.raw) || isDocumentOnlyUrl(payload.viewer)) return false;
  const win = window.open(
    buildStandalonePreviewUrl({
      fileName: payload.name,
      fileHref: payload.raw,
      viewerUrl: payload.viewer,
      fileId: opts.fileId ?? null,
      fileSize: payload.size,
      mode: payload.mode
    }),
    '_blank'
  );
  return win !== null;
}

/**
 * 打开全站统一预览（图片 → open-file-viewer → Flyfish → kk → 下载）。
 * 任意业务：`import { openFilePreview } from '@/components/file-viewer'`
 *
 * <p>20261106-chenweihua：预览一律先新开浏览器窗口（FilePreviewStandalonePage，无标题栏）。
 * 只有两种情况回退站内弹层：浏览器拦截弹窗（典型是 await 之后调用，已丢失用户手势），
 * 或地址是 blob:/data: 这类只在当前文档内有效的 URL。</p>
 */
export function openFilePreview(opts: OpenFilePreviewOptions): void {
  // 20261106-chenweihua：能拼出可跨窗口复用的地址时优先新窗口，开成功就不再有可见弹层
  if (tryOpenFilePreviewWindow(opts)) return;

  const { raw, viewer, name, hasFileId, size, mode } = buildPreviewPayload(opts);

  if (!raw && !viewer && !hasFileId) {
    window.$message?.warning('文件地址不存在');
    return;
  }

  const tooLarge = isFileTooLargeForOnlinePreview(size);

  state.fileName = name;
  state.fileHref = raw || viewer;
  state.viewerUrl = viewer || resolvePreviewFileUrl(raw);
  state.fileId = opts.fileId ?? null;
  state.title = opts.title || '文件预览';
  state.fileSize = size;
  state.skipOnline = tooLarge;
  state.skipReason = tooLarge ? tooLargePreviewMessage(size) : '';
  // 20261025-chenweihua：打开模式。默认只读，业务显式要编辑时才进 edit。
  state.mode = mode;
  state.show = true;

  if (tooLarge) {
    // 过大：不预热、不预拉
    cancelFlyfishPrefetch();
    window.$message?.warning(state.skipReason);
    return;
  }

  // 打开瞬间：引擎紧急预热 + 目标文件预拉（URL→File 预取池，open-file-viewer 最优先消费）
  // 20261110-chenweihua：PDF 由浏览器自带阅读器渲染，不进任何解析引擎 ——
  // 引擎脚本（open-file-viewer + Flyfish 合计 3MB 多）不必预热，但文件字节要在点击这一瞬间
  // 就开始下载：浏览器阅读器只等这一件事（弹窗侧把字节转成 blob 地址喂给 iframe）。
  const href = state.viewerUrl || state.fileHref;
  if (!isBrowserNativePdf(name)) prefetchFilePreviewEngines({ urgent: true });
  if (href && canPrefetchPool(name)) startFlyfishPrefetch(href, name);
}

/** 文件是否值得走 URL→File 预取池（open-file-viewer 或 Flyfish 任一引擎可能消费） */
function canPrefetchPool(name: string): boolean {
  return (
    (isOpenFileViewerEnabled() && isOpenFileViewerPreviewable(name)) ||
    (isFileViewerEnabled() && isFlyfishOfficePreviewable(name))
  );
}

export function closeFilePreview(): void {
  state.show = false;
  cancelFlyfishPrefetch();
  // 关闭动画后清空，便于引擎卸载与 GC
  window.setTimeout(() => {
    if (state.show) return;
    state.fileName = 'file';
    state.fileHref = '';
    state.viewerUrl = '';
    state.fileId = null;
    state.title = '文件预览';
    state.fileSize = null;
    state.skipOnline = false;
    state.skipReason = '';
    state.mode = 'view';
  }, 320);
}

/** 供 FilePreviewHost 绑定 */
export function useFilePreviewState() {
  return state;
}

export function downloadCurrentPreviewFile(): void {
  const url = state.viewerUrl || resolvePreviewFileUrl(state.fileHref);
  if (!url) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  const link = document.createElement('a');
  link.href = url;
  link.download = state.fileName || 'file';
  link.target = '_blank';
  link.rel = 'noopener';
  // 即使将来 isTrusted 语义变化，也不要被自动预览再次拦截
  link.setAttribute('data-no-file-preview', '');
  link.setAttribute('data-download-only', '');
  link.click();
}
