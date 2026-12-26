/**
 * 流程启动模块 API 服务
 * 创建时间：2026-04-28
 */
import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';
import type {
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
export function fetchProcessCategoryTree(): Promise<FlatResponseData<unknown, ProcessCategory[]>> {
  return request<ProcessCategory[]>({
    url: '/workflow/category/tree',
    method: 'get'
  });
}

/**
 * 加载所有流程分类树（包括未部署的）
 */
export function fetchProcessCategoryAllTree(
  params?: { isDeleted?: number }
): Promise<FlatResponseData<unknown, ProcessCategory[]>> {
  return request<ProcessCategory[]>({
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
export function fetchProcessDefinitionList(
  params: ProcessDefinitionQuery
): Promise<FlatResponseData<unknown, ProcessDefinition[]>> {
  return request<ProcessDefinition[]>({
    url: '/workflow/definition/list',
    method: 'get',
    params
  });
}

/**
 * 获取流程列表数量统计
 */
export function getProcessListNum(): Promise<FlatResponseData<unknown, ProcessListNum>> {
  return request<ProcessListNum>({
    url: '/workflow/definition/listNum',
    method: 'get'
  });
}

/**
 * 获取流程模型列表（包含已删除的）
 */
export function fetchProcessModelList(
  params: ProcessDefinitionQuery
): Promise<FlatResponseData<unknown, ProcessDefinition[]>> {
  return request<ProcessDefinition[]>({
    url: '/workflow/model/list',
    method: 'get',
    params
  });
}

/**
 * 删除流程定义
 */
export function deleteProcessDefinition(id: string): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: `/workflow/definition/${id}`,
    method: 'delete'
  });
}

/**
 * 恢复流程定义
 */
export function restoreProcessDefinition(id: string): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: `/workflow/definition/restore/${id}`,
    method: 'post'
  });
}

/**
 * 设置外部使用
 */
export function updateProcessExternalUse(params: {
  id: string;
  externalUse: number;
}): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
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
export function favoriteProcess(id: string): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: '/workflow/definition/favorite',
    method: 'post',
    params: { id }
  });
}

/**
 * 取消收藏
 */
export function cancelFavoriteProcess(id: string): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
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
export function startProcess(params: StartProcessParams): Promise<FlatResponseData<unknown, StartProcessResponse>> {
  return request<StartProcessResponse>({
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
export function fetchProcessInstanceList(
  params: ProcessInstanceQuery
): Promise<FlatResponseData<unknown, ProcessInstance[]>> {
  return request<ProcessInstance[]>({
    url: '/workflow/instance/list',
    method: 'get',
    params
  });
}

/**
 * 获取流程实例列表（旧版接口）
 */
export function fetchAllInstList(
  params: ProcessInstanceQuery
): Promise<FlatResponseData<unknown, ProcessInstance[]>> {
  return request<ProcessInstance[]>({
    url: '/workflow/process/instance/allList',
    method: 'get',
    params
  });
}

/**
 * 挂起流程实例
 */
export function processInstHoldUp(params: { instId: string; stepId: string }): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: '/workflow/process/instance/holdup',
    method: 'post',
    data: params
  });
}

/**
 * 终止流程实例
 */
export function stopProcessInst(instId: string, stepId: string): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: '/workflow/process/instance/stop',
    method: 'post',
    params: { instId, stepId }
  });
}

/**
 * 删除流程实例（软删除）
 */
export function deleteProcessInst(params: { instId: string }): Promise<FlatResponseData<unknown, void>> {
  // 20261130-chenweihua：后端 DeleteMapping 是 /{instId}/logic；原 /delete 会被
  // /{instId} 当成 instId="delete" 误命中，且真正的 ID 还放在 body 里
  return request<void>({
    url: `/workflow/process/instance/${params.instId}/logic`,
    method: 'delete'
  });
}

/**
 * 彻底删除流程实例
 */
export function deleteProcessInstThorough(params: { instId: string }): Promise<FlatResponseData<unknown, void>> {
  // 20261130-chenweihua：后端物理删除端点是 /{instId}/thorough-delete，不是 /delete/thorough
  return request<void>({
    url: `/workflow/process/instance/${params.instId}/thorough-delete`,
    method: 'delete'
  });
}

/**
 * 恢复已删除流程实例
 */
export function restoreProcessInst(params: { instId: string }): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: '/workflow/process/instance/restore',
    method: 'post',
    data: params
  });
}

/**
 * 增加临时经办人
 */
export function addTempSignUser(
  instId: string,
  stepId: string,
  userId: string
): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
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
}): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: '/workflow/task/transfer',
    method: 'post',
    data: params
  });
}

/**
 * 获取流程实例详情
 */
export function getInstProfile(
  procId: string,
  instId: string,
  stepId: string
): Promise<FlatResponseData<unknown, ProcessInstance>> {
  return request<ProcessInstance>({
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
export function fetchFlowReportStatistics(
  params?: FlowReportQuery
): Promise<FlatResponseData<unknown, FlowReportStatistics>> {
  return request<FlowReportStatistics>({
    url: '/workflow/report/statistics',
    method: 'get',
    params
  });
}

/**
 * 获取流程趋势数据
 */
export function fetchFlowReportTrend(
  params?: FlowReportQuery
): Promise<FlatResponseData<unknown, FlowReportTrend[]>> {
  return request<FlowReportTrend[]>({
    url: '/workflow/report/trend',
    method: 'get',
    params
  });
}

/**
 * 获取流程分类统计
 */
export function fetchFlowReportByCategory(
  params?: FlowReportQuery
): Promise<FlatResponseData<unknown, FlowCategoryData[]>> {
  return request<FlowCategoryData[]>({
    url: '/workflow/report/byCategory',
    method: 'get',
    params
  });
}

/**
 * 获取流程部门统计
 */
export function fetchFlowReportByDept(
  params?: FlowReportQuery
): Promise<FlatResponseData<unknown, FlowDeptData[]>> {
  return request<FlowDeptData[]>({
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
  FlatResponseData<
    unknown,
    {
      data: Array<{
        id: string;
        userName: string;
        content: string;
        createDate: string;
      }>;
      totalCount: number;
    }
  >
> {
  return request<{
    data: Array<{
      id: string;
      userName: string;
      content: string;
      createDate: string;
    }>;
    totalCount: number;
  }>({
    url: '/workflow/log/list',
    method: 'get',
    params
  });
}
