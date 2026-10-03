/**
 * OA任务管理模块 API 接口
 * @author chenweihua
 * @version 1.0.0
 */
import { request } from '@/service/request';
import type {
  ApiResult,
  CompletionHistory,
  EmergencyLevel,
  JoinType,
  KanbanColumn,
  PageResult,
  Priority,
  ReportDetail,
  Task,
  TaskAssignDTO,
  TaskCheckDTO,
  TaskComment,
  TaskCommentDTO,
  TaskCountStat,
  TaskCreateDTO,
  TaskCreateUser,
  TaskFile,
  TaskFinishApplyDTO,
  TaskLabel,
  TaskListResp,
  TaskLog,
  TaskMember,
  TaskParent,
  TaskProject,
  TaskProjectStage,
  TaskQuery,
  TaskReport,
  TaskReportDTO,
  TaskSelectorDTO,
  TaskStatus,
  TaskTarget,
  TaskTargetResult,
  TaskTreeNode,
  TaskUrgeDTO,
  TaskViewMode,
  TaskWorkNode,
  TaskWorker,
  UserTaskStat
} from '@/views/_business/oa/oa/task/types';

// ============================================================
// 任务基础 API
// ============================================================

/** 获取任务列表 */
export function fetchTaskList(params?: TaskQuery) {
  return request<TaskListResp>({
    url: '/oa/task/list',
    method: 'get',
    params: { pageNo: 1, pageSize: 20, ...params }
  });
}

/** 获取任务详情 */
export function fetchTaskDetail(id: string) {
  return request<Task>({ url: `/oa/task/detail/${id}`, method: 'get' });
}

/** 创建任务 */
export function fetchTaskCreate(data: TaskCreateDTO) {
  return request<string>({ url: '/oa/task/create', method: 'post', data });
}

/** 更新任务 */
export function fetchTaskUpdate(id: string, data: Partial<TaskCreateDTO>) {
  return request<void>({ url: `/oa/task/update/${id}`, method: 'put', data });
}

/** 删除任务 */
export function fetchTaskDelete(id: string) {
  return request<void>({ url: `/oa/task/delete/${id}`, method: 'delete' });
}

/** 获取任务树 */
export function fetchTaskTree(params?: { projectId?: string }) {
  return request<TaskTreeNode[]>({ url: '/oa/task/tree', method: 'get', params });
}

/** 获取任务标签统计 */
export function fetchTaskCountStat(params?: Partial<TaskQuery>) {
  return request<{ data: TaskCountStat[] }>({ url: '/oa/task/count/stat', method: 'get', params }).then(
    res =>
      res.data?.[0] || {
        countAll: 0,
        countUnAssign: 0,
        countUnstarted: 0,
        countOngoing: 0,
        countTimeOut: 0,
        countPause: 0,
        countFinished: 0
      }
  );
}

/** 获取流水号 */
export function fetchTaskSerial() {
  return request<string>({ url: '/oa/task/serial', method: 'get' });
}

// ============================================================
// 任务操作 API
// ============================================================

/** 完成任务 */
export function fetchTaskFinish(id: string) {
  return request<void>({ url: '/oa/task/finish', method: 'post', params: { id } });
}

/** 暂停任务 */
export function fetchTaskPause(id: string) {
  return request<void>({ url: '/oa/task/pause', method: 'post', params: { id } });
}

/** 启用/恢复任务 */
export function fetchTaskResume(id: string) {
  return request<void>({ url: '/oa/task/resume', method: 'post', params: { id } });
}

/** 指派任务 */
export function fetchTaskAssign(data: TaskAssignDTO) {
  return request<void>({ url: '/oa/task/assign', method: 'post', data });
}

/** 催办任务 */
export function fetchTaskUrge(data: TaskUrgeDTO) {
  return request<void>({ url: '/oa/task/urge', method: 'post', data });
}

/** 人工申请 */
export function fetchTaskFinishApply(data: TaskFinishApplyDTO) {
  return request<void>({ url: '/oa/task/finish/apply', method: 'post', data });
}

/** 取消人工申请 */
export function fetchTaskCancelFinishApply(id: string) {
  return request<void>({ url: '/oa/task/cancel/finish/apply', method: 'post', params: { id } });
}

/** 开启任务 */
export function fetchTaskStart(id: string) {
  return request<void>({ url: '/oa/task/start', method: 'post', params: { id } });
}

/** 收藏任务 */
export function fetchTaskFav(id: string) {
  return request<void>({ url: '/oa/task/fav', method: 'post', params: { id } });
}

/** 取消收藏任务 */
export function fetchTaskCancelFav(id: string) {
  return request<void>({ url: '/oa/task/cancel/fav', method: 'post', params: { id } });
}

// ============================================================
// 任务检查项 API
// ============================================================

