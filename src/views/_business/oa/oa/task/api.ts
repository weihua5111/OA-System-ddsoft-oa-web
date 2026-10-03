/**
 * OA任务管理模块 - API 接口
 * @author chenweihua
 * @description 完整的任务管理模块 API 接口，参考j前端 task 模块功能
 */
import { request } from '@/service/request';
import type {
  Task,
  TaskAssignDTO,
  TaskComment,
  TaskCommentDTO,
  TaskCountStat,
  TaskCreateDTO,
  TaskFinishApplyDTO,
  TaskFinishAuditDTO,
  TaskFinishRecord,
  TaskListResp,
  TaskQuery,
  TaskReport,
  TaskReportDTO,
  TaskTreeNode,
  TaskUrgeDTO
} from './types';

// ============================================================
// 任务管理 API
// ============================================================

/**
 * 获取任务列表
 */
export function fetchTaskList(params?: TaskQuery) {
  return request<TaskListResp>({
    url: '/oa/task/list',
    method: 'get',
    params: { pageNo: 1, pageSize: 20, ...params }
  });
}

/**
 * 获取任务详情
 */
export function fetchTaskDetail(id: string) {
  return request<Task>({ url: `/oa/task/detail/${id}`, method: 'get' });
}

/**
 * 创建任务
 */
export function fetchTaskCreate(data: TaskCreateDTO) {
  return request<string>({ url: '/oa/task/create', method: 'post', data });
}

/**
 * 更新任务
 */
export function fetchTaskUpdate(id: string, data: Partial<TaskCreateDTO>) {
  return request<void>({ url: `/oa/task/update/${id}`, method: 'put', data });
}

/**
 * 删除任务
 */
export function fetchTaskDelete(id: string) {
  return request<void>({ url: `/oa/task/delete/${id}`, method: 'delete' });
}

/**
 * 获取任务角标统计
 */
export function fetchTaskCountStat(params?: Partial<TaskQuery>) {
  return request<TaskCountStat>({ url: '/oa/task/count/stat', method: 'get', params });
}

/**
 * 获取任务状态字典
 */
export function fetchTaskStatusDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/status/dict', method: 'get' });
}

/**
 * 获取任务类型字典
 */
export function fetchTaskTypeDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/type/dict', method: 'get' });
}

/**
 * 获取紧急程度字典
 */
export function fetchTaskEmergencyDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/emergency/dict', method: 'get' });
}

/**
 * 获取完成情况字典
 */
export function fetchTaskProgressTypeDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/progress/type/dict', method: 'get' });
}

/**
 * 获取任务流水号
 */
export function fetchTaskSerial() {
  return request<string>({ url: '/oa/task/serial', method: 'get' });
}

/**
 * 完成子任务
 */
export function fetchTaskCompleteSub(id: string, resultId: string) {
  return request<void>({ url: '/oa/task/complete/sub', method: 'post', params: { id, resultId } });
}

// ============================================================
// 任务操作 API
// ============================================================

/**
 * 完成任务
 */
export function fetchTaskFinish(orderId: string) {
  return request<void>({ url: '/oa/task/finish', method: 'post', params: { orderId } });
}

/**
 * 暂停任务
 */
export function fetchTaskPause(orderId: string) {
  return request<void>({ url: '/oa/task/pause', method: 'post', params: { orderId } });
}

/**
 * 启动任务
 */
export function fetchTaskResume(orderId: string) {
  return request<void>({ url: '/oa/task/resume', method: 'post', params: { orderId } });
}

/**
 * 指派任务
 */
export function fetchTaskAssign(data: TaskAssignDTO) {
  return request<void>({ url: '/oa/task/assign', method: 'post', data });
}

/**
 * 催办任务
 */
export function fetchTaskUrge(data: TaskUrgeDTO) {
  return request<void>({ url: '/oa/task/urge', method: 'post', data });
}

/**
 * 设置前置任务
 */
export function fetchTaskSetPredecessor(orderId: string, relatedId: string) {
  return request<void>({ url: '/oa/task/set/predecessor', method: 'post', params: { orderId, relatedId } });
}

/**
 * 设置后置任务
 */
export function fetchTaskSetSuccessor(orderId: string, relatedId: string) {
  return request<void>({ url: '/oa/task/set/successor', method: 'post', params: { orderId, relatedId } });
}

/**
 * 设置子任务
 */
export function fetchTaskSetChild(id: string, parentId: string) {
  return request<void>({ url: '/oa/task/set/child', method: 'post', data: { id, parent: { id: parentId } } });
}

/**
 * 收藏任务
 */
export function fetchTaskFav(orderId: string) {
  return request<void>({ url: '/oa/task/fav', method: 'post', params: { orderId } });
}

/**
 * 取消收藏任务
 */
