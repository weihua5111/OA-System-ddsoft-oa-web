/**
 * Office 预览组件 - 统一导出
 *
 * @example 引入组件
 * ```vue
 * import { OfficePreview, EmbedPreview, OfficePdfPreview } from '@/components/office';
 * ```
 *
 * @example 引入 API
 * ```ts
 * import { getOfficePreviewConfig, convertOfficeDocument } from '@/service/api/office/preview';
 * ```
 */

// ==================== 组件导出 ====================
export { default as OfficePreview } from './OfficePreview.vue';
export { default as EmbedPreview } from './EmbedPreview.vue';
export { default as OfficePdfPreview } from './OfficePdfPreview.vue';

// ==================== 类型导出 ====================
export type { PreviewMode, OfficeDocType } from './OfficePreview.vue';
