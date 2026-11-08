/**
 * Workflow Utils 工具模块
 * 导出 BPMN 编辑器相关的工具函数
 */

// BPMN 转换工具
export {
  flowableJsonToBpmnXml,
  bpmnXmlToFlowableJson,
  getDefaultBpmnXml,
  getDefaultFlowableJson,
  validateBpmnXml,
  validateFlowableJson
} from './bpmn-converter';

export type {
  Bounds,
  StencilRef,
  OutgoingRef,
  TargetRef,
  FlowableShapeProperties,
  FlowableShape,
  FlowableProcessProperties,
  FlowableJson
} from './bpmn-converter';

// 自闭合标签展开（保存出口与 saveXML 钩子共用同一份实现）
export { expandSelfClosingTags } from './self-closing-tags';

// 中文翻译
export { default as customTranslate, getTranslations, addTranslations, t, add } from './custom-translate';

// 自定义 ContextPadProvider（把"Append task"改为"Append user task"）
export { default as customContextPad } from './custom-context-pad';

// BPMN API
export {
  getModelEditorJson,
  getModel,
  saveModelEditorJson,
  saveModelInfo,
  getModelList,
  deleteModel,
  deployModel
} from './bpmn-api';

export type { ModelEditorJsonResp, ModelInfo, ModelListQuery, ModelListResp, SaveModelParams } from './bpmn-api';