export function fetchTaskCancelFav(orderId: string) {
  return request<void>({ url: '/oa/task/cancel/fav', method: 'post', params: { orderId } });
}

/**
 * 订阅任务
 */
export function fetchTaskSubscribe(orderId: string) {
  return request<void>({ url: '/oa/task/subscribe', method: 'post', params: { orderId } });
}

/**
 * 取消订阅任务
 */
export function fetchTaskCancelSubscribe(orderId: string) {
  return request<void>({ url: '/oa/task/cancel/subscribe', method: 'post', params: { orderId } });
}

// ============================================================
// 完工管理 API
// ============================================================

/**
 * 完工申请
 */
export function fetchTaskFinishApply(data: TaskFinishApplyDTO) {
  return request<void>({ url: '/oa/task/finish/apply', method: 'post', data });
}

/**
 * 完工审批
 */
export function fetchTaskFinishAudit(data: TaskFinishAuditDTO) {
  return request<void>({ url: '/oa/task/finish/audit', method: 'post', data });
}

/**
 * 获取完工记录列表
 */
export function fetchTaskFinishList(orderId: string) {
  return request<TaskFinishRecord[]>({ url: '/oa/task/finish/list', method: 'get', params: { orderId } });
}

// ============================================================
// 评论管理 API
// ============================================================

/**
 * 获取评论列表
 */
export function fetchTaskCommentList(params: { orderId: string; pageSize?: number; pageNo?: number }) {
  return request<TaskComment[]>({ url: '/oa/task/comment/list', method: 'get', params });
}

/**
 * 添加评论
 */
export function fetchTaskAddComment(data: TaskCommentDTO) {
  return request<void>({ url: '/oa/task/comment/add', method: 'post', data });
}

/**
 * 评论点赞
 */
export function fetchTaskCommentLike(id: string) {
  return request<void>({ url: '/oa/task/comment/like', method: 'post', params: { id } });
}

/**
 * 删除评论
 */
export function fetchTaskCommentDelete(id: string) {
  return request<void>({ url: '/oa/task/comment/delete', method: 'delete', params: { id } });
}

// ============================================================
// 汇报管理 API
// ============================================================

/**
 * 获取汇报列表
 */
export function fetchTaskReportList(params: { orderId: string; type?: number }) {
  return request<TaskReport[]>({ url: '/oa/task/report/list', method: 'get', params });
}

/**
 * 添加汇报
 */
export function fetchTaskAddReport(data: TaskReportDTO) {
  return request<void>({ url: '/oa/task/report/add', method: 'post', data });
}

/**
 * 更新汇报
 */
export function fetchTaskUpdateReport(data: TaskReportDTO) {
  return request<void>({ url: '/oa/task/report/update', method: 'put', data });
}

/**
 * 删除汇报
 */
export function fetchTaskReportDelete(id: string) {
  return request<void>({ url: '/oa/task/report/delete', method: 'delete', params: { id } });
}

/**
 * 获取汇报评论列表
 */
export function fetchTaskReportCommentList(params: {
  orderId: string;
  reportId: string;
  pageSize?: number;
  pageNo?: number;
}) {
  return request<TaskComment[]>({ url: '/oa/task/report/comment/list', method: 'get', params });
}

/**
 * 添加汇报评论
 */
export function fetchTaskAddReportComment(data: TaskCommentDTO & { reportId: string }) {
  return request<void>({ url: '/oa/task/report/comment/add', method: 'post', data });
}

// ============================================================
// 项目关联 API
// ============================================================

/**
 * 获取项目列表
 */
export function fetchProjectList(params?: { keyword?: string; status?: string; pageNo?: number; pageSize?: number }) {
  return request<{ list: any[]; total: number }>({ url: '/oa/project/list', method: 'get', params });
}

/**
 * 获取项目阶段列表
 */
export function fetchProjectStageList(projectId: string) {
  return request<{ id: string; stageName: string }[]>({ url: `/oa/project/stage/list/${projectId}`, method: 'get' });
}

// ============================================================
// 任务树 API
// ============================================================

/**
 * 获取任务树
 */
export function fetchTaskTree(params?: { relatedType?: string }) {
  return request<TaskTreeNode[]>({ url: '/oa/task/tree', method: 'get', params });
}

// ============================================================
// 文件管理 API
// ============================================================

/**
 * 删除文件
 */
export function fetchTaskDeleteFile(delFileUrl: string) {
  return request<void>({ url: '/oa/task/file/delete', method: 'post', params: { delFileUrl } });
}

/**
 * 上传文件
 */
export function fetchTaskUploadFile(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  return request<{ fileName: string; filePath: string }>({
    url: '/oa/task/file/upload',
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

// ============================================================
// 导出函数和常量
// ============================================================
export * from './types';

// 导出紧急程度映射（别名）
export { EMERGENCY_LEVEL_MAP as TASK_EMERGENCY_MAP } from './types';
