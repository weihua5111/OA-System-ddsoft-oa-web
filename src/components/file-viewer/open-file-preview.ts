import { reactive } from 'vue';
import { cancelFlyfishPrefetch, startFlyfishPrefetch } from './flyfish-prefetch';
import { prefetchFilePreviewEngines } from './prefetch-engines';
import { isFileTooLargeForOnlinePreview, tooLargePreviewMessage } from './preview-limits';
import {
  fileNameFromPath,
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

/**
 * 打开全站统一预览（图片 → open-file-viewer → Flyfish → kk → 下载）。
 * 任意业务：`import { openFilePreview } from '@/components/file-viewer'`
 */
export function openFilePreview(opts: OpenFilePreviewOptions): void {
  const raw = pickRawHref(opts);
  const viewer = (opts.viewerUrl && String(opts.viewerUrl).trim()) || resolvePreviewFileUrl(raw);
  const name =
    (opts.fileName && String(opts.fileName).trim()) || fileNameFromPath(raw) || fileNameFromPath(viewer) || '文件';

  if (!raw && !viewer && (opts.fileId === null || opts.fileId === undefined || opts.fileId === '')) {
    window.$message?.warning('文件地址不存在');
    return;
  }

  const size = opts.fileSize != null && Number.isFinite(Number(opts.fileSize)) ? Number(opts.fileSize) : null;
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
  state.mode = opts.mode === 'edit' ? 'edit' : 'view';
  state.show = true;

  if (tooLarge) {
    // 过大：不预热、不预拉
    cancelFlyfishPrefetch();
    window.$message?.warning(state.skipReason);
    return;
  }

  // 打开瞬间：引擎紧急预热 + 目标文件预拉（URL→File 预取池，open-file-viewer 最优先消费）
  prefetchFilePreviewEngines({ urgent: true });
  if (canPrefetchPool(name) && (state.viewerUrl || state.fileHref)) {
    startFlyfishPrefetch(state.viewerUrl || state.fileHref, name);
  }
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
