/**
 * 流程实例 API
 */
import { request } from '@/service/request';
import type {
  FlowInstance,
  FlowInstanceQuery,
  PageResp,
  TimelineData,
} from './types';

// ============================================================
// 类型定义
// ============================================================

/** 流程实例查询参数 */
export interface InstancePageQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  definitionId?: string;
  categoryId?: string;
  status?: string;
  starterId?: string;
  startDateFrom?: string;
  startDateTo?: string;
}

/** 流程实例记录 */
export interface InstanceRecord {
  id: string;
  definitionId: string;
  definitionKey?: string;
  definitionName?: string;
  title: string;
  businessKey?: string;
  sn?: string;
  status: number;
  urgency?: string;
  starterId?: string;
  starterName?: string;
  deptId?: string;
  deptName?: string;
  startTime?: string;
  endTime?: string;
  currentStepId?: string;
  currentStepName?: string;
  suspended?: boolean;
}

/** 流程追溯节点 */
export interface TraceNode {
  stepKey: string;
  stepName: string;
  assignee?: string;
  assigneeName?: string;
  startTime?: string;
  endTime?: string;
  status: 'pending' | 'completed' | 'rejected';
  comment?: string;
}

/** 流程发起参数 */
export interface StartInstanceParams {
  definitionId: string;
  title?: string;
  urgency?: string;
  formData?: Record<string, any>;
  variables?: Record<string, any>;
  firstAssigneeId?: string;
}

// ============================================================
// 流程实例 API
// ============================================================

/**
 * 获取流程实例列表
 * @description 分页获取流程实例列表
 */
export function fetchInstanceList(params?: InstancePageQuery) {
  return request<PageResp<FlowInstance>>({
    url: '/workflow/instance/page',
    method: 'get',
    params,
  });
}

/**
 * 获取我的申请列表
 * @description 分页获取当前用户的申请记录
 */
export function fetchMyApplyList(params?: InstancePageQuery) {
  return request<PageResp<FlowInstance>>({
    url: '/workflow/instance/my-apply',
    method: 'get',
    params,
  });
}

/**
 * 获取流程状况
 * @description 获取流程实例的完整信息，包含步骤、表单等
 */
export function fetchFlowProfile(instanceId: string, taskId?: string) {
  return request({
    url: '/workflow/instance/' + instanceId + '/profile',
    method: 'get',
    params: taskId ? { taskId } : undefined,
  });
}

/**
 * 获取流程实例详情
 * @description 获取流程实例详细详情
 */
export function fetchInstanceDetail(id: string) {
  return request<FlowInstance>({
    url: '/workflow/instance/' + id,
    method: 'get',
  });
}

/**
 * 启动流程
 * @description 发起一个新的流程实例
 */
export function fetchStartInstance(data: StartInstanceParams) {
  return request<{ instanceId: string; taskId?: string; sn?: string }>({
    url: '/workflow/instance/start',
    method: 'post',
    data,
  });
}

/**
 * 撤回流程
 * @description 撤回我发起的流程
 */
export function fetchWithdrawInstance(data: {
  instanceId: string;
  opinion?: string;
}) {
  return request<void>({
    url: '/workflow/instance/withdraw',
    method: 'post',
    data,
  });
}

/**
 * 取消流程
 * @description 取消流程实例
 */
export function fetchCancelInstance(instanceId: string, reason?: string) {
  return request<void>({
    url: '/workflow/instance/' + instanceId + '/cancel',
    method: 'delete',
    data: { reason },
  });
}

/**
 * 删除流程实例
 * @description 删除流程实例
 */
export function fetchDeleteInstance(id: string) {
  return request<void>({
    url: '/workflow/instance/' + id,
    method: 'delete',
  });
}

/**
 * 获取流程时间线
 * @description 获取流程实例的时间线信息
 */
export function fetchTimeline(instanceId: string) {
  return request<TimelineData>({
    url: '/workflow/instance/' + instanceId + '/timeline',
    method: 'get',
  });
}

/**
 * 催办流程
 * @description 催办流程实例
 */
export function fetchUrgeInstance(data: {
  instanceId: string;
  message?: string;
}) {
  return request<void>({
    url: '/workflow/instance/urge',
    method: 'post',
    data,
  });
}

/**
 * 挂起流程实例
 */
export function fetchSuspendInstance(instanceId: string, reason?: string) {
  return request<void>({
    url: '/workflow/instance/' + instanceId + '/suspend',
    method: 'put',
    data: { reason },
  });
}

/**
 * 激活流程实例
 */
export function fetchActivateInstance(instanceId: string) {
  return request<void>({
    url: '/workflow/instance/' + instanceId + '/activate',
    method: 'put',
  });
}

/**
 * 终止流程实例
 */
export function fetchTerminateInstance(instanceId: string, reason?: string) {
  return request<void>({
    url: '/workflow/instance/' + instanceId + '/terminate',
    method: 'post',
    data: { reason },
  });
}

/**
 * 获取流程追溯信息
 */
export function fetchInstanceTrace(instanceId: string) {
  return request<TraceNode[]>({
    url: '/workflow/instance/' + instanceId + '/trace',
    method: 'get',
  });
}

/**
 * 更新工作名称
 */
export function fetchUpdateWorkName(instanceId: string, workName: string) {
  return request<void>({
    url: '/workflow/instance/' + instanceId + '/workName',
    method: 'put',
    params: { workName },
  });
}

/**
 * 更新紧急程度
 */
export function fetchUpdateUrgency(instanceId: string, urgency: string) {
  return request<void>({
    url: '/workflow/instance/' + instanceId + '/urgency',
    method: 'put',
    params: { urgency },
  });
}

/**
 * 收藏流程实例
 */
export function fetchFavoriteInstance(instanceId: string) {
  return request<void>({
    url: '/workflow/instance/' + instanceId + '/favorite',
    method: 'post',
  });
}

/**
 * 取消收藏流程实例
 */
export function fetchUnfavoriteInstance(instanceId: string) {
  return request<void>({
    url: '/workflow/instance/' + instanceId + '/favorite',
    method: 'delete',
  });
}

/**
 * 获取流程实例数据
 */
export function fetchInstanceData(params: {
  instId: string;
  procId?: string;
  stepId?: string;
}) {
  return request<Record<string, any>>({
    url: '/workflow/instance/' + params.instId + '/data',
    method: 'get',
    params,
  });
}

/**
 * 获取运行中的实例列表
 */
export function fetchRunningInstanceList(params?: {
  pageNum?: number;
  pageSize?: number;
  definitionId?: string;
  categoryId?: string;
}) {
  return request<PageResp<FlowInstance>>({
    url: '/workflow/monitor/running',
    method: 'get',
    params,
  });
}
