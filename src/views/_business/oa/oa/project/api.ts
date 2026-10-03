/**
 * 项目管理模块 API 服务
 * FlowEngine Reborn 前端项目
 * @version 1.0.0
 */
import { request } from '@/service/request';
import type {
  // 项目相关
  Project,
  ProjectQuery,
  ProjectDTO,
  ProjectListResp,
  ProjectMember,
  ProjectStage,
  // 看板相关
  KanbanBoard,
  KanbanColumn,
  KanbanTask,
  // 甘特图相关
  GanttTask,
  GanttConfig,
  // 日历相关
  CalendarEvent,
  // 任务相关
  Task,
  TaskQuery,
  TaskDTO,
  // 统计相关
  ProjectStatistics,
  TaskStatistics,
  ProjectTrendData,
  // 文件相关
  FileInfo,
  // 讨论相关
  Discussion,
  // 通用
  ApiResult,
  PageResult
} from './types';

/**
 * ========== 项目管理 API ==========
 */

/**
 * 获取项目列表
 */
export function fetchProjectList(params?: ProjectQuery): Promise<ApiResult<ProjectListResp>> {
  return request<ProjectListResp>({
    url: '/oa/project/list',
    method: 'get',
    params: { pageNo: 1, pageSize: 20, ...params }
  });
}

/**
 * 获取项目详情
 */
export function fetchProjectDetail(id: string): Promise<ApiResult<Project>> {
  return request<Project>({
    url: `/oa/project/detail/${id}`,
    method: 'get'
  });
}

/**
 * 创建项目
 */
export function fetchProjectCreate(data: ProjectDTO): Promise<ApiResult<string>> {
  return request<string>({
    url: '/oa/project/create',
    method: 'post',
    data
  });
}

/**
 * 更新项目
 */
export function fetchProjectUpdate(id: string, data: Partial<ProjectDTO>): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/update/${id}`,
    method: 'put',
    data
  });
}

/**
 * 删除项目
 */
export function fetchProjectDelete(id: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/delete/${id}`,
    method: 'delete'
  });
}

/**
 * 批量删除项目
 */
export function fetchProjectBatchDelete(ids: string[]): Promise<ApiResult<void>> {
  return request<void>({
    url: '/oa/project/batch/delete',
    method: 'delete',
    data: { ids }
  });
}

/**
 * 更新项目状态
 */
export function fetchProjectUpdateStatus(id: string, status: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/status/${id}`,
    method: 'put',
    params: { status }
  });
}

/**
 * 更新项目进度
 */
export function fetchProjectUpdateProgress(id: string, progress: number): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/progress/${id}`,
    method: 'put',
    params: { progress }
  });
}

/**
 * 复制项目
 */
export function fetchProjectCopy(id: string, newName?: string): Promise<ApiResult<string>> {
  return request<string>({
    url: `/oa/project/copy/${id}`,
    method: 'post',
    params: { newName }
  });
}

/**
 * 归档项目
 */
export function fetchProjectArchive(id: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/archive/${id}`,
    method: 'post'
  });
}

/**
 * 获取归档项目列表
 */
export function fetchProjectArchivedList(params?: ProjectQuery): Promise<ApiResult<ProjectListResp>> {
  return request<ProjectListResp>({
    url: '/oa/project/archived/list',
    method: 'get',
    params
  });
}

/**
 * 恢复归档项目
 */
export function fetchProjectRestore(id: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/restore/${id}`,
    method: 'post'
  });
}

/**
 * ========== 项目成员 API ==========
 */

/**
 * 获取项目成员列表
 */
export function fetchProjectMemberList(projectId: string): Promise<ApiResult<ProjectMember[]>> {
  return request<ProjectMember[]>({
    url: `/oa/project/member/list/${projectId}`,
    method: 'get'
  });
}

/**
 * 添加项目成员
 */
export function fetchProjectMemberAdd(
  projectId: string,
  data: { userId: number; role: string }
): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/member/add/${projectId}`,
    method: 'post',
    data
  });
}

/**
 * 批量添加项目成员
 */
export function fetchProjectMemberBatchAdd(
  projectId: string,
  members: { userId: number; role: string }[]
): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/member/batch/add/${projectId}`,
    method: 'post',
    data: { members }
  });
}

/**
 * 更新项目成员角色
 */
