/**
 * Workflow 组件单元测试索引
 * @description 汇总所有 Workflow 相关组件测试
 *
 * 测试组件列表:
 * - BpmnEditor: BPMN 流程编辑器
 * - BpmnViewer: BPMN 流程图查看器
 * - ProcessTimeline: 流程时间线
 * - ProcessDiagram: 流程图
 * - OpinionTimeline: 审批意见时间线
 * - OpinionManager: 快捷意见管理
 * - FlowChart: 流程统计图表
 */

// 导出所有测试文件以方便运行
export { default as BpmnEditorTests } from './BpmnEditor.test';
export { default as ProcessTimelineTests } from './ProcessTimeline.test';
export { default as ProcessDiagramTests } from './ProcessDiagram.test';
export { default as OpinionTimelineTests } from './OpinionTimeline.test';
export { default as OpinionManagerTests } from './OpinionManager.test';
