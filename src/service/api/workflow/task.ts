/**
 * 流程任务 API
 */
import { request } from '@/service/request';
import type {
  FlowTask,
  FlowTaskQuery,
  FlowTaskListResp,
  FlowTaskCount,
  PageResp,
  FlowOpinion,
  FlowAttachment,
} from './types';

// ============================================================
// 类型定义
// ============================================================

/** 任务查询参数 */
export interface TaskPageQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  definitionId?: string;
  categoryId?: string;
  type?: 'todo' | 'done' | 'cc' | 'my_apply';
  startDateFrom?: string;
  startDateTo?: string;
}

/** 任务记录 */
export interface TaskRecord {
  id: string;
  instanceId: string;
  definitionId: string;
  definitionKey?: string;
  definitionName?: string;
  title: string;
  businessKey?: string;
  stepId: string;
  stepName: string;
  status: string;
  urgency?: string;
  assigneeId?: string;
  assigneeName?: string;
  candidateUserIds?: string[];
  candidateUserNames?: string[];
  createTime?: string;
  claimTime?: string;
  completeTime?: string;
  dueDate?: string;
  overdue?: boolean;
  opinion?: string;
  formId?: string;
  formVersion?: string;
  withdrawable?: boolean;
  urgeable?: boolean;
  delegatable?: boolean;
  rejectable?: boolean;
  signable?: boolean;
}

/** 任务详情 */
export interface TaskDetail extends TaskRecord {
  formConfig?: any;
  processVariables?: Record<string, any>;
  comments?: CommentRecord[];
}

/** 意见记录 */
export interface CommentRecord {
  id: string;
  userId: string;
  userName: string;
  time: string;
  message: string;
}

/** 任务操作参数 */
export interface TaskActionParams {
  taskId: string;
  opinion?: string;
  approvalResult?: string;
  nextStepId?: string;
  targetUserId?: string;
  targetUserIds?: string[];
  variables?: Record<string, any>;
  formData?: Record<string, any>;
}

// ============================================================
// 任务管理 API
// ============================================================

/**
 * 获取任务统计
 * @description 获取各类任务数量统计
 */
export function fetchTaskCount() {
  return request<FlowTaskCount>({
    url: '/workflow/task/count',
    method: 'get',
  });
}

/**
 * 获取待办任务列表
 * @description 分页获取待办任务列表
 */
export function fetchTodoTaskList(params?: TaskPageQuery) {
  return request<FlowTaskListResp>({
    url: '/workflow/task/todo',
    method: 'get',
    params,
  });
}

/**
 * 获取已办任务列表
 * @description 分页获取已办任务列表
 */
export function fetchDoneTaskList(params?: TaskPageQuery) {
  return request<FlowTaskListResp>({
    url: '/workflow/task/done',
    method: 'get',
    params,
  });
}

/**
 * 获取抄送任务列表
 * @description 分页获取抄送任务列表
 */
export function fetchCcTaskList(params?: {
  pageNum?: number;
  pageSize?: number;
  type?: number;
  name?: string;
  sn?: string;
}) {
  return request<PageResp<FlowTask>>({
    url: '/workflow/task/cc',
    method: 'get',
    params,
  });
}

/**
 * 获取我发起的任务列表
 * @description 分页获取我发起的任务列表
 */
export function fetchMyLaunchTaskList(params?: TaskPageQuery) {
  return request<FlowTaskListResp>({
    url: '/workflow/task/my-launch',
    method: 'get',
    params,
  });
}

/**
 * 获取任务详情
 * @description 获取任务详细信息，包括表单配置等
 */
export function fetchTaskDetail(id: string) {
  return request<TaskDetail>({
    url: '/workflow/task/' + id,
    method: 'get',
  });
}

/**
 * 获取任务节点用户
 * @description 获取任务节点的可选择办理人列表
 */
export function fetchTaskNodeUsers(instanceId: string, stepId: string) {
  return request<{ userId: string; userName: string }[]>({
    url: '/workflow/task/' + instanceId + '/' + stepId + '/users',
    method: 'get',
  });
}