export function fetchProjectMemberUpdateRole(
  projectId: string,
  memberId: string,
  role: string
): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/member/role/${projectId}/${memberId}`,
    method: 'put',
    params: { role }
  });
}

/**
 * 移除项目成员
 */
export function fetchProjectMemberRemove(projectId: string, memberId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/member/remove/${projectId}/${memberId}`,
    method: 'delete'
  });
}

/**
 * ========== 项目阶段 API ==========
 */

/**
 * 获取项目阶段列表
 */
export function fetchProjectStageList(projectId: string): Promise<ApiResult<ProjectStage[]>> {
  return request<ProjectStage[]>({
    url: `/oa/project/stage/list/${projectId}`,
    method: 'get'
  });
}

/**
 * 创建项目阶段
 */
export function fetchProjectStageCreate(
  projectId: string,
  data: { stageName: string; sort?: number; startDate?: string; endDate?: string }
): Promise<ApiResult<string>> {
  return request<string>({
    url: `/oa/project/stage/create/${projectId}`,
    method: 'post',
    data
  });
}

/**
 * 更新项目阶段
 */
export function fetchProjectStageUpdate(
  stageId: string,
  data: Partial<{ stageName: string; sort: number; startDate: string; endDate: string; status: string }>
): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/stage/update/${stageId}`,
    method: 'put',
    data
  });
}

/**
 * 删除项目阶段
 */
export function fetchProjectStageDelete(stageId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/stage/delete/${stageId}`,
    method: 'delete'
  });
}

/**
 * 排序项目阶段
 */
export function fetchProjectStageSort(projectId: string, stageIds: string[]): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/stage/sort/${projectId}`,
    method: 'put',
    data: { stageIds }
  });
}

/**
 * ========== 看板 API ==========
 */

/**
 * 获取看板数据
 */
export function fetchProjectKanbanData(projectId?: string): Promise<ApiResult<KanbanBoard>> {
  return request<KanbanBoard>({
    url: '/oa/project/kanban/data',
    method: 'get',
    params: { projectId }
  });
}

/**
 * 获取看板列
 */
export function fetchKanbanColumns(projectId: string): Promise<ApiResult<KanbanColumn[]>> {
  return request<KanbanColumn[]>({
    url: `/oa/project/kanban/columns/${projectId}`,
    method: 'get'
  });
}

/**
 * 创建看板列
 */
export function fetchKanbanColumnCreate(
  projectId: string,
  data: { name: string; status: string; sort?: number }
): Promise<ApiResult<string>> {
  return request<string>({
    url: `/oa/project/kanban/column/create/${projectId}`,
    method: 'post',
    data
  });
}

/**
 * 更新看板列
 */
export function fetchKanbanColumnUpdate(
  columnId: string,
  data: Partial<{ name: string; status: string; sort: number; wip: number }>
): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/kanban/column/update/${columnId}`,
    method: 'put',
    data
  });
}

/**
 * 删除看板列
 */
export function fetchKanbanColumnDelete(columnId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/kanban/column/delete/${columnId}`,
    method: 'delete'
  });
}

/**
 * 移动任务到指定列
 */
export function fetchKanbanMoveTask(taskId: string, columnId: string, sort?: number): Promise<ApiResult<void>> {
  return request<void>({
    url: '/oa/project/kanban/move',
    method: 'put',
    data: { taskId, columnId, sort }
  });
}

/**
 * ========== 甘特图 API ==========
 */

/**
 * 获取甘特图数据
 */
export function fetchProjectGanttData(projectId: string, config?: GanttConfig): Promise<ApiResult<GanttTask[]>> {
  return request<GanttTask[]>({
    url: `/oa/project/gantt/data/${projectId}`,
    method: 'get',
    params: config
  });
}

/**
 * 获取多项目甘特图数据
 */
export function fetchProjectGanttMultiData(
  projectIds: string[],
  config?: GanttConfig
): Promise<ApiResult<GanttTask[]>> {
  return request<GanttTask[]>({
    url: '/oa/project/gantt/multi/data',
    method: 'get',
    params: { projectIds: projectIds.join(','), ...config }
  });
}

/**
 * 更新甘特图任务时间
 */
export function fetchGanttTaskUpdateTime(
  taskId: string,
  startDate: string,
  endDate?: string
): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/gantt/task/time/${taskId}`,
    method: 'put',
    params: { startDate, endDate }
  });
}

/**
 * 设置甘特图任务依赖
 */
