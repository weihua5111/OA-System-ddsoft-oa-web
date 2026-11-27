/**
 * 轻量入口：业务只应从此文件拿 openFilePreview / FilePreviewHost。
 * kk / Flyfish 引擎勿从本 barrel 同步导出，避免拖进业务 chunk；
 * Cascade 内用 defineAsyncComponent 按需加载。
 *
 * 20261127-chenweihua-性能优化：桶里的两个组件改为 defineAsyncComponent 导出。
 * 原先静态 re-export 会让每个只用 openFilePreview 一个函数的业务 chunk
 * 都静态依赖整条预览链（Cascade -> PreviewWatermark -> auth store -> route store，
 * 实测多 190+ 个模块），流程详情页就在其中。组件用法（模板里直接写标签）不变。
 */
import { defineAsyncComponent } from 'vue';

export const CascadeFilePreviewModal = defineAsyncComponent(() => import('./CascadeFilePreviewModal.vue'));
export const FilePreviewHost = defineAsyncComponent(() => import('./FilePreviewHost.vue'));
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
  /** 20261126-chenweihua：只尝试新标签页打开（同步、保住用户手势），开不出来返回 false 由调用方兜底 */
  tryOpenFilePreviewWindow,
  closeFilePreview,
  downloadCurrentPreviewFile,
  useFilePreviewState,
  type OpenFilePreviewOptions
} from './open-file-preview';
/**
 * 20261113-chenweihua：Office 文档进「编辑主区页」的入口。
 *
 * <p>与 openFilePreview 分工明确：这个用于「在工作区里打开/编辑一份文档」，
 * 会占一个页签；openFilePreview 仍是全站「看一眼」的弹层通道。
 * 返回 false 表示类型不支持，调用方原样降级即可。</p>
 */
export { canOpenInEditor, openOfficeDocument } from './open-office-document';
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
