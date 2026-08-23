/**
 * 项目管理模块类型定义
 * FlowEngine Reborn 前端项目
 * @version 1.0.0
 */

/** 项目状态枚举 */
export type ProjectStatus = 'planning' | 'inProgress' | 'completed' | 'suspended';

/** 项目状态选项 */
export const PROJECT_STATUS_OPTIONS = [
  { label: '全部状态', value: '' },
  { label: '规划中', value: 'planning' },
  { label: '进行中', value: 'inProgress' },
  { label: '已完成', value: 'completed' },
  { label: '已暂停', value: 'suspended' }
];

/** 项目状态映射 */
export const PROJECT_STATUS_MAP: Record<ProjectStatus, { label: string; color: string }> = {
  planning: { label: '规划中', color: 'default' },
  inProgress: { label: '进行中', color: 'primary' },
  completed: { label: '已完成', color: 'success' },
  suspended: { label: '已暂停', color: 'warning' }
};

/** 紧急程度 */
export type EmergencyLevel = 'normal' | 'urgent' | 'critical';

/** 优先级 */
export type Priority = 1 | 2 | 3 | 4 | 5;

/** 视图类型 */
export type ViewType = 'list' | 'kanban' | 'gantt' | 'calendar';

/** ========== 项目相关类型 ========== */

/** 项目数据 */
export interface Project {
  id: string;
  name: string;
  title?: string;
  description?: string;
  status: ProjectStatus;
  progress?: number;
  emergencyLevel?: EmergencyLevel;
  priority?: Priority;
  color?: string;
  
  /** 时间相关 */
  startDate?: string;
  endDate?: string;
  deadline?: string;
  createTime?: string;
  updateTime?: string;
  
  /** 人员相关 */
  leaderId?: number;
  leaderName?: string;
  leaderAvatar?: string;
  createBy?: number;
  creatorName?: string;
  members?: ProjectMember[];
  memberCount?: number;
  
  /** 任务相关 */
  taskCount?: number;
  completedTaskCount?: number;
  overdueTaskCount?: number;
  
  /** 项目阶段 */
  stages?: ProjectStage[];
  
  /** 其他 */
  tags?: string[];
  remark?: string;
  attachments?: FileInfo[];
  visibility?: 'private' | 'team' | 'public';
}

/** 项目成员 */
export interface ProjectMember {
  id: string;
  projectId: string;
  userId: number;
  userName: string;
  userAvatar?: string;
  role: ProjectMemberRole;
  joinTime?: string;
}

/** 项目成员角色 */
export type ProjectMemberRole = 'owner' | 'manager' | 'member' | 'viewer';

/** 项目阶段 */
export interface ProjectStage {
  id: string;
  projectId: string;
  stageName: string;
  sort: number;
  startDate?: string;
  endDate?: string;
  status?: 'pending' | 'inProgress' | 'completed';
  taskCount?: number;
  completedTaskCount?: number;
}

/** 项目查询参数 */
export interface ProjectQuery {
  keyword?: string;
  status?: ProjectStatus;
  priority?: Priority;
  leaderId?: number;
  tag?: string;
  startDate?: string;
  endDate?: string;
  pageNo?: number;
  pageSize?: number;
}