export function fetchGanttTaskSetDependency(taskId: string, predecessorIds: string[]): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/gantt/task/dependency/${taskId}`,
    method: 'put',
    data: { predecessorIds }
  });
}

/**
 * ========== 日历 API ==========
 */

/**
 * 获取日历事件
 */
export function fetchCalendarEvents(params: {
  startDate: string;
  endDate: string;
  projectId?: string;
}): Promise<ApiResult<CalendarEvent[]>> {
  return request<CalendarEvent[]>({
    url: '/oa/project/calendar/events',
    method: 'get',
    params
  });
}

/**
 * 获取里程碑列表
 */
export function fetchMilestoneList(projectId: string): Promise<ApiResult<CalendarEvent[]>> {
  return request<CalendarEvent[]>({
    url: `/oa/project/milestone/list/${projectId}`,
    method: 'get'
  });
}

/**
 * 创建里程碑
 */
export function fetchMilestoneCreate(
  projectId: string,
  data: { title: string; date: string; description?: string }
): Promise<ApiResult<string>> {
  return request<string>({
    url: `/oa/project/milestone/create/${projectId}`,
    method: 'post',
    data
  });
}

/**
 * 更新里程碑
 */
export function fetchMilestoneUpdate(
  milestoneId: string,
  data: Partial<{ title: string; date: string; description: string; status: string }>
): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/milestone/update/${milestoneId}`,
    method: 'put',
    data
  });
}

/**
 * 删除里程碑
 */
export function fetchMilestoneDelete(milestoneId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/milestone/delete/${milestoneId}`,
    method: 'delete'
  });
}

/**
 * ========== 任务 API ==========
 */

/**
 * 获取项目任务列表
 */
export function fetchProjectTaskList(projectId: string, params?: TaskQuery): Promise<ApiResult<PageResult<Task>>> {
  return request<PageResult<Task>>({
    url: `/oa/project/task/list/${projectId}`,
    method: 'get',
    params
  });
}

/**
 * 获取任务详情
 */
export function fetchTaskDetail(id: string): Promise<ApiResult<Task>> {
  return request<Task>({
    url: `/oa/project/task/detail/${id}`,
    method: 'get'
  });
}

/**
 * 创建任务
 */
export function fetchTaskCreate(projectId: string, data: TaskDTO): Promise<ApiResult<string>> {
  return request<string>({
    url: `/oa/project/task/create/${projectId}`,
    method: 'post',
    data
  });
}

/**
 * 更新任务
 */
export function fetchTaskUpdate(taskId: string, data: Partial<TaskDTO>): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/task/update/${taskId}`,
    method: 'put',
    data
  });
}

/**
 * 删除任务
 */
export function fetchTaskDelete(taskId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/task/delete/${taskId}`,
    method: 'delete'
  });
}

/**
 * 更新任务状态
 */
export function fetchTaskUpdateStatus(taskId: string, status: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/task/status/${taskId}`,
    method: 'put',
    params: { status }
  });
}

/**
 * 完成任务
 */
export function fetchTaskComplete(taskId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/task/complete/${taskId}`,
    method: 'post'
  });
}

/**
 * 移动任务到阶段
 */
export function fetchTaskMoveToStage(taskId: string, stageId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/task/move/stage/${taskId}`,
    method: 'put',
    params: { stageId }
  });
}

/**
 * 指派任务
 */
export function fetchTaskAssign(taskId: string, executorId: number): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/task/assign/${taskId}`,
    method: 'put',
    params: { executorId }
  });
}

/**
 * ========== 统计 API ==========
 */

/**
 * 获取项目统计
 */
export function fetchProjectStatistics(): Promise<ApiResult<ProjectStatistics>> {
  return request<ProjectStatistics>({
    url: '/oa/project/statistics',
    method: 'get'
  });
}

/**
 * 获取任务统计
 */
export function fetchTaskStatistics(projectId?: string): Promise<ApiResult<TaskStatistics>> {
  return request<TaskStatistics>({
    url: '/oa/project/task/statistics',
    method: 'get',
    params: { projectId }
  });
}

/**
 * 获取项目趋势数据
 */
export function fetchProjectTrendData(params?: {
  startDate?: string;
  endDate?: string;
  type?: 'day' | 'week' | 'month';
}): Promise<ApiResult<ProjectTrendData[]>> {
  return request<ProjectTrendData[]>({
    url: '/oa/project/statistics/trend',
    method: 'get',
    params
  });
}

/**
 * 获取项目成员工作量统计
 */
export function fetchMemberWorkload(
  projectId: string
): Promise<
  ApiResult<{ userId: number; userName: string; taskCount: number; completedCount: number; overdueCount: number }[]>
> {
  return request<
    { userId: number; userName: string; taskCount: number; completedCount: number; overdueCount: number }[]
  >({
    url: `/oa/project/statistics/workload/${projectId}`,
    method: 'get'
  });
}

/**
 * ========== 文件管理 API ==========
 */

/**
 * 获取项目文件列表
 */
export function fetchProjectFileList(
  projectId: string,
  params?: { folderId?: string; pageNo?: number; pageSize?: number }
): Promise<ApiResult<PageResult<FileInfo>>> {
  return request<PageResult<FileInfo>>({
    url: `/oa/project/file/list/${projectId}`,
    method: 'get',
    params
  });
}

/**
 * 上传项目文件
 */
export function fetchProjectFileUpload(projectId: string, data: FormData): Promise<ApiResult<FileInfo>> {
  return request<FileInfo>({
    url: `/oa/project/file/upload/${projectId}`,
    method: 'post',
    data,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

/**
 * 删除项目文件
 */
export function fetchProjectFileDelete(fileId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/file/delete/${fileId}`,
    method: 'delete'
  });
}

