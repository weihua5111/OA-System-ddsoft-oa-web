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
export { getPreviewMaxFileBytes, isFileTooLargeForOnlinePreview, formatPreviewSizeLimit } from './preview-limits';
