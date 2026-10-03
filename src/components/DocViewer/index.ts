/**
 * DocViewer - 文档预览组件
 *
 * 统一导出所有文档预览相关组件和工具函数
 */

// 主组件
export { default as DocViewer } from './DocViewer.vue';

// 子组件（按需引入）
export { default as PdfViewer } from './PdfViewer.vue';
export { default as WordViewer } from './WordViewer.vue';
export { default as ExcelViewer } from './ExcelViewer.vue';
export { default as PptViewer } from './PptViewer.vue';
export { default as TextViewer } from './TextViewer.vue';

// 类型和工具
export {
  DocViewerProps,
  DocType,
  DocInfo,
  SUPPORTED_TYPES,
  TYPE_EXTENSIONS,
  TYPE_MIME,
  detectDocType,
  formatFileSize
} from './types';
