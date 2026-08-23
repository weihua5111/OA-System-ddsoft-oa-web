/**
 * 业务组件 - 工作流组件
 * @description 工作流相关的业务组件
 * @date 2026-04-09
 *
 * 本目录包含工作流业务组件，按职责划分：
 * - flow/          # 流程相关（时间轴/流程图/意见管理）
 * - form/          # 表单相关（动态表单/富文本编辑器）
 * - attachment/    # 附件管理
 * - data/          # 数据关联选择器
 * - stamp/         # 用印管理
 *
 * 所有组件均为可复用单元，通过 props 接收数据，通过 emit 传递事件。
 *
 * 注：原 DynamicForm.vue 已于 2026-08-01 彻底移除，
 *     表单渲染统一使用 form-create（@form-create/element-ui），
 *     由 views/_business/workflow/workflow/form/components/FormCreateRenderer.vue 承载。
 */
export { default as BpmnEditor } from './BpmnEditor.vue';
export { default as ProcessTimeline } from './ProcessTimeline.vue';
export { default as ProcessDiagram } from './ProcessDiagram.vue';
export { default as FlowChart } from './FlowChart.vue';
export { default as OpinionTimeline } from './OpinionTimeline.vue';
export { default as OpinionManager } from './OpinionManager.vue';
export { default as RichTextEditor } from './RichTextEditor.vue';
export { default as AttachmentManager } from './AttachmentManager.vue';
export { default as RelatedDataSelector } from './RelatedDataSelector.vue';
export { default as RelatedDataManager } from './RelatedDataManager.vue';
export { default as StampManager } from './StampManager.vue';
export { default as GuideCreate } from './GuideCreate.vue';
export { default as PdfPreview } from './PdfPreview.vue';
export { default as WordExport } from './WordExport.vue';
