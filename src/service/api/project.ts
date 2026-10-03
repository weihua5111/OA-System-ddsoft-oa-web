/**
 * 项目管理模块 API 服务
 * FlowEngine 项目管理模块
 * 创建时间：2026-04-03
 */
import { request } from '@/service/request';
import type {
  // 项目
  Project,
  ProjectQuery,
  // 任务
  Task,
  TaskQuery,
  TaskCount,
  // 流程
  FlowInstance,
  FlowQuery,
  FlowCount,
  // 会议
  Meeting,
  MeetingQuery,
  MeetingCount,
  // 日程
  Schedule,
  ScheduleQuery,
  // 打卡
  CheckInRecord,
  CheckInQuery,
  CheckInStatistics,
  // 值班
  DutyRecord,
  DutyQuery,
  // 排名
  RankingItem,
  RankingQuery,
  // 新闻
  NewsArticle,
  NewsQuery,
  NewsCategory,
  // 字典
  DictItem,
  // 看板
  KanbanBoard,
  KanbanColumn,
  // 甘特图  GanttTask,
  GanttConfig,
  // 统计数据
  ProjectStatistics,
  TaskStatistics,
  ProjectAnalysisData,
  // 面板配置
  ProjectPanelItem,
  // 工作小组
  MemberProgress,
  MemberProgressQuery,
  ProjectMember,
  ApiResult,
  PageResult
} from '@/types/api/project';

/**
 * ========== 字典接口 ==========
 */

/**
 * 获取字典列表
 * @param type 字典类型
 */
export function fetchDictList(type: string): Promise<ApiResult<DictItem[]>> {
  return request({
    url: '/oa/dict/list',
    method: 'get',
    params: { type }
  });
}

/**
 * ========== 项目接口 ==========
 */

/**
 * 获取项目列表
 */
export function fetchProjectList(params: ProjectQuery): Promise<ApiResult<Project[]>> {
  return request({
    url: '/oa/project/list',
    method: 'get',
    params
  });
}

/**
 * 获取OA项目列表
 */
export function fetchOaProjectList(id?: string): Promise<ApiResult<Project[]>> {
  return request({
    url: '/oa/project/list',
    method: 'get',
    params: { id }
  });
}

/**
 * 获取项目详情
 */
export function fetchProjectDetail(id: string): Promise<ApiResult<Project>> {
  return request({
    url: `/oa/project/${id}`,
    method: 'get'
  });
}

/**
 * 保存项目
 */
export function saveProject(data: Partial<Project>): Promise<ApiResult<void>> {
  return request({
    url: '/oa/project',
    method: 'post',
    data
  });
}

/**
 * 删除项目
 */
export function deleteProject(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/project/${id}`,
    method: 'delete'
  });
}

/**
 * 获取项目统计数据
 */
export function fetchProjectStatistics(): Promise<ApiResult<ProjectStatistics>> {
  return request({
    url: '/oa/project/statistics',
    method: 'get'
  });
}

/**
 * ========== 任务接口 ==========
 */

/**
 * 获取任务列表
 */
export async function fetchTaskList(params: TaskQuery): Promise<ApiResult<Task[]>> {
  try {
    const response = await request<Task[]>({
      url: '/oa/task/list',
      method: 'get',
      params
    });
    return response;
  } catch (error) {
    console.warn('任务列表API调用失败，使用Mock数据:', error);
    // API调用失败时返回Mock数据
    const mockResult = await import('@/views/_business/project/project/panels/mock-data').then(m =>
      m.fetchKeyTaskListMock({ pageSize: 20, ...params })
    );
    return mockResult as unknown as ApiResult<Task[]>;
  }
}

/**
 * 获取任务统计
 */
export function fetchTaskCount(searchType?: string): Promise<ApiResult<TaskCount>> {
  return request({
    url: '/oa/task/count',
    method: 'get',
    params: { searchType }
  });
}

/**
 * 获取任务详情
 */
export function fetchTaskDetail(id: string): Promise<ApiResult<Task>> {
  return request({
    url: `/oa/task/${id}`,
    method: 'get'
  });
}

/**
 * 保存任务
 */
export function saveTask(data: Partial<Task>): Promise<ApiResult<void>> {
  return request({
    url: '/oa/task',
    method: 'post',
    data
  });
}

/**
 * 更新任务状态
 */
export function updateTaskStatus(id: string, status: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/task/status/${id}`,
    method: 'put',
    params: { status }
  });
}

/**
 * 完成任务
 */
