import { request } from '@/service/request';
import type { ApiResult, PageResult } from '#/global';

/** 获取流程模型列表 */
export function fetchGetModelList(params: {
  pageNo?: number;
  pageSize?: number;
  name?: string;
  marketGroup?: string;
  type?: string;
  industry?: string;
  pricing?: string;
}) {
  return request.get<ApiResult<any[]>>('/flow/model/list', { params });
}

/** 获取流程详情 */
export function fetchGetProcessDetails(params: { id: number }) {
  return request.get<ApiResult<any>>('/flow/model/details', { params });
}

/** 安装流程 */
export function fetchInstallProcess(params: { id: number }) {
  return request.post<ApiResult<void>>('/flow/model/install', params);
}

/** 加载流程分类 */
export function fetchLoadProcates() {
  return request.get<ApiResult<any[]>>('/flow/category/tree');
}

// ========== 信号事件 ==========

/** 发送信号事件（指定执行实例） */
export function fetchSendSignal(params: { signalName: string; executionId?: string; variables?: Record<string, any> }) {
  return request.post<ApiResult<any>>('/workflow/signal/send', params);
}

/** 全局广播信号事件 */
export function fetchBroadcastSignal(params: { signalName: string; variables?: Record<string, any> }) {
  return request.post<ApiResult<any>>('/workflow/signal/broadcast', params);
}

// ========== 定时器 ==========

/** 查询流程实例的定时器任务 */
export function fetchGetTimerJobsByProcessInstance(params: { procInstId: string }) {
  return request.get<ApiResult<any[]>>('/workflow/timer/process-instance', { params });
}

/** 查询执行实例的定时器任务 */
export function fetchGetTimerJobsByExecution(params: { executionId: string }) {
  return request.get<ApiResult<any[]>>('/workflow/timer/execution', { params });
}

/** 查询活动的定时器任务 */
export function fetchGetTimerJobsByActivity(params: { activityId: string }) {
  return request.get<ApiResult<any[]>>('/workflow/timer/activity', { params });
}

/** 查询所有待处理定时器任务 */
export function fetchGetPendingTimerJobs() {
  return request.get<ApiResult<any[]>>('/workflow/timer/pending');
}

/** 执行定时器任务 */
export function fetchExecuteTimerJob(params: { jobId: string }) {
  return request.post<ApiResult<void>>('/workflow/timer/execute', params);
}

/** 删除定时器任务 */
export function fetchDeleteTimerJob(params: { jobId: string }) {
  return request.delete<ApiResult<void>>('/workflow/timer/delete', params);
}

// ========== 多实例 ==========

/** 查询多实例状态 */
export function fetchGetMultiInstanceStatus(params: { procInstId: string; activityId: string }) {
  return request.get<ApiResult<any>>('/workflow/multi-instance/status', { params });
}

/** 动态添加多实例用户 */
export function fetchAddMultiInstanceUsers(params: { procInstId: string; activityId: string; userIds: string[] }) {
  return request.post<ApiResult<void>>('/workflow/multi-instance/add-users', params);
}

// ========== DMN ==========

/** 获取 DMN 引擎信息 */
export function fetchGetDmnEngineInfo() {
  return request.get<ApiResult<any>>('/workflow/dmn/engine-info');
}
