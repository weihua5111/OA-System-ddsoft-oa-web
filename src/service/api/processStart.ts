/**
 * 流程启动模块 API 服务
 * 创建时间：2026-04-28
 */
import { request } from '@/service/request';
import type {
  ApiResult,
  FlowCategoryData,
  FlowDeptData,
  FlowReportQuery,
  FlowReportStatistics,
  FlowReportTrend,
  ProcessCategory,
  ProcessDefinition,
  ProcessDefinitionQuery,
  ProcessInstance,
  ProcessInstanceQuery,
  ProcessListNum,
  StartProcessParams,
  StartProcessResponse
} from '@/types/api/processStart';

/**
 * 流程分类接口
 */

/**
 * 加载流程分类树
 */
export function fetchProcessCategoryTree(): Promise<ApiResult<ProcessCategory[]>> {
  return request({
    url: '/workflow/category/tree',
    method: 'get'
  });
}

/**
 * 加载所有流程分类树（包括未部署的）
 */
export function fetchProcessCategoryAllTree(params?: { isDeleted?: number }): Promise<ApiResult<ProcessCategory[]>> {
  return request({
    url: '/workflow/category/allTree',
    method: 'get',
    params
  });
}

/**
 * 流程定义接口
 */

/**
 * 获取流程列表
 */
export function fetchProcessDefinitionList(params: ProcessDefinitionQuery): Promise<ApiResult<ProcessDefinition[]>> {
  return request({
    url: '/workflow/definition/list',
    method: 'get',
    params
  });
}

/**
 * 获取流程列表数量统计
 */
export function getProcessListNum(): Promise<ApiResult<ProcessListNum>> {
  return request({
    url: '/workflow/definition/listNum',
    method: 'get'
  });
}

/**
 * 获取流程模型列表（包含已删除的）
 */
export function fetchProcessModelList(params: ProcessDefinitionQuery): Promise<ApiResult<ProcessDefinition[]>> {
  return request({
    url: '/workflow/model/list',
    method: 'get',
    params
  });
}

/**
 * 删除流程定义
 */
export function deleteProcessDefinition(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/workflow/definition/${id}`,
    method: 'delete'
  });
}

/**
 * 恢复流程定义
 */
export function restoreProcessDefinition(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/workflow/definition/restore/${id}`,
    method: 'post'
  });
}

/**
 * 设置外部使用
 */
export function updateProcessExternalUse(params: { id: string; externalUse: number }): Promise<ApiResult<void>> {
  return request({
    url: '/workflow/definition/externalUse',
    method: 'put',
    params
  });
}

/**
 * 收藏接口
 */

/**
 * 收藏流程
 */
export function favoriteProcess(id: string): Promise<ApiResult<void>> {
  return request({
    url: '/workflow/definition/favorite',
    method: 'post',
    params: { id }
  });
}

/**
 * 取消收藏
 */
export function cancelFavoriteProcess(id: string): Promise<ApiResult<void>> {
  return request({
    url: '/workflow/definition/favorite/cancel',
    method: 'post',
    params: { id }
  });
}

/**
 * 流程启动接口
 */

/**
 * 发起流程
 */
export function startProcess(params: StartProcessParams): Promise<ApiResult<StartProcessResponse>> {
  return request({
    url: '/workflow/process/start',
    method: 'post',
    data: params
  });
}

/**
 * 流程实例接口
 */

/**
 * 获取流程实例列表（流程监控）
 */
export function fetchProcessInstanceList(params: ProcessInstanceQuery): Promise<ApiResult<ProcessInstance[]>> {
  return request({
    url: '/workflow/instance/list',
    method: 'get',
    params
  });
}

/**
 * 获取流程实例列表（旧版接口）
 */
export function fetchAllInstList(params: ProcessInstanceQuery): Promise<ApiResult<ProcessInstance[]>> {
  return request({
    url: '/workflow/process/instance/allList',
    method: 'get',
    params
  });
}

/**
 * 挂起流程实例
 */