export function finishTask(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/task/finish/${id}`,
    method: 'post'
  });
}

/**
 * 获取任务月历数据
 */
export function fetchTaskOfMonth(date: string): Promise<ApiResult<{ date: string; count: number }[]>> {
  return request({
    url: '/oa/task/month',
    method: 'get',
    params: { date }
  });
}

/**
 * 获取日历面板日期单元格数据
 */
export function fetchTaskListNum(data: { year: number; month: number }): Promise<ApiResult<Record<string, number>>> {
  return request({
    url: '/oa/task/listNum',
    method: 'post',
    data
  });
}

/**
 * ========== 流程接口 ==========
 */

/**
 * 获取流程实例列表
 */
export function fetchFlowInstanceList(params: FlowQuery): Promise<ApiResult<FlowInstance[]>> {
  return request({
    url: '/workflow/task/todo',
    method: 'get',
    params
  });
}

/**
 * 获取流程实例列表（新版）
 */
export function fetchFlowList(params: FlowQuery): Promise<ApiResult<FlowInstance[]>> {
  return request({
    url: '/workflow/instance/list',
    method: 'get',
    params
  });
}

/**
 * 获取流程实例统计
 */
export function fetchFlowCount(params: Partial<FlowQuery>): Promise<ApiResult<FlowCount>> {
  return request({
    url: '/workflow/process/instance/count',
    method: 'get',
    params
  });
}

/**
 * 获取流程统计数据
 */
export function fetchFlowStatistics(): Promise<
  ApiResult<{
    todo: number;
    done: number;
    cc: number;
    start: number;
  }>
> {
  return request({
    url: '/workflow/task/count',
    method: 'get'
  });
}

/**
 * ========== 会议接口 ==========
 */

/**
 * 获取会议列表
 */
export function fetchMeetingList(params: MeetingQuery): Promise<ApiResult<Meeting[]>> {
  return request({
    url: '/oa/meeting/list',
    method: 'get',
    params
  });
}

/**
 * 获取会议统计
 */
export function fetchMeetingCount(params?: Record<string, unknown>): Promise<ApiResult<MeetingCount>> {
  return request({
    url: '/oa/meeting/count',
    method: 'get',
    params
  });
}

/**
 * 获取会议详情
 */
export function fetchMeetingDetail(id: string): Promise<ApiResult<Meeting>> {
  return request({
    url: `/oa/meeting/${id}`,
    method: 'get'
  });
}

/**
 * ========== 日程接口 ==========
 */

/**
 * 获取日程列表
 */
export function fetchScheduleList(params: ScheduleQuery): Promise<ApiResult<Schedule[]>> {
  return request({
    url: '/oa/schedule/list',
    method: 'get',
    params
  });
}

/**
 * 获取我的日程
 */
export function fetchMySchedules(params: ScheduleQuery): Promise<ApiResult<Schedule[]>> {
  return request({
    url: '/oa/schedule/my',
    method: 'get',
    params
  });
}

/**
 * 保存日程
 */
export function saveSchedule(data: Partial<Schedule>): Promise<ApiResult<void>> {
  return request({
    url: '/oa/schedule',
    method: 'post',
    data
  });
}

/**
 * 删除日程
 */
export function deleteSchedule(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/schedule/${id}`,
    method: 'delete'
  });
}

/**
 * ========== 打卡接口 ==========
 */

/**
 * 获取打卡记录
 */
export function fetchCheckInList(params: CheckInQuery): Promise<ApiResult<CheckInRecord[]>> {
  return request({
    url: '/oa/checkin/list',
    method: 'get',
    params
  });
}

/**
 * 打卡
 */
export function addCheckIn(data: { locationId?: string; type?: string }): Promise<ApiResult<void>> {
  return request({
    url: '/oa/checkin/add',
    method: 'post',
    data
  });
}

/**
 * 获取打卡统计
 */
export function fetchCheckInStatistics(params?: {
  startDate?: string;
  endDate?: string;
}): Promise<ApiResult<CheckInStatistics>> {
  return request({
    url: '/oa/checkin/statistics',
    method: 'get',
    params
  });
}

/**
 * 获取用户打卡数据
 */
export function fetchCheckDataByUser(userId?: number): Promise<ApiResult<CheckInRecord[]>> {
  return request({
    url: '/oa/checkin/dataByUser',
    method: 'get',
    params: { userId }
  });
}

/**
 * ========== 值班接口 ==========
 */

/**
 * 获取值班列表
 */
export function fetchDutyList(params: DutyQuery): Promise<ApiResult<DutyRecord[]>> {
  return request({
    url: '/oa/duty/list',
    method: 'get',
    params
  });
}

/**
 * 获取值班表
 */
export function fetchOndutyList(year?: number, month?: number): Promise<ApiResult<DutyRecord[]>> {
  return request({
    url: '/oa/duty/ondutyList',
    method: 'get',
    params: { year, month }
  });
}

/**
 * 更新值班记录
 */
