/**
 * 工作流API 适配器
 * @description 用于对接后端新增的工作流API，提供参数转换和统一返回格式
 */
import { request } from '@/service/request';
import type {
  StepDefinition,
  StepDefinitionQuery,
  GuideConfigStep,
  FlowButtonConfig,
  ConditionExpression,
  DataOperationItem,
  SerialNumberConfig,
  FormFieldAttriLink,
  WorkNameVariable,
  WorkNameTemplate,
  PageResp
} from '../api/workflow/types';

// ============================================================
// 步骤定义 API 适配
// ============================================================

/** 获取流程步骤（通过流程定义ID） */
export function fetchModelSteps(definitionId: string) {
  return request<StepDefinition[]>({
    url: '/workflow/step/definition/list',
    method: 'get',
    params: { definitionId }
  });
}

/** 获取步骤定义列表 */
export function fetchStepDefinitionList(params: StepDefinitionQuery) {
  return request<StepDefinition[]>({
    url: '/workflow/step/definition/list',
    method: 'get',
    params: {
      definitionId: params.definitionId,
      name: params.name
    }
  });
}

/** 获取步骤定义详情 */
export function fetchStepDefinitionDetail(stepId: string) {
  return request<StepDefinition>({
    url: '/workflow/step/definition/' + stepId,
    method: 'get'
  });
}

/** 保存步骤定义 */
export function fetchSaveStepDefinition(data: Partial<StepDefinition> & { definitionId: string }) {
  return request<string | number>({
    url: '/workflow/step/definition/save',
    method: 'post',
    data
  });
}

/** 批量保存步骤定义 */
export function fetchBatchSaveStepDefinition(data: {
  definitionId: string;
  steps: Partial<StepDefinition>[];
}) {
  return request<string | number>({
    url: '/workflow/step/definition/batch-save',
    method: 'post',
    data
  });
}

/** 删除步骤定义 */
export function fetchDeleteStepDefinition(stepId: string) {
  return request<void>({
    url: '/workflow/step/definition/' + stepId,
    method: 'delete'
  });
}

/** 更新步骤排序 */
export function fetchUpdateStepSort(data: {
  definitionId: string;
  stepIds: string[];
}) {
  return request<string | number>({
    url: '/workflow/step/definition/sort',
    method: 'put',
    data
  });
}

// ============================================================
// 引导配置 API 适配
// ============================================================

/** 获取流程引导配置列表 */
export function fetchGuideConfigList(definitionId: string) {
  return request<GuideConfigStep[]>({
    url: '/workflow/guide/config/list',
    method: 'get',
    params: { definitionId }
  });
}

/** 保存流程引导配置 */
export function fetchSaveGuideConfig(data: {
  definitionId: string;
  steps: GuideConfigStep[];
}) {
  return request<string | number>({
    url: '/workflow/guide/config/save',
    method: 'post',
    data
  });
}

/** 删除引导步骤 */
export function fetchDeleteGuideStep(stepId: string) {
  return request<string | number>({
    url: '/workflow/guide/config/step/' + stepId,
    method: 'delete'
  });
}

/** 批量保存引导步骤 */
export function fetchBatchSaveGuideSteps(data: {
  definitionId: string;
  steps: GuideConfigStep[];
}) {
  return request<string | number>({
    url: '/workflow/guide/config/batch-save',
    method: 'post',
    data
  });
}

// ============================================================
// 流程按钮配置 API 适配
// ============================================================

/** 获取流程按钮配置 */
export function fetchFlowButtonConfig(definitionId: string) {
  return request<FlowButtonConfig>({
    url: '/workflow/definition/button/config/' + definitionId,
    method: 'get'
  });
}

/** 保存流程按钮配置 */
export function fetchSaveFlowButtonConfig(data: {
  definitionId: string;
  config: FlowButtonConfig;
}) {
  return request<string | number>({
    url: '/workflow/definition/button/config',
    method: 'post',
    data
  });
}

// ============================================================
// 条件表达式 API 适配
// ============================================================

