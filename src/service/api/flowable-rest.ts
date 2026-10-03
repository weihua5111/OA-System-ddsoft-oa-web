import { request } from '@/service/request';
import type { ApiResult } from '#/global';

/**
 * Flowable 官方 REST API 封装。
 * <p>接入路径: /flowable-api/*
 * <p>安全模式: 由 Sa-Token 统一鉴权（Flowable REST 自带 Basic Auth 已禁用）。
 *
 * 使用示例:
 *   import { fetchProcessDefinitions, fetchRuntimeProcessInstances } from '@/service/api/flowable-rest';
 *   const defs = await fetchProcessDefinitions();
 */

// ========== Repository API ==========

/** 查询流程定义列表 */
export function fetchProcessDefinitions(params?: {
  key?: string;
  name?: string;
  category?: string;
  page?: number;
  size?: number;
}) {
  return request.get<ApiResult<any>>('/process-api/repository/process-definitions', { params });
}

/** 获取流程定义详情 */
export function fetchProcessDefinition(id: string) {
  return request.get<ApiResult<any>>(`/process-api/repository/process-definitions/${id}`);
}

/** 获取流程定义 BPMN XML */
export function fetchProcessDefinitionBpmnXml(id: string) {
  return request.get<ApiResult<any>>(`/process-api/repository/process-definitions/${id}/resourcedata`);
}

/** 删除流程定义 */
export function fetchDeleteProcessDefinition(id: string) {
  return request.delete<ApiResult<void>>(`/process-api/repository/process-definitions/${id}`);
}

/** 激活/挂起流程定义 */
export function fetchUpdateProcessDefinitionState(id: string, action: 'activate' | 'suspend') {
  return request.put<ApiResult<any>>(`/process-api/repository/process-definitions/${id}`, { action });
}

// ========== Runtime API ==========

/** 查询运行中的流程实例 */
export function fetchRuntimeProcessInstances(params?: {
  processDefinitionKey?: string;
  businessKey?: string;
  page?: number;
  size?: number;
}) {
  return request.get<ApiResult<any>>('/process-api/runtime/process-instances', { params });
}

/** 获取流程实例详情 */
export function fetchRuntimeProcessInstance(id: string) {
  return request.get<ApiResult<any>>(`/process-api/runtime/process-instances/${id}`);
}

/** 启动流程实例 */
export function fetchStartProcessInstance(params: {
  processDefinitionKey?: string;
  processDefinitionId?: string;
  businessKey?: string;
  variables?: Array<{ name: string; value: any; type?: string }>;
}) {
  return request.post<ApiResult<any>>('/process-api/runtime/process-instances', params);
}

/** 删除流程实例 */
export function fetchDeleteProcessInstance(id: string) {
  return request.delete<ApiResult<void>>(`/process-api/runtime/process-instances/${id}`);
}

// ========== Tasks API ==========

/** 查询任务列表 */
export function fetchTasks(params?: {
  assignee?: string;
  candidateUser?: string;
  processInstanceId?: string;
  page?: number;
  size?: number;
}) {
  return request.get<ApiResult<any>>('/process-api/runtime/tasks', { params });
}

/** 获取任务详情 */
export function fetchTask(id: string) {
  return request.get<ApiResult<any>>(`/process-api/runtime/tasks/${id}`);
}

/** 完成任务 */
export function fetchCompleteTask(
  id: string,
  params?: {
    variables?: Array<{ name: string; value: any; type?: string }>;
  }
) {
  return request.post<ApiResult<any>>(`/process-api/runtime/tasks/${id}`, params);
}

/** 拾取任务 */
export function fetchClaimTask(id: string, userId: string) {
  return request.post<ApiResult<any>>(`/process-api/runtime/tasks/${id}`, { action: 'claim', assignee: userId });
}

/** 归还任务 */
export function fetchUnclaimTask(id: string) {
  return request.post<ApiResult<any>>(`/process-api/runtime/tasks/${id}`, { action: 'unclaim' });
}

// ========== History API ==========

/** 查询历史流程实例 */
export function fetchHistoricProcessInstances(params?: {
  processDefinitionKey?: string;
  finished?: boolean;
  page?: number;
  size?: number;
}) {
  return request.get<ApiResult<any>>('/process-api/history/historic/process-instances', { params });
}

/** 查询历史任务 */
export function fetchHistoricTaskInstances(params?: {
  processInstanceId?: string;
  finished?: boolean;
  page?: number;
  size?: number;
}) {
  return request.get<ApiResult<any>>('/process-api/history/historic/task-instances', { params });
}

// ========== DMN API ==========

/** 查询决策表列表 */
export function fetchDecisionTables(params?: { key?: string; name?: string; page?: number; size?: number }) {
  return request.get<ApiResult<any>>('/dmn-api/dmn/repositories/decision-tables', { params });
}

/** 执行决策表 */
export function fetchExecuteDecisionTable(
  id: string,
  params: {
    variables?: Array<{ name: string; value: any; type?: string }>;
  }
) {
  return request.post<ApiResult<any>>(`/dmn-api/dmn/decision-tables/${id}`, params);
}