/**
 * 批量删除项目文件
 */
export function fetchProjectFileBatchDelete(fileIds: string[]): Promise<ApiResult<void>> {
  return request<void>({
    url: '/oa/project/file/batch/delete',
    method: 'delete',
    data: { fileIds }
  });
}

/**
 * ========== 讨论区 API ==========
 */

/**
 * 获取项目讨论列表
 */
export function fetchProjectDiscussionList(
  projectId: string,
  params?: { pageNo?: number; pageSize?: number }
): Promise<ApiResult<PageResult<Discussion>>> {
  return request<PageResult<Discussion>>({
    url: `/oa/project/discussion/list/${projectId}`,
    method: 'get',
    params
  });
}

/**
 * 发布讨论
 */
export function fetchProjectDiscussionCreate(
  projectId: string,
  data: { content: string; replyId?: string }
): Promise<ApiResult<string>> {
  return request<string>({
    url: `/oa/project/discussion/create/${projectId}`,
    method: 'post',
    data
  });
}

/**
 * 删除讨论
 */
export function fetchProjectDiscussionDelete(discussionId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/discussion/delete/${discussionId}`,
    method: 'delete'
  });
}

/**
 * 点赞讨论
 */
export function fetchProjectDiscussionLike(discussionId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/discussion/like/${discussionId}`,
    method: 'post'
  });
}

/**
 * 取消点赞讨论
 */
export function fetchProjectDiscussionCancelLike(discussionId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/discussion/cancel/like/${discussionId}`,
    method: 'post'
  });
}

/**
 * ========== 导入导出 API ==========
 */

/**
 * 导出项目
 */
export function fetchProjectExport(projectId: string): Promise<Blob> {
  return request<Blob>({
    url: `/oa/project/export/${projectId}`,
    method: 'get',
    responseType: 'blob'
  });
}

/**
 * 导出项目任务
 */
export function fetchProjectTaskExport(projectId: string, params?: { format?: 'xlsx' | 'csv' }): Promise<Blob> {
  return request<Blob>({
    url: `/oa/project/task/export/${projectId}`,
    method: 'get',
    params,
    responseType: 'blob'
  });
}

/**
 * 导入项目任务
 */
export function fetchProjectTaskImport(
  projectId: string,
  data: FormData
): Promise<ApiResult<{ success: number; failed: number; errors: string[] }>> {
  return request<{ success: number; failed: number; errors: string[] }>({
    url: `/oa/project/task/import/${projectId}`,
    method: 'post',
    data,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

/**
 * ========== 标签 API ==========
 */

/**
 * 获取项目标签列表
 */
export function fetchProjectTagList(): Promise<ApiResult<{ id: string; name: string; color: string }[]>> {
  return request<{ id: string; name: string; color: string }[]>({
    url: '/oa/project/tag/list',
    method: 'get'
  });
}

/**
 * 创建项目标签
 */
export function fetchProjectTagCreate(data: { name: string; color: string }): Promise<ApiResult<string>> {
  return request<string>({
    url: '/oa/project/tag/create',
    method: 'post',
    data
  });
}

/**
 * 删除项目标签
 */
export function fetchProjectTagDelete(tagId: string): Promise<ApiResult<void>> {
  return request<void>({
    url: `/oa/project/tag/delete/${tagId}`,
    method: 'delete'
  });
}
