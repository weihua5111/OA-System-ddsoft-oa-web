/**
 * 业务组件统一导出入口
 * @description 将所有业务组件按领域统一导出，便于按需引入
 * @date 2026-04-09
 *
 * 【目录结构】
 * business/
 *  ├─ workflow/        # 工作流组件
 *  │   ├─ index.ts
 *  │   ├─ BpmnEditor.vue
 *  │   ├─ ProcessTimeline.vue
 *  │   ├─ ProcessDiagram.vue
 *  │   ├─ FlowChart.vue
 *  │   ├─ OpinionTimeline.vue
 *  │   ├─ OpinionManager.vue
 *  │   ├─ RichTextEditor.vue
 *  │   ├─ AttachmentManager.vue
 *  │   ├─ RelatedDataSelector.vue
 *  │   ├─ RelatedDataManager.vue
 *  │   ├─ StampManager.vue
 *  │   ├─ GuideCreate.vue
 *  │   ├─ PdfPreview.vue
 *  │   └─ WordExport.vue
 *  └─ README.md
 *
 * 注：流程表单渲染统一使用 form-create（@form-create/element-ui），
 *     由 FormCreateRenderer.vue 组件承载，原 DynamicForm.vue 已于 2026-08-01 彻底移除。
 */
export * from './workflow';
export * from './gantt';