// ============================================================
// 任务操作 API
// ============================================================

/**
 * 完成任务
 * @description 办理任务
 */
export function fetchCompleteTask(data: TaskActionParams) {
  return request<void>({
    url: '/workflow/task/complete',
    method: 'post',
    data,
  });
}

/**
 * 同意任务
 * @description 同意任务（快捷操作）
 */
export function fetchApproveTask(data: {
  taskId: string;
  opinion?: string;
  variables?: Record<string, any>;
}) {
  return request<void>({
    url: '/workflow/task/approve',
    method: 'post',
    data,
  });
}

/**
 * 退回任务
 * @description 退回任务到发起人
 */
export function fetchRejectTask(data: {
  taskId: string;
  opinion?: string;
}) {
  return request<void>({
    url: '/workflow/task/reject',
    method: 'post',
    data,
  });
}

/**
 * 退回到任务
 * @description 退回到任务到指定步骤
 */
export function fetchReturnTask(data: {
  taskId: string;
  targetStepId?: string;
  opinion?: string;
}) {
  return request<void>({
    url: '/workflow/task/return',
    method: 'post',
    data,
  });
}

/**
 * 获取可退回的步骤
 */
export function fetchRejectableSteps(taskId: string) {
  return request<{ stepId: string; stepName: string }[]>({
    url: '/workflow/task/' + taskId + '/rejectable-steps',
    method: 'get',
  });
}

/**
 * 转派任务
 * @description 将任务转派给其他人
 */
export function fetchTransferTask(data: {
  taskId: string;
  targetUserId: string;
  opinion?: string;
}) {
  return request<void>({
    url: '/workflow/task/transfer',
    method: 'post',
    data,
  });
}

/**
 * 委托任务
 * @description 将任务委托给其他人办理
 */
export function fetchDelegateTask(data: {
  taskId: string;
  targetUserId: string;
}) {
  return request<void>({
    url: '/workflow/task/delegate',
    method: 'post',
    data,
  });
}

/**
 * 加签任务
 * @description 会签时增加办理人
 */
export function fetchAddSign(data: {
  instanceId: string;
  stepId: string;
  targetUserId: string;
  signType?: string;
}) {
  return request<string>({
    url: '/workflow/task/add-sign',
    method: 'post',
    data,
  });
}

/**
 * 减签任务
 * @description 会签时减少办理人
 */
export function fetchRemoveSign(data: {
  taskId: string;
  targetUserId: string;
  opinion?: string;
}) {
  return request<string>({
    url: '/workflow/task/remove-sign',
    method: 'post',
    data,
  });
}

/**
 * 签收任务
 * @description 签收指派给自己的任务
 */
export function fetchClaimTask(taskId: string) {
  return request<void>({
    url: '/workflow/task/' + taskId + '/claim',
    method: 'post',
  });
}

/**
 * 取消签收任务
 * @description 取消签收任务
 */
export function fetchUnclaimTask(taskId: string) {
  return request<void>({
    url: '/workflow/task/' + taskId + '/unclaim',
    method: 'post',
  });
}

/**
 * 获取下一步骤
 */
export function fetchNextSteps(taskId: string) {
  return request<{ stepId: string; stepName: string }[]>({
    url: '/workflow/task/' + taskId + '/next-steps',
    method: 'get',
  });
}

/**
 * 20260731-新增：流程数据完整性诊断（用于步骤选择器判断流程是否已结束）。
 */
export function fetchFlowDiagnose(instId: string) {
  return request<Record<string, any>>({
    url: '/workflow/task/diagnose',
    method: 'get',
    params: { instId }
  });
}

/**
 * 20260731-新增：获取"退回上一步"的来源步骤（单条）。
 * 返回值可能为空 map（业务含义："没有上一步"），由前端判断。
 */
export function fetchPreviousSourceStep(taskId: string) {
  return request<{ stepId?: string; stepName?: string; assignee?: string }>({
    url: '/workflow/task/' + taskId + '/previous-source-step',
    method: 'get'
  });
}

