/**
 * 轻量入口：业务只应从此文件拿 openFilePreview / FilePreviewHost。
 * kk / Flyfish 引擎勿从本 barrel 同步导出，避免拖进业务 chunk；
 * Cascade 内用 defineAsyncComponent 按需加载。
 */
export { default as CascadeFilePreviewModal } from './CascadeFilePreviewModal.vue';
export { default as FilePreviewHost } from './FilePreviewHost.vue';
export {
  resolvePreviewFileUrl,
  resolveViewerFetchUrl,
  isFlyfishOfficePreviewable,
  isFileViewerEnabled,
  isOpenFileViewerEnabled,
  isOpenFileViewerPreviewable,
  /** 20261114-chenweihua：思维导图（.xmind/.smm/.mind/.mm）判定，业务据此决定是否注入保存回调 */
  isMindMapFile,
  fileNameFromPath
} from './resolve-file-url';
export {
  resolveKkFilePreview,
  resolveKkPreviewBySourceUrl,
  toKkAccessibleFileUrl,
  buildKkOnlinePreviewUrl
} from './kk-preview-api';
export {
  openFilePreview,
  closeFilePreview,
  downloadCurrentPreviewFile,
  useFilePreviewState,
  type OpenFilePreviewOptions
} from './open-file-preview';
export {
  installFilePreviewAutoOpen,
  uninstallFilePreviewAutoOpen,
  isFilePreviewAutoOpenInstalled,
  looksLikeAutoPreviewUrl
} from './file-preview-auto';
export { prefetchFilePreviewEngines, warmPreviewOnIntent } from './prefetch-engines';
export { ensureKkAvailability, syncKkStatusFromBackend, isKkLikelyAvailable } from './kk-availability';
/**
 * 20261025-chenweihua：OnlyOffice 状态相关。
 *
 * <p>业务侧需要「这个文件能不能用 OnlyOffice 编辑」时从这里取，
 * 不要自己另写一份扩展名清单 —— 两份清单必然漂移。</p>
 */
export {
  isOnlyOfficeEditable,
  isOnlyOfficeLikelyAvailable,
  isOnlyOfficePreviewable,
  syncOnlyOfficeStatusFromBackend,
  getOnlyOfficeUnavailableReason
} from './onlyoffice-availability';
export { getPreviewMaxFileBytes, isFileTooLargeForOnlinePreview, formatPreviewSizeLimit } from './preview-limits';
