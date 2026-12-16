/**
 * Studio stores 统一出口
 *
 * 20260916-chenweihua
 * 依赖：stores/document.ts、stores/ui.ts、stores/prefs.ts、stores/viewport.ts、stores/selection.ts
 * 被依赖：studio 模块内的视图与组件
 * 约束：外部只从这里引入，不直接深入子文件 ——
 *       后续若要按视图拆分或重命名文件，只需改本文件，调用方不受影响。
 */

export { createPage, useDocumentStore } from './document';
export type { ComponentGeometry, CanvasRevisionMap, DocumentLoadPayload, PageRevisionMap } from './document';
export { DEFAULT_PREFS, readPrefs, readThemeMode, usePrefsStore } from './prefs';
export type { StudioPrefs } from './prefs';
export { useUiStore } from './ui';
export { useViewportStore } from './viewport';
export { useSelectionStore } from './selection';
export { useTransientStore } from './transient';
export type { DragBatchPayload, DragMember, LayoutInsertLine } from './transient';
export { useContainerNavStore } from './containerNav';
export { useToolStore } from './tool';
export type { ShapeTypeId, StudioToolId } from './tool';
export { useHistoryStore } from './history';
export { useGuidesStore } from './guides';
export type { TransientGuide } from './guides';
export { useClipboardStore } from './clipboard';
export { useVectorEditStore } from './vectorEdit';