/**
 * 20260731-新增：获取"自由提交"候选步骤 = 流程所有 UserTask。
 */
export function fetchAllSubmitSteps(taskId: string) {
  return request<{ stepId: string; stepName: string }[]>({
    url: '/workflow/task/' + taskId + '/all-submit-steps',
    method: 'get'
  });
}

/**
 * 撤回流程
 */
export function fetchWithdrawProcess(data: {
  instanceId: string;
  opinion?: string;
}) {
  return request<void>({
    url: '/workflow/task/withdraw',
    method: 'post',
    data,
  });
}

/**
 * 确认抄送
 */
export function fetchConfirmCc(id: string | number) {
  return request<void>({
    url: '/workflow/task/cc/' + id + '/confirm',
    method: 'put',
  });
}

/**
 * 删除抄送
 */
export function fetchDeleteCc(id: string | number) {
  return request<void>({
    url: '/workflow/task/cc/' + id,
    method: 'delete',
  });
}

// ============================================================
// 会签相关 API
// ============================================================

/**
 * 获取会签用户
 */
export function fetchSignUsers(params: {
  instanceId: string;
  stepId: string;
}) {
  return request<string[]>({
    url: '/workflow/task/sign/users',
    method: 'get',
    params,
  });
}

/**
 * 获取会签进度
 */
export function fetchSignProgress(params: {
  instanceId: string;
  stepId: string;
}) {
  return request<{
    total: number;
    completed: number;
    pending: number;
    percent: number;
  }>({
    url: '/workflow/task/sign/progress',
    method: 'get',
    params,
  });
}

/**
 * 加签指定类型
 */
export function fetchAddSignTyped(data: {
  instanceId: string;
  stepId: string;
  targetUserId: string;
  signType?: string;
}) {
  return request<string>({
    url: '/workflow/task/add-sign/typed',
    method: 'post',
    data,
  });
}

/**
 * 减签指定类型
 */
export function fetchRemoveSignTyped(data: {
  taskId: string;
  targetUserId: string;
  opinion?: string;
}) {
  return request<string>({
    url: '/workflow/task/remove-sign/typed',
    method: 'post',
    data,
  });
}

// ============================================================
// 任务意见 API
// ============================================================

/**
 * 获取流程意见列表
 */
export function fetchOpinionList(params: {
  instanceId: string;
  stepId?: string;
}) {
  return request<FlowOpinion[]>({
    url: '/workflow/step/opinions',
    method: 'get',
    params: { instId: params.instanceId, stepId: params.stepId }
  });
}

/**
 * 新增意见
 */
export function fetchAddOpinion(data: {
  instanceId: string;
  stepId?: string;
  content: string;
  type?: string;
}) {
  return request<void>({
    url: '/workflow/opinion',
    method: 'post',
    data,
  });
}

/**
 * 获取快捷意见列表
 */
export function fetchQuickOpinionList() {
  return request<{ id: string; content: string }[]>({
    url: '/workflow/opinion/quick-list',
    method: 'get',
  });
}

// ============================================================
// 任务附件 API
// ============================================================

/**
 * 获取附件列表
 */
export function fetchTaskAttachmentList(instanceId: string, stepId?: string) {
  return request<FlowAttachment[]>({
    url: '/workflow/attachment/list',
    method: 'get',
    params: { instanceId, stepId },
  });
}

/**
 * 上传附件
 */