export function updateOnduty(id: string, data: Partial<DutyRecord>): Promise<ApiResult<void>> {
  return request({
    url: `/oa/duty/update/${id}`,
    method: 'put',
    data
  });
}

/**
 * ========== 排名接口 ==========
 */

/**
 * 获取排行列表
 */
export function fetchRankingList(params: RankingQuery): Promise<ApiResult<RankingItem[]>> {
  return request({
    url: '/oa/ranking/list',
    method: 'get',
    params
  });
}

/**
 * ========== 新闻接口 ==========
 */

/**
 * 获取新闻列表
 */
export function fetchNewsList(params: NewsQuery): Promise<ApiResult<NewsArticle[]>> {
  return request({
    url: '/oa/news/list',
    method: 'get',
    params
  });
}

/**
 * 获取新闻分类
 */
export function fetchNewsCategoryList(): Promise<ApiResult<NewsCategory[]>> {
  return request({
    url: '/oa/news/categoryList',
    method: 'get'
  });
}

/**
 * 获取新闻详情
 */
export function fetchNewsDetail(id: string): Promise<ApiResult<NewsArticle>> {
  return request({
    url: `/oa/news/${id}`,
    method: 'get'
  });
}

/**
 * 发布新闻
 */
export function publishNews(data: Partial<NewsArticle>): Promise<ApiResult<void>> {
  return request({
    url: '/oa/news/publish',
    method: 'post',
    data
  });
}

/**
 * ========== 看板接口 ==========
 */

/**
 * 获取看板数据
 */
export function fetchKanbanBoard(projectId?: string): Promise<ApiResult<KanbanBoard>> {
  return request({
    url: '/oa/kanban/board',
    method: 'get',
    params: { projectId }
  });
}

/**
 * 获取看板列
 */
export function fetchKanbanColumns(): Promise<ApiResult<KanbanColumn[]>> {
  return request({
    url: '/oa/kanban/columns',
    method: 'get'
  });
}

/**
 * 移动任务到指定列
 */
export function moveTaskToColumn(taskId: string, columnId: string): Promise<ApiResult<void>> {
  return request({
    url: '/oa/kanban/move',
    method: 'put',
    params: { taskId, columnId }
  });
}

/**
 * ========== 甘特图接口 ==========
 */

/**
 * 获取甘特图数据
 */
export function fetchGanttData(projectId?: string): Promise<ApiResult<GanttTask[]>> {
  return request({
    url: '/oa/gantt/data',
    method: 'get',
    params: { projectId }
  });
}

/**
 * ========== 主页初始化接口 ==========
 */

/**
 * 主页初始化
 */
export function fetchHomeInit(params?: { panelId?: string }): Promise<
  ApiResult<{
    panel?: {
      panelData?: ProjectPanelItem[];
    };
    config?: Record<string, unknown>[];
    apps?: Array<{ id: string; name: string; icon: string; url: string }>;
    unreadCount?: { count: number };
    flowNum?: { doNum: number; dealNum: number };
  }>
> {
  return request({
    url: '/oa/home/init',
    method: 'get',
    params
  });
}

/**
 * 获取用户主页面板
 */
export function fetchUserHomePanel(): Promise<
  ApiResult<{
    panelData?: ProjectPanelItem[];
  }>
> {
  return request({
    url: '/oa/home/panel',
    method: 'get'
  });
}

/**
 * 获取指定面板
 */
export function fetchHomePanelById(panelId: string): Promise<
  ApiResult<{
    panelData?: ProjectPanelItem[];
  }>
> {
  return request({
    url: '/oa/home/panelById',
    method: 'get',
    params: { panelId }
  });
}

/**
 * ========== 用户信息接口 ==========
 */

/**
 * 获取用户信息
 */
export function fetchUserInfo(userId: number): Promise<
  ApiResult<{
    id: number;
    name: string;
    nickName?: string;
    avatar?: string;
    deptName?: string;
    postName?: string;
    phone?: string;
    email?: string;
  }>
> {
  return request({
    url: '/system/user/info',
    method: 'get',
    params: { userid: userId }
  });
}

/**
 * ========== 评论接口 ==========
 */

/**
 * 获取评论列表
 */
export function fetchCommentList(taskId: string): Promise<
  ApiResult<
    Array<{
      id: string;
      content: string;
      createUser: {
        id: number;
        name: string;
        photo?: string;
      };
      createTime: string;
      likeCount: number;
      isLiked: boolean;
    }>
  >
> {
  return request({
    url: '/oa/comment/list',
    method: 'get',
    params: { taskId }
  });
}

/**
 * 添加评论
 */
export function addComment(taskId: string, content: string): Promise<ApiResult<void>> {
  return request({
    url: '/oa/comment/add',
    method: 'post',
    data: { taskId, content }
  });
}

