/**
 * 流程定义 API
 */
import { request } from '@/service/request';
import type {
  FlowDefinition,
  FlowDefinitionQuery,
  FlowDefinitionListResp,
  FlowDefinitionDetail,
  PageResp,
} from './types';

// ============================================================
// 类型定义
// ============================================================

/** 流程定义查询参数 */
export interface DefinitionPageQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  categoryId?: string;
  cateId?: string;
  status?: string;
}

function normalizeDefinitionQuery(params?: DefinitionPageQuery): DefinitionPageQuery | undefined {
  if (!params) return undefined;

  const categoryId = params.categoryId || params.cateId;

  return {
    ...params,
    categoryId,
    pageNum: params.pageNum || 1,
    pageSize: params.pageSize || 10,
    cateId: undefined
  };
}

/** 流程定义记录 */
export interface DefinitionRecord {
  id: string;
  key: string;
  name: string;
  version: number;
  description?: string;
  categoryId?: string;
  categoryName?: string;
  deploymentId: string;
  suspended: boolean;
  createTime?: string;
  updateTime?: string;
  formId?: string;
  formName?: string;
}

// ============================================================
// 流程定义 API
// ============================================================

/**
 * 获取流程定义列表
 * @description 分页获取流程定义列表
 */
export function fetchDefinitionList(params?: DefinitionPageQuery) {
  return request<FlowDefinitionListResp>({
    url: '/workflow/definition/list',
    method: 'get',
    params: normalizeDefinitionQuery(params),
  });
}

/**
 * 获取流程定义详情
 * @description 根据ID获取流程定义详情
 */
export function fetchDefinitionDetail(id: string) {
  return request<FlowDefinition>({
    url: '/workflow/definition/' + id,
    method: 'get',
  });
}

/**
 * 获取流程定义XML
 * @description 获取流程定义的BPMN XML
 */
export function fetchDefinitionXml(id: string) {
  return request<string>({
    url: '/workflow/definition/' + id + '/xml',
    method: 'get',
  });
}

/**
 * 获取流程图数据
 * @description 获取流程定义的图形数据
 */
export function fetchDefinitionImage(id: string) {
  return request({
    url: '/workflow/definition/' + id + '/image',
    method: 'get',
    responseType: 'blob',
  });
}

/**
 * 挂起流程定义
 * @description 挂起指定的流程定义
 */
export function fetchSuspendDefinition(id: string) {
  return request<void>({
    url: '/workflow/definition/' + id + '/suspend',
    method: 'put',
  });
}

/**
 * 激活流程定义
 * @description 激活指定的流程定义
 */
export function fetchActivateDefinition(id: string) {
  return request<void>({
    url: '/workflow/definition/' + id + '/activate',
    method: 'put',
  });
}

/**
 * 删除流程定义
 * @description 删除指定的流程定义
 */
export function fetchDeleteDefinition(id: string, cascade?: boolean) {
  return request<void>({
    url: '/workflow/definition/' + id,
    method: 'delete',
    params: cascade !== undefined ? { cascade } : undefined,
  });
}

/**
 * 转换流程定义
 * @description 将模型转换为流程定义
 */
export function fetchConvertDefinition(modelId: string | number) {
  return request<{ definitionId: string }>({
    url: '/workflow/definition/convert/' + modelId,
    method: 'post',
  });
}

/**
 * 获取所有流程定义列表
 * @description 获取所有已发布的流程定义（不分页）
 */
export function fetchAllDefinitions() {
  return request<FlowDefinition[]>({
    url: '/workflow/definition/all',
    method: 'get',
  });
}

/**
 * 获取流程定义数量统计
 */
export function fetchDefinitionCount(params?: {
  categoryId?: string;
}) {
  return request<{
    total: number;
    active: number;
    suspended: number;
  }>({
    url: '/workflow/definition/count',
    method: 'get',
    params,
  });
}

/**
 * 获取流程定义扩展详情
 */
export function fetchDefinitionExtDetail(id: string) {
  return request<FlowDefinitionDetail>({
    url: '/workflow/definition/' + id + '/ext',
    method: 'get',
  });
}

/**
 * 保存流程定义扩展信息
 */
export function fetchSaveDefinitionExt(data: {
  definitionId: string;
  icon?: string;
  color?: string;
  defaultUrgency?: string;
  formId?: string;
  externalUse?: boolean;
}) {
  return request<void>({
    url: '/workflow/definition/ext',
    method: 'put',
    data,
  });
}