export function processInstHoldUp(params: { instId: string; stepId: string }): Promise<ApiResult<void>> {
  return request({
    url: '/workflow/process/instance/holdup',
    method: 'post',
    data: params
  });
}

/**
 * 终止流程实例
 */
export function stopProcessInst(instId: string, stepId: string): Promise<ApiResult<void>> {
  return request({
    url: '/workflow/process/instance/stop',
    method: 'post',
    params: { instId, stepId }
  });
}

/**
 * 删除流程实例（软删除）
 */
export function deleteProcessInst(params: { instId: string }): Promise<ApiResult<void>> {
  // 20261130-chenweihua：后端 DeleteMapping 是 /{instId}/logic；原 /delete 会被
  // /{instId} 当成 instId="delete" 误命中，且真正的 ID 还放在 body 里
  return request({
    url: `/workflow/process/instance/${params.instId}/logic`,
    method: 'delete'
  });
}

/**
 * 彻底删除流程实例
 */
export function deleteProcessInstThorough(params: { instId: string }): Promise<ApiResult<void>> {
  // 20261130-chenweihua：后端物理删除端点是 /{instId}/thorough-delete，不是 /delete/thorough
  return request({
    url: `/workflow/process/instance/${params.instId}/thorough-delete`,
    method: 'delete'
  });
}

/**
 * 恢复已删除流程实例
 */
export function restoreProcessInst(params: { instId: string }): Promise<ApiResult<void>> {
  return request({
    url: '/workflow/process/instance/restore',
    method: 'post',
    data: params
  });
}

/**
 * 增加临时经办人
 */
export function addTempSignUser(instId: string, stepId: string, userId: string): Promise<ApiResult<void>> {
  return request({
    url: '/workflow/task/add-temp-sign',
    method: 'post',
    data: { instId, stepId, userId }
  });
}

/**
 * 转交流程
 */
export function transferProcess(params: {
  instId: string;
  taskId: string;
  stepId: string;
  userId: string;
}): Promise<ApiResult<void>> {
  return request({
    url: '/workflow/task/transfer',
    method: 'post',
    data: params
  });
}

/**
 * 获取流程实例详情
 */
export function getInstProfile(procId: string, instId: string, stepId: string): Promise<ApiResult<ProcessInstance>> {
  return request({
    url: '/workflow/process/instance/profile',
    method: 'get',
    params: { procId, instId, stepId }
  });
}

/**
 * 流程报表接口
 */

/**
 * 获取流程统计概览
 */
export function fetchFlowReportStatistics(params?: FlowReportQuery): Promise<ApiResult<FlowReportStatistics>> {
  return request({
    url: '/workflow/report/statistics',
    method: 'get',
    params
  });
}

/**
 * 获取流程趋势数据
 */
export function fetchFlowReportTrend(params?: FlowReportQuery): Promise<ApiResult<FlowReportTrend[]>> {
  return request({
    url: '/workflow/report/trend',
    method: 'get',
    params
  });
}

/**
 * 获取流程分类统计
 */
export function fetchFlowReportByCategory(params?: FlowReportQuery): Promise<ApiResult<FlowCategoryData[]>> {
  return request({
    url: '/workflow/report/byCategory',
    method: 'get',
    params
  });
}

/**
 * 获取流程部门统计
 */
export function fetchFlowReportByDept(params?: FlowReportQuery): Promise<ApiResult<FlowDeptData[]>> {
  return request({
    url: '/workflow/report/byDept',
    method: 'get',
    params
  });
}

/**
 * 流程操作日志接口
 */

/**
 * 获取流程操作日志列表
 */
export function getFlowLogList(params: {
  userName?: string;
  content?: string;
  startDate?: string;
  endDate?: string;
  pageNo?: number;
  pageSize?: number;
}): Promise<
  ApiResult<{
    data: Array<{
      id: string;
      userName: string;
      content: string;
      createDate: string;
    }>;
    totalCount: number;
  }>
> {
  return request({
    url: '/workflow/log/list',
    method: 'get',
    params
  });
}