/**
 * 点赞评论
 */
export function likeComment(commentId: string): Promise<ApiResult<void>> {
  return request({
    url: '/oa/comment/like',
    method: 'post',
    params: { commentId }
  });
}

/**
 * ========== 数据分析接口 ==========
 */

/**
 * 获取项目分析数据
 */
export function fetchProjectAnalysisData(): Promise<ApiResult<ProjectAnalysisData>> {
  return request({
    url: '/oa/project/analysis',
    method: 'get'
  });
}

/**
 * 获取主页综合数据
 */
export function fetchProjectHomeData(): Promise<
  ApiResult<{
    statistics: ProjectAnalysisData;
    taskCount: TaskCount;
    flowCount: FlowCount;
    meetingCount: MeetingCount;
  }>
> {
  return request({
    url: '/oa/project/homeData',
    method: 'get'
  });
}

/**
 * ========== 扩展接口 ==========
 */

/**
 * 删除任务
 */
export function deleteTask(id: string): Promise<ApiResult<void>> {
  return request({
    url: `/oa/task/${id}`,
    method: 'delete'
  });
}

/**
 * 获取项目成员工作量统计
 */
export function fetchMemberWorkload(projectId: string): Promise<
  ApiResult<
    Array<{
      userId: number;
      userName: string;
      taskCount: number;
      completedCount: number;
      overdueCount: number;
    }>
  >
> {
  return request({
    url: `/oa/project/member/workload/${projectId}`,
    method: 'get'
  });
}

/**
 * 获取任务统计数据
 */
export function fetchTaskStatistics(projectId?: string): Promise<ApiResult<TaskStatistics>> {
  return request({
    url: '/oa/task/statistics',
    method: 'get',
    params: { projectId }
  });
}

/**
 * 获取成员列表
 */
export function fetchMemberList(params?: {
  projectId?: string;
  page?: number;
  pageSize?: number;
}): Promise<ApiResult<ProjectMember[]>> {
  return request({
    url: '/oa/project/member/list',
    method: 'get',
    params
  });
}

/**
 * ========== 日历事件接口 ==========
 */

/**
 * 获取日历事件列表
 */
export function fetchCalendarEvents(params: { year: number; month: number; projectId?: string }): Promise<
  ApiResult<
    Array<{
      id: string;
      projectId?: string;
      projectName?: string;
      title: string;
      type: 'milestone' | 'deadline' | 'meeting' | 'task';
      date: string;
      time?: string;
      color?: string;
    }>
  >
> {
  return request({
    url: '/oa/project/calendar/events',
    method: 'get',
    params
  });
}

/**
 * ========== 甘特图树形数据接口 ==========
 */

/**
 * 获取甘特图树形数据
 */
export function fetchGanttTreeData(projectId?: string): Promise<
  ApiResult<
    Array<{
      id: string;
      projectId?: string;
      name: string;
      parentId?: string | '0';
      startDate?: string;
      endDate?: string;
      workHour?: number;
      progress?: number;
      status?: '0' | '1' | '2' | '3';
      managerName?: string;
      children?: Array<{
        id: string;
        projectId?: string;
        name: string;
        parentId?: string | '0';
        startDate?: string;
        endDate?: string;
        workHour?: number;
        progress?: number;
        status?: '0' | '1' | '2' | '3';
        managerName?: string;
      }>;
    }>
  >
> {
  return request({
    url: '/oa/task/view/tree',
    method: 'get',
    params: { projectId }
  });
}

/**
 * ========== 工作小组接口 ==========
 */

/**
 * 获取成员任务进度统计
 * @param params 查询参数
 */
export function fetchMemberProgress(params?: MemberProgressQuery): Promise<ApiResult<MemberProgress[]>> {
  return request({
    url: '/oa/task/member/progress',
    method: 'get',
    params
  });
}

/**
 * 获取项目成员列表
 * @param params 查询参数
 */
export function fetchProjectMemberList(params?: {
  projectId?: string;
  page?: number;
  pageSize?: number;
}): Promise<ApiResult<ProjectMember[]>> {
  return request({
    url: '/oa/project/member/list',
    method: 'get',
    params
  });
}

/**
 * ========== 任务设置相关接口 ==========
 */

/**
 * 获取OA项目列表（任务设置用）
 */
export function fetchGetOaprojectList(params?: Record<string, unknown>): Promise<ApiResult<any[]>> {
  return request({
    url: '/oa/project/list',
    method: 'get',
    params
  });
}

/**
 * 删除文件
 */
export function fetchDeleteFile(params: { delFileUrl: string }): Promise<ApiResult<void>> {
  return request({
    url: '/admin/FileUploadServer/delete',
    method: 'delete',
    params
  });
}