/** 获取任务目标列表 */
export function fetchTaskTargetList(taskId: string) {
  return request<TaskTarget[]>({ url: `/oa/task/target/list/${taskId}`, method: 'get' });
}

/** 添加任务目标 */
export function fetchTaskTargetAdd(taskId: string, target: string) {
  return request<void>({ url: '/oa/task/target/add', method: 'post', data: { orderId: taskId, target } });
}

/** 完成/选择检查项 */
export function fetchTaskCheck(data: TaskCheckDTO) {
  return request<void>({ url: '/oa/task/check', method: 'post', data });
}

/** 更新检查项结果 */
export function fetchTaskUpdateCheckResult(data: TaskCheckDTO) {
  return request<void>({ url: '/oa/task/check/update', method: 'post', data });
}

/** 完成子任务 */
export function fetchTaskCompleteSub(id: string, resultId: string) {
  return request<void>({ url: '/oa/task/complete/sub', method: 'post', params: { id, resultId } });
}

// ============================================================
// 任务评论 API
// ============================================================

/** 获取评论列表 */
export function fetchTaskCommentList(params: { orderId: string; pageNo?: number; pageSize?: number }) {
  return request<TaskComment[]>({ url: '/oa/task/comment/list', method: 'get', params });
}

/** 添加评论 */
export function fetchTaskAddComment(data: TaskCommentDTO) {
  return request<void>({ url: '/oa/task/comment/add', method: 'post', data });
}

/** 评论点赞 */
export function fetchTaskCommentLike(commentId: string) {
  return request<void>({ url: '/oa/task/comment/like', method: 'post', params: { id: commentId } });
}

/** 删除评论 */
export function fetchTaskCommentDelete(commentId: string) {
  return request<void>({ url: `/oa/task/comment/delete/${commentId}`, method: 'delete' });
}

// ============================================================
// 任务汇报 API
// ============================================================

/** 获取汇报列表 */
export function fetchTaskReportList(params: { orderId: string; pageNo?: number; pageSize?: number }) {
  return request<TaskReport[]>({ url: '/oa/task/report/list', method: 'get', params });
}

/** 提交汇报 */
export function fetchTaskReportSubmit(data: TaskReportDTO) {
  return request<void>({ url: '/oa/task/report/submit', method: 'post', data });
}

/** 获取汇报详情 */
export function fetchTaskReportDetail(id: string) {
  return request<ReportDetail>({ url: `/oa/task/report/detail/${id}`, method: 'get' });
}

/** 获取完成历史 */
export function fetchTaskHistory(taskId: string) {
  return request<CompletionHistory[]>({ url: `/oa/task/history/${taskId}`, method: 'get' });
}

// ============================================================
// 任务选择器 API
// ============================================================

/** 任务选择器 */
export function fetchTaskSelector(data: TaskSelectorDTO) {
  return request<TaskListResp>({ url: '/oa/task/selector', method: 'post', data });
}

/** 列表选择器 */
export function fetchTaskListSelector(data: TaskSelectorDTO) {
  return request<TaskListResp>({ url: '/oa/task/list/selector', method: 'post', data });
}

/** 获取可选任务列表 */
export function fetchTaskSelectableList(params?: { projectId?: string; keyword?: string }) {
  return request<Task[]>({ url: '/oa/task/selectable/list', method: 'get', params });
}

// ============================================================
// 字典 API
// ============================================================

/** 获取任务状态字典 */
export function fetchTaskStatusDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/status/dict', method: 'get' });
}

/** 获取任务类型字典 */
export function fetchTaskTypeDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/type/dict', method: 'get' });
}

/** 获取紧急程度字典 */
export function fetchTaskEmergencyDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/emergency/dict', method: 'get' });
}

// ============================================================
// 导出类型和常量
// ============================================================

export type {
  Task,
  TaskQuery,
  TaskCreateDTO,
  TaskListResp,
  TaskCountStat,
  TaskTreeNode,
  TaskWorker,
  TaskComment,
  TaskReport,
  TaskReportDTO,
  TaskAssignDTO,
  TaskUrgeDTO,
  TaskFinishApplyDTO,
  TaskCommentDTO,
  TaskCheckDTO,
  TaskSelectorDTO,
  TaskStatus,
  Priority,
  EmergencyLevel,
  TaskMember,
  TaskFile,
  TaskTarget,
  TaskLog,
  TaskProject,
  TaskProjectStage,
  TaskWorkNode,
  TaskParent,
  TaskCreateUser,
  TaskLabel,
  TaskTargetResult,
  CompletionHistory,
  ReportDetail,
  UserTaskStat,
  KanbanColumn,
  TaskViewMode,
  JoinType,
  ApiResult,
  PageResult
};

export {
  TASK_STATUS_OPTIONS,
  TASK_STATUS_MAP,
  TASK_PRIORITY_MAP,
  EMERGENCY_LEVEL_MAP
} from '@/views/_business/oa/oa/task/types';