export function fetchUploadAttachment(data: FormData) {
  return request<FlowAttachment>({
    url: '/workflow/attachment',
    method: 'post',
    data,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
}

/**
 * 删除附件
 */
export function fetchDeleteAttachment(id: string | number) {
  return request<void>({
    url: '/workflow/attachment/' + id,
    method: 'delete',
  });
}

// ============================================================
// 任务办理页面专用 API（FlowEngine新接口）
// ============================================================

/**
 * 获取任务办理详情
 * @description 获取任务的完整信息，包含表单配置、流程变量、审核历史等
 */
export function getTaskDetail(taskId: string) {
  return request<{
    id: string;
    name: string;
    processName: string;
    processInstanceId: string;
    definitionId: string;
    assignee: string;
    assigneeName: string;
    startUserId: string;
    startUserName: string;
    createTime: string;
    dueDate?: string;
    priority?: number;
    formConfig?: any;
    variables?: Record<string, any>;
    allowDelegate?: boolean;
    allowBack?: boolean;
    allowReject?: boolean;
  }>({
    url: '/workflow/task/' + taskId,
    method: 'get',
  });
}

/**
 * 获取任务表单配置
 * @description 获取任务绑定的表单配置
 */
export function getTaskForm(taskId: string) {
  return request<string>({
    url: '/workflow/task/' + taskId + '/form',
    method: 'get',
  });
}

/**
 * 获取任务变量
 * @description 获取任务的流程变量，用于填充表单
 */
export function getTaskVariables(taskId: string) {
  return request<Record<string, any>>({
    url: '/workflow/task/' + taskId + '/variables',
    method: 'get',
  });
}

/**
 * 获取任务审批历史
 * @description 获取任务的审核历史，用于展示时间线
 */
export function getTaskHistory(taskId: string) {
  return request<Array<{
    stepKey: string;
    stepName: string;
    assignee: string;
    assigneeName: string;
    status: string;
    result?: string;
    comment?: string;
    startTime?: string;
    endTime?: string;
  }>>({
    url: '/workflow/task/' + taskId + '/history',
    method: 'get',
  });
}

/**
 * 完成任务
 * @description 完成任务并提交表单数据
 */
export function completeTask(taskId: string, data?: {
  comment?: string;
  formData?: Record<string, any>;
  variables?: Record<string, any>;
  approvalResult?: string;
  nextStepId?: string;
  targetUserId?: string;
}) {
  return request<void>({
    url: '/workflow/task/complete',
    method: 'post',
    data: { taskId, ...data },
  });
}

/**
 * 签收任务
 * @description 签收指派给自己的任务
 */
export function claimTask(taskId: string) {
  return request<void>({
    url: '/workflow/task/' + taskId + '/claim',
    method: 'post',
  });
}

/**
 * 转交任务
 * @description 将任务转交给其他人处理
 */
export function delegateTask(taskId: string, userId: string, reason?: string) {
  return request<void>({
    url: '/workflow/task/delegate',
    method: 'post',
    data: { taskId, userId, opinion: reason },
  });
}

/**
 * 退回到任务
 * @description 将任务退回到上一个节点或指定节点
 */
export function backTask(taskId: string, targetStepKey?: string, reason?: string) {
  return request<void>({
    url: '/workflow/task/reject',
    method: 'post',
    data: { taskId, opinion: reason, targetStepId: targetStepKey },
  });
}

/**
 * 退回任务
 * @description 退回当前任务到发起人或指定节点
 */
export function rejectTask(taskId: string, opinion?: string, targetStepId?: string) {
  return request<void>({
    url: '/workflow/task/reject',
    method: 'post',
    data: { taskId, opinion, targetStepId },
  });
}

/**
 * 获取流程回流
 * @description 获取流程实例的回流SVG图
 */
export function getProcessTrace(instanceId: string) {
  return request<{ svg: string }>({
    url: '/workflow/instance/' + instanceId + '/trace',
    method: 'get',
  });
}

// ============================================================
// 抄送任务 API
// ============================================================

/**
 * 抄送任务记录
 */
export interface CcTaskRecord {
  id: string | number;
  instId: string;
  taskId: string;
  procId: string;
  stepId: string;
  name: string;
  title?: string;
  sn: string;
  userName: string;
  urgency: string;
  status: string;
  ccTime: string;
  curHandler: string;
  curStep: string;
  abstractInfo: string;
  readTime: string | null;
  deleteStatus: number;
  formId: string;
  formVersion: string;
}

/**
 * 获取抄送任务列表
 * @description 获取当前用户的抄送任务列表
 */
export function getCcTaskList(params?: {
  pageNum?: number;
  pageSize?: number;
  type?: number;
  name?: string;
  sn?: string;
  fromDate?: string;
  toDate?: string;
}) {
  return request<{
    list: CcTaskRecord[];
    total: number;
    pageNum: number;
    pageSize: number;
  }>({
    url: '/workflow/task/copy',
    method: 'get',
    params,
  });
}

/**
 * 更新抄送已读状态
 * @description 将指定抄送标记为已读
 */
export function updateCcReadTime(instId: string, userId?: string) {
  return request<void>({
    url: '/workflow/task/cc/' + instId + '/read',
    method: 'put',
    params: { instId, userId },
  });
}

/**
 * 删除抄送
 * @description 删除指定的抄送记录
 */
export function deleteCcTask(id: string | number) {
  return request<void>({
    url: '/workflow/task/cc/' + id,
    method: 'delete',
  });
}

/**
 * 获取我抄送的任务列表（我抄送给别人的）
 * @description 调用 /workflow/task/copy?type=sent
 */
export function fetchMySentCcList(params?: {
  keyword?: string;
  page?: number;
  pageNum?: number;
  size?: number;
  pageSize?: number;
}) {
  return request<{ list: any[]; total: number; pageNum: number; pageSize: number }>({
    url: '/workflow/task/copy',
    method: 'get',
    params: { ...params, type: 'sent' }
  }).then(res => {
    const data = res.data || {};
    return {
      list: data.list || [],
      total: data.total || 0,
      pageNum: data.pageNum || 1,
      pageSize: data.pageSize || 0
    };
  });
}

// ============================================================
// 委托任务 API
// ============================================================

/**
 * 委托流程实例
 * @description 将流程实例委托给指定用户
 */
export function entrustInstance(params: {
  instId: string;
  stepId?: string;
  participant: string;
  message?: string;
}) {
  return request<void>({
    url: '/workflow/task/delegate',
    method: 'post',
    data: params,
  });
};

/**
 * 转交流程实例
 * @description 将流程实例转交给指定用户
 */
export function transferInstance(params: {
  taskId: string;
  instId: string;
  stepId?: string;
  sponsor?: string;
  participants: string;
  message?: string;
}) {
  return request<void>({
    url: '/workflow/task/transfer',
    method: 'post',
    data: params,
  });
};

/**
 * 获取下一步骤信息
 * @description 获取任务完成后的下一步骤列表
 */
export function getNextStepInfos(taskId: string, variables?: Record<string, any>) {
  return request<Array<{
    stepId: string;
    stepName: string;
    stepType: string;
  }>>({
    url: '/workflow/task/' + taskId + '/next-steps',
    method: 'get',
    params: variables,
  });
}

// ============================================================
// 紧急程度 API
// ============================================================

/**
 * 修改紧急程度
 * @description 修改流程实例的紧急程度
 */
export function fetchChangeUrgency(params: {
  instId: string;
  urgency: string;
}) {
  return request<void>({
    url: '/workflow/instance/' + params.instId + '/urgency',
    method: 'put',
    data: { urgency: params.urgency },
  });
}

// ============================================================
// 头部字段 API
// ============================================================

/**
 * 获取头部字段配置
 * @description 获取流程定义的头部字段显示配置
 */
export function fetchHeaderFieldConfig(definitionId: string) {
  return request<Array<{
    fieldKey: string;
    label: string;
    visible: boolean;
    order: number;
  }>>({
    url: '/workflow/definition/' + definitionId + '/header-fields',
    method: 'get',
  });
}

// ============================================================
// Tab表单 API
// ============================================================

/**
 * 获取Tab表单配置
 * @description 获取表单的Tab分组配置
 */
export function fetchTabFormConfig(formId: string) {
  return request<Array<{
    tabKey: string;
    tabTitle: string;
    fields: any[];
    order: number;
  }>>({
    url: '/workflow/form/' + formId + '/tabs',
    method: 'get',
  });
}

// ============================================================
// 我发起的列表 API (t1)
// ============================================================

/**
 * 获取我发起的流程列表
 * @description 获取当前用户发起的所有流程实例
 */
export function fetchMyLaunchList(params?: {
  page?: number;
  pageNum?: number;
  pageSize?: number;
  size?: number;
  keyword?: string;
  sn?: string;
  categoryId?: string;
  userId?: string;
}) {
  return request<{
    list: TaskRecord[];
    total: number;
    pageNum: number;
    pageSize: number;
  }>({
    url: '/workflow/task/my-launch',
    method: 'get',
    params,
  });
}

// ============================================================
// 收藏接口 API (t6)
// ============================================================

/**
 * 收藏流程
 * @description 收藏指定的流程定义
 */
export function fetchFavoriteProcess(data: {
  procKey: string;
  instId?: string;
  userId?: string;
}) {
  return request<void>({
    url: '/workflow/task/favorite',
    method: 'post',
    data,
  });
}

/**
 * 取消收藏流程
 * @description 取消对指定流程的收藏
 */
export function fetchCancelFavoriteProcess(data: {
  procKey?: string;
  instId?: string;
  userId?: string;
}) {
  return request<void>({
    url: '/workflow/task/unfavorite',
    method: 'post',
    data,
  });
}

/**
 * 获取收藏列表
 * @description 获取当前用户的收藏列表
 */
export function fetchFavoriteList(params?: {
  userId?: string;
  keyword?: string;
  page?: number;
  pageSize?: number;
}) {
  return request<{
    list: Array<{
      favoriteId: string;
      procKey: string;
      procName?: string;
      createTime?: string;
    }>;
    total: number;
    page: number;
    size: number;
  }>({
    url: '/workflow/task/favorites',
    method: 'get',
    params,
  });
}

// ============================================================
// 报表统计接口 API (t7)
// ============================================================

/**
 * 流程总体统计
 * @description 获取流程的总体统计数据
 */
export function fetchFlowStatisticsOverview(userId?: string) {
  return request<{
    todoCount: number;
    doneCount: number;
    myLaunchCount: number;
    runningCount: number;
    completedCount: number;
    totalCount: number;
  }>({
    url: '/workflow/task/statistics/overview',
    method: 'get',
    params: { userId },
  });
}

/**
 * 按流程分类统计
 * @description 按流程类型统计数量
 */
export function fetchFlowStatisticsByCategory(params?: {
  userId?: string;
  startDate?: string;
  endDate?: string;
}) {
  return request<Array<{
    procKey: string;
    procName?: string;
    count: number;
  }>>({
    url: '/workflow/task/statistics/by-category',
    method: 'get',
    params,
  });
}

/**
 * 按部门统计
 * @description 按部门统计流程数量
 */
export function fetchFlowStatisticsByDept(params?: {
  deptId?: string;
}) {
  return request<Array<{
    deptId: string;
    deptName?: string;
    count: number;
  }>>({
    url: '/workflow/task/statistics/by-dept',
    method: 'get',
    params,
  });
}

/**
 * 按发起人统计
 * @description 按发起人统计流程数量
 */
export function fetchFlowStatisticsByStarter(params?: {
  startDate?: string;
  endDate?: string;
}) {
  return request<Array<{
    starter: string;
    starterName?: string;
    count: number;
  }>>({
    url: '/workflow/task/statistics/by-starter',
    method: 'get',
    params,
  });
}

/**
 * 流程效率统计
 * @description 获取流程的效率统计数据
 */
export function fetchFlowStatisticsEfficiency(params?: {
  procKey?: string;
  startDate?: string;
  endDate?: string;
}) {
  return request<{
    totalCount: number;
    runningCount: number;
    completedCount: number;
    terminatedCount: number;
    withdrawnCount: number;
    passRate: number;
  }>({
    url: '/workflow/task/statistics/efficiency',
    method: 'get',
    params,
  });
}

// ============================================================
// 删除流程实例 API (p4)
// ============================================================

/**
 * 删除流程实例
 * @description 删除指定的流程实例
 */
export function fetchDeleteProcessInstance(params: {
  instId: string;
  reason?: string;
  operatorId?: string;
}) {
  return request<void>({
    url: '/workflow/task/instance/delete',
    method: 'delete',
    params,
  });
}