/** 项目列表响应 */
export interface ProjectListResp {
  list: Project[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 项目创建/更新DTO */
export interface ProjectDTO {
  id?: string;
  name: string;
  description?: string;
  status?: ProjectStatus;
  progress?: number;
  emergencyLevel?: EmergencyLevel;
  priority?: Priority;
  color?: string;
  startDate?: string;
  endDate?: string;
  deadline?: string;
  leaderId?: number;
  tags?: string[];
  visibility?: 'private' | 'team' | 'public';
  remark?: string;
}

/** ========== 看板相关类型 ========== */

/** 看板列 */
export interface KanbanColumn {
  id: string;
  projectId: string;
  name: string;
  status: ProjectStatus;
  sort: number;
  taskCount: number;
  color?: string;
  wip?: number;
}

/** 看板任务卡片 */
export interface KanbanTask {
  id: string;
  projectId: string;
  columnId: string;
  title: string;
  description?: string;
  status: ProjectStatus;
  priority?: Priority;
  emergencyLevel?: EmergencyLevel;
  color?: string;
  assignee?: TaskMember;
  deadline?: string;
  startDate?: string;
  endDate?: string;
  tags?: string[];
  attachments?: number;
  comments?: number;
  subtasks?: SubtaskInfo;
  progress?: number;
  stageId?: string;
  stageName?: string;
  createTime?: string;
}

/** 子任务信息 */
export interface SubtaskInfo {
  total: number;
  completed: number;
}

/** 看板数据 */
export interface KanbanBoard {
  columns: KanbanColumn[];
  tasks: KanbanTask[];
}

/** ========== 甘特图相关类型 ========== */

/** 甘特图任务项 */
export interface GanttTask {
  id: string;
  projectId: string;
  title: string;
  name?: string;
  startDate: string;
  endDate?: string;
  deadline?: string;
  progress?: number;
  status?: ProjectStatus;
  statusText?: string;
  parentId?: string;
  children?: GanttTask[];
  assignees?: TaskMember[];
  dependencies?: string[];
  color?: string;
  isMilestone?: boolean;
  isCritical?: boolean;
  stageId?: string;
  stageName?: string;
}

/** 甘特图配置 */
export interface GanttConfig {
  viewMode: 'day' | 'week' | 'month';
  showProgress?: boolean;
  showCriticalPath?: boolean;
  showDependencies?: boolean;
  startDate?: string;
  endDate?: string;
}

/** ========== 日历相关类型 ========== */

/** 日历事件 */
export interface CalendarEvent {
  id: string;
  projectId: string;
  title: string;
  type: 'milestone' | 'deadline' | 'meeting' | 'task';
  date: string;
  time?: string;
  endDate?: string;
  status?: ProjectStatus;
  color?: string;
  projectName?: string;
  projectColor?: string;
}

/** 日历视图模式 */
export type CalendarViewMode = 'day' | 'week' | 'month';

/** ========== 任务相关类型 ========== */

/** 任务状态 */
export type TaskStatus = 0 | 1 | 2 | 3 | 4 | 5 | 9;

/** 任务成员 */
export interface TaskMember {
  id: number | string;
  name: string;
  photo?: string;
}

/** 任务数据 */
export interface Task {
  id: string;
  title: string;
  taskNo?: string;
  description?: string;
  status: TaskStatus;
  statusText?: string;
  priority?: Priority;
  emergencyLevel?: EmergencyLevel;
  color?: string;
  label?: string;
  type?: string;
  workHour?: number;
  
  /** 时间 */
  startDate?: string;
  deadline?: string;
  finishDate?: string;
  
  /** 人员 */
  createBy?: string;
  createByName?: string;
  executor?: TaskMember;
  operator?: TaskMember;
  members?: TaskMember[];
  
  /** 关联 */
  projectId?: string;
  projectName?: string;
  stageId?: string;
  stageName?: string;
  parentId?: string;
  parentTitle?: string;
  
  /** 其他 */
  comment?: string;
  memo?: string;
  tags?: string[];
  attachments?: FileInfo[];
  subtasks?: SubtaskInfo;
  dataFileList?: FileInfo[];
  createTime?: string;
  updateTime?: string;
}

/** 任务查询参数 */
export interface TaskQuery {
  keyword?: string;
  status?: TaskStatus;
  priority?: Priority;
  projectId?: string;
  stageId?: string;
  assigneeId?: number;
  startDate?: string;
  endDate?: string;
  pageNo?: number;
  pageSize?: number;
}

/** 任务创建DTO */
export interface TaskDTO {
  id?: string;
  title: string;
  description?: string;
  priority?: Priority;
  emergencyLevel?: EmergencyLevel;
  type?: string;
  workHour?: number;
  startDate?: string;
  deadline?: string;
  executorId?: number;
  projectId?: string;
  stageId?: string;
  parentId?: string;
  label?: string;
  color?: string;
  tags?: string[];
}

/** ========== 统计相关类型 ========== */

/** 项目统计数据 */
export interface ProjectStatistics {
  total: number;
  planning: number;
  inProgress: number;
  completed: number;
  suspended: number;
  overdue: number;
  completionRate: number;
  totalMembers: number;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
}

/** 任务统计数据 */
export interface TaskStatistics {
  total: number;
  unstarted: number;
  ongoing: number;
  completed: number;
  overdue: number;
  completionRate: number;
}

/** 项目趋势数据 */
export interface ProjectTrendData {
  date: string;
  projectCount: number;
  taskCount: number;
  completedTaskCount: number;
}

/** 项目健康度 */
export interface ProjectHealth {
  score: number;
  riskLevel: 'low' | 'medium' | 'high';
  riskFactors: string[];
  suggestions: string[];
}

/** ========== 文件相关类型 ========== */

/** 文件信息 */
export interface FileInfo {
  id?: string;
  fileName: string;
  filePath: string;
  fileUrl?: string;
  fileSize?: number;
  fileType?: string;
  createBy?: string;
  createTime?: string;
}

/** ========== 讨论相关类型 ========== */

/** 讨论消息 */
export interface Discussion {
  id: string;
  projectId: string;
  content: string;
  createBy: number;
  creatorName: string;
  creatorAvatar?: string;
  createTime: string;
  replyCount?: number;
  likeCount?: number;
  isLiked?: boolean;
}

/** ========== API 响应类型 ========== */

/** 通用 API 响应 */
export interface ApiResult<T = unknown> {
  code: number | string;
  msg: string;
  message?: string;
  data: T;
}

/** 分页结果 */
export interface PageResult<T = unknown> {
  list: T[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** ========== 面板相关类型 ========== */

/** 面板类型 */
export type PanelType = 'summary' | 'progress' | 'members' | 'tasks' | 'files' | 'discussion' | 'milestone' | 'gantt' | 'calendar';

/** 面板配置 */
export interface PanelConfig {
  type: PanelType;
  title: string;
  span?: number;
  collapsed?: boolean;
  order?: number;
}

/** 快捷操作 */
export interface QuickAction {
  id: string;
  name: string;
  icon: string;
  color?: string;
  action: 'create_project' | 'create_task' | 'import' | 'export' | string;
  params?: Record<string, unknown>;
}