/** 获取流程条件表达式 */
export function fetchFlowConditionExpression(definitionId: string) {
  return request<ConditionExpression[]>({
    url: '/workflow/definition/condition/' + definitionId,
    method: 'get'
  });
}

/** 保存流程条件表达式 */
export function fetchSaveFlowConditionExpression(data: {
  definitionId: string;
  expressions: ConditionExpression[];
}) {
  return request<string | number>({
    url: '/workflow/definition/condition',
    method: 'post',
    data
  });
}

// ============================================================
// 数据操作配置 API 适配
// ============================================================

/** 获取流程数据操作配置 */
export function fetchDataOperationConfig(definitionId: string) {
  return request<DataOperationItem[]>({
    url: '/workflow/definition/data/operation/' + definitionId,
    method: 'get'
  });
}

/** 保存流程数据操作配置 */
export function fetchSaveDataOperationConfig(data: {
  definitionId: string;
  operations: DataOperationItem[];
}) {
  return request<string | number>({
    url: '/workflow/definition/data/operation',
    method: 'post',
    data
  });
}

// ============================================================
// 编号配置 API 适配
// ============================================================

/** 获取流程编号配置 */
export function fetchSerialNumberConfig(definitionId: string) {
  return request<SerialNumberConfig>({
    url: '/workflow/definition/serial/number/' + definitionId,
    method: 'get'
  });
}

/** 保存流程编号配置 */
export function fetchSaveSerialNumberConfig(data: {
  definitionId: string;
  config: SerialNumberConfig;
}) {
  return request<string | number>({
    url: '/workflow/definition/serial/number',
    method: 'post',
    data
  });
}

// ============================================================
// 表单字段属性链接 API 适配
// ============================================================

/** 获取表单字段属性链接配置 */
export function fetchFormFieldAttriLink(definitionId: string) {
  return request<FormFieldAttriLink[]>({
    url: '/workflow/definition/form/field/link/' + definitionId,
    method: 'get'
  });
}

/** 保存表单字段属性链接配置 */
export function fetchSaveFormFieldAttriLink(data: {
  definitionId: string;
  links: FormFieldAttriLink[];
}) {
  return request<string | number>({
    url: '/workflow/definition/form/field/link',
    method: 'post',
    data
  });
}

// ============================================================
// 表达式 API 适配
// ============================================================

/** 获取表达式变量列表 */
export function fetchExpressionVariables(params?: { definitionId?: string }) {
  return request<WorkNameVariable[]>({
    url: '/workflow/expression/variables',
    method: 'get',
    params
  });
}

/** 获取表达式模板列表 */
export function fetchExpressionTemplates() {
  return request<WorkNameTemplate[]>({
    url: '/workflow/expression/templates',
    method: 'get'
  });
}

/** 预览表达式结果 */
export function fetchPreviewExpression(data: {
  expression: string;
  formData?: Record<string, any>;
}) {
  return request<string>({
    url: '/workflow/expression/preview',
    method: 'post',
    data
  });
}

// ============================================================
// 模块导出
// ============================================================

export default {
  // 步骤定义
  fetchModelSteps,
  fetchStepDefinitionList,
  fetchStepDefinitionDetail,
  fetchSaveStepDefinition,
  fetchBatchSaveStepDefinition,
  fetchDeleteStepDefinition,
  fetchUpdateStepSort,
  // 引导配置
  fetchGuideConfigList,
  fetchSaveGuideConfig,
  fetchDeleteGuideStep,
  fetchBatchSaveGuideSteps,
  // 流程按钮配置
  fetchFlowButtonConfig,
  fetchSaveFlowButtonConfig,
  // 条件表达式
  fetchFlowConditionExpression,
  fetchSaveFlowConditionExpression,
  // 数据操作配置
  fetchDataOperationConfig,
  fetchSaveDataOperationConfig,
  // 编号配置
  fetchSerialNumberConfig,
  fetchSaveSerialNumberConfig,
  // 表单字段属性链接
  fetchFormFieldAttriLink,
  fetchSaveFormFieldAttriLink,
  // 表达式
  fetchExpressionVariables,
  fetchExpressionTemplates,
  fetchPreviewExpression
};
