/**
 * 项目管理模块类型定义
 * FlowEngine 项目管理模块
 * 创建时间：2026-04-03
 */

/**
 * ========== 通用类型 ==========
 */

/** 通用 API 响应结果 */
export interface ApiResult<T = unknown> {
  code: number | string;
  message: string;
  data: T;
}

/** 分页结果 */
export interface PageResult<T = unknown> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** 字典项 */
export interface DictItem {
  label: string;
  value: string | number;
  type?: string;
  sort?: number;
  remark?: string;
}

/**
 * ========== 项目模块 ==========
 */

/** 项目信息 */
export interface Project {
  id: string;
  title: string;
  name?: string;
  description?: string;
  progress: number;
  status: string;
  leaderId?: number;
  leaderName?: string;
  createUser?: {
    id: number;
    name: string;
    photo?: string;
  };
  startDate?: string;
  endDate?: string;
  deadline?: string;
  updateDate?: string;
  memberCount?: number;
  taskCount?: number;
  completedTaskCount?: number;
  color?: string;
  priority?: 'high' | 'medium' | 'low';
  createTime?: string;
}

/** 项目查询参数 */
export interface ProjectQuery {
  keyword?: string;
  status?: string;
  leaderId?: number;
  page?: number;
  pageSize?: number;
  startDate?: string;
  endDate?: string;
}

/**
 * ========== 任务模块 ==========
 */

/** 任务状态枚举 */
export type TaskStatus = 'unassigned' | 'unstarted' | 'ongoing' | 'timeout' | 'completed';

/** 任务参与方式 */
export type TaskJoinType = 'participate' | 'assign' | 'cc' | 'responsible';

/** 任务信息 */
export interface Task {
  id: string;
  taskId?: string;
  title: string;
  description?: string;
  status: string | number; // 0: 待分配, 1: 未开始, 2: 进行中, 3: 已完成, 4: 已超时, 9: 已暂停
  statusText?: string;
  color?: string;
  priority?: string | number; // 1-5 优先级，数字越大优先级越高
  emergenry?: string; // 普通、紧急、非常紧急
  urgency?: 'urgent' | 'normal';

  // 人员信息
  createUser?: {
    id: number;
    name: string;
    photo?: string;
  };
  executor?: {
    id: number;
    name: string;
    photo?: string;
  };
  responsibleUser?: {
    id: number;
    name: string;
    photo?: string;
  };
  userId?: number;
  userName?: string;
  userPhoto?: string;

  // 时间信息
  startDate?: string;
  deadline?: string;
  startTime?: string;
  endTime?: string;

  // 进度
  progress?: number; // 0-100

  // 关联信息
  projectId?: string;
  projectName?: string;
  parentTaskId?: string;

  // 其他
  joinType?: string;
  consumeTime?: string;
  procId?: string;
  stepId?: string;
  formId?: string;
  frmVer?: string;
  instId?: string;
  taskId?: string;
  curStep?: string;
  readOnly?: string;
  tableGroupName?: string;
  abstractInFo?: string;

  createTime?: string;
}

/** 任务查询参数 */
export interface TaskQuery {
  status?: string;
  readFlag?: number | null;
  page?: number;
  pageSize?: number;
  keyword?: string;
  projectId?: string;
  userId?: number;
  joinType?: string;
  startDate?: string;
  endDate?: string;
  priority?: string | number;
  searchType?: string;
  searchUsers?: number[];
}

/** 任务统计 */
export interface TaskCount {
  countAll: number;
  countUnread: number;
  countUnAssign: number;
  countUnstarted: number;
  countOngoing: number;
  countTimeOut: number;
  countFinished: number;
}

/**
 * ========== 业务流程模块 ==========
 */

/** 流程实例信息 */
export interface FlowInstance {
  taskId: string;
  taskid?: string;
  name: string;
  title?: string;
  procId?: string;
  procid?: string;
  stepId?: string;
  stepid?: string;
  formId?: string;
  formid?: string;
  frmVer?: string;
  frmver?: string;
  instId?: string;
  instid?: string;
  curStep?: string;
  curstep?: string;
  curHandler?: string;
  curhandler?: string;
  userId?: number;
  userId?: string;
  userName?: string;
  userPhoto?: string;
  startDate?: string;
  startdate?: string;
  urgency?: string;
  abstractInFo?: string;
  consumeTime?: string;
  status?: string;
  readOnly?: string;
}

/** 流程查询参数 */
export interface FlowQuery {
  type?: string;
  pageSize?: number;
  statusType?: string;
  modelId?: string;
  isTime?: number;
  keyword?: string;
  startDate?: string;
  endDate?: string;
}

/** 流程统计 */
export interface FlowCount {
  allCounts: number;
  commonly: number;
  timeOut: number;
  urgent: number;
  daiban: number;
  yibanlc: number;
}

/** 流程状态类型 */
export type FlowStatusType = 'all' | 'urgent' | 'commonly' | 'timeout';

/** 流程列表类型 */
export type FlowListType = 'todo' | 'done' | 'cc' | 'start';

/**
 * ========== 会议模块 ==========
 */

/** 会议状态 */
export type MeetingStatus = 'not_started' | 'starting' | 'ongoing' | 'completed';

/** 会议室 */
export interface MeetingRoom {
  id: string;
  name: string;
  capacity?: number;
  location?: string;
  equipment?: string[];
}

/** 会议信息 */
export interface Meeting {
  id: string;
  title: string;
  room?: MeetingRoom;
  status: MeetingStatus;
  statusText?: string;
  beginDate: string;
  endDate?: string;
  deadline?: string;
  organizer?: {
    id: number;
    name: string;
    photo?: string;
  };
  attendees?: Array<{
    id: number;
    name: string;
    photo?: string;
  }>;
  description?: string;
  location?: string;
  signUpCount?: number;
  createTime?: string;
}

/** 会议查询参数 */
export interface MeetingQuery {
  status?: string;
  page?: number;
  pageSize?: number;
  keyword?: string;
  roomId?: string;
  startDate?: string;
  endDate?: string;
}

/** 会议统计 */
export interface MeetingCount {
  all: number;
  notStarted: number;
  starting: number;
  ongoing: number;
  completed: number;
}

/**
 * ========== 日程管理模块 ==========
 */

/** 日程类型 */
export type ScheduleType = 'meeting' | 'task' | 'reminder' | 'other';

/** 日程事件 */
export interface CalendarEvent {
  /** 事件ID */
  id: string;
  /** 项目ID */
  projectId?: string;
  /** 项目名称 */
  projectName?: string;
  /** 事件标题 */
  title: string;
  /** 事件描述 */
  description?: string;
  /** 事件类型 */
  type: 'milestone' | 'deadline' | 'meeting' | 'task';
  /** 日期 */
  date: string;
  /** 时间 */
  time?: string;
  /** 结束日期 */
  endDate?: string;
  /** 状态 */
  status?: string;
  /** 颜色 */
  color?: string;
  /** 背景色 */
  bgcolor?: string;
  /** 负责人 */
  assignee?: {
    id: number;
    name: string;
    photo?: string;
  };
  /** 创建时间 */
  createTime?: string;
}

/** 日程查询参数 */
export interface CalendarEventQuery {
  /** 年份 */
  year: number;
  /** 月份 */
  month: number;
  /** 项目ID */
  projectId?: string;
}

/** 日程 */
export interface Schedule {
  id: string;
  title: string;
  description?: string;
  type: ScheduleType;
  startTime: string;
  endTime?: string;
  date: string;
  color?: string;
  bgcolor?: string;
  location?: string;
  attendees?: string[];
  status?: string;
  createTime?: string;
}

/** 日程查询参数 */
export interface ScheduleQuery {
  startDate?: string;
  endDate?: string;
  type?: string;
  page?: number;
  pageSize?: number;
}

/**
 * ========== 打卡考勤模块 ==========
 */

/** 打卡记录 */
export interface CheckInRecord {
  id: string;
  userId: number;
  userName: string;
  date: string;
  startDate: string;
  endDate?: string;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  checkInFlag: number;
  checkOutFlag: number;
  checkInStatus?: string;
  checkOutStatus?: string;
  checkInDevice?: 'PC' | 'Mobile';
  checkOutDevice?: 'PC' | 'Mobile';
  checkInIp?: string;
  checkOutIp?: string;
  checkInAddress?: string;
  checkOutAddress?: string;
  createTime?: string;
}

/** 打卡查询参数 */
export interface CheckInQuery {
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
  userId?: number;
}

/** 打卡统计 */
export interface CheckInStatistics {
  normal: number;
  late: number;
  early: number;
  absent: number;
  total: number;
}

/**
 * ========== 值班管理模块 ==========
 */

/** 值班人员 */
export interface DutyUser {
  id: number;
  name: string;
  userName?: string;
  nickName?: string;
  photo?: string;
  deptName?: string;
  postName?: string;
}

/** 值班记录 */
export interface DutyRecord {
  id: string;
  date: string;
  time?: string;
  type: 'day' | 'night';
  typeText?: string;
  leaderList: DutyUser[];
  ontudyList: DutyUser[];
  isEdit: number;
  status: string;
  createTime?: string;
}

/** 值班查询参数 */
export interface DutyQuery {
  year?: number;
  month?: number;
  type?: string;
  page?: number;
  pageSize?: number;
}

/**
 * ========== 排行榜管理模块 ==========
 */

/** 排行项 */
export interface RankingItem {
  rank: number;
  userId: number;
  userName: string;
  nickName?: string;
  avatar?: string;
  department?: string;
  value: number;
  unit?: string;
  trend?: 'up' | 'down' | 'same';
  change?: number;
  medal?: 'gold' | 'silver' | 'bronze';
}

/** 排行类型 */
export type RankingType = 'task' | 'workflow' | 'checkin';

/** 排行周期 */
export type RankingPeriod = 'day' | 'week' | 'month' | 'year';

/** 排行查询参数 */
export interface RankingQuery {
  type: RankingType;
  period?: RankingPeriod;
  page?: number;
  pageSize?: number;
}

/**
 * ========== 新闻公告模块 ==========
 */

/** 新闻分类 */
export interface NewsCategory {
  id: string;
  name: string;
  code: string;
  parentId?: string;
  sort?: number;
}

/** 新闻文章 */
export interface NewsArticle {
  id: string;
  title: string;
  category?: NewsCategory;
  categoryId?: string;
  author?: {
    id: number;
    name: string;
    photo?: string;
  };
  coverImage?: string;
  summary?: string;
  content?: string;
  publishStatus?: string;
  publishTime?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  createTime?: string;
}

/** 新闻查询参数 */
export interface NewsQuery {
  categoryId?: string;
  keyword?: string;
  publishStatus?: string;
  page?: number;
  pageSize?: number;
  startDate?: string;
  endDate?: string;
}

/**
 * ========== 看板模块 ==========
 */

/** 看板列 */
export interface KanbanColumn {
  id: string;
  name: string;
  status: string;
  statusText?: string;
  color?: string;
  order: number;
  taskCount: number;
}

/** 看板任务卡片 */
export interface KanbanTask {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority?: 'high' | 'medium' | 'low';
  color?: string;
  assignee?: {
    id: number;
    name: string;
    photo?: string;
  };
  deadline?: string;
  tags?: string[];
  attachments?: number;
  comments?: number;
  subtasks?: {
    total: number;
    completed: number;
  };
}

/** 看板数据 */
export interface KanbanBoard {
  columns: KanbanColumn[];
  tasks: KanbanTask[];
}

/**
 * ========== 甘特图类型 ==========
 */

/** 甘特图任务项 */
export interface GanttTask {
  id: string;
  title: string;
  name?: string;
  startDate: string;
  endDate?: string;
  deadline?: string;
  progress?: number;
  status?: string;
  statusText?: string;
  parentId?: string;
  children?: GanttTask[];
  assignees?: Array<{
    id: number;
    name: string;
    photo?: string;
  }>;
  dependencies?: string[];
  color?: string;
  isMilestone?: boolean;
  isCritical?: boolean;
}

/** 甘特图视图配置 */
export interface GanttConfig {
  viewMode: 'day' | 'week' | 'month';
  showProgress?: boolean;
  showCriticalPath?: boolean;
  showDependencies?: boolean;
}

/**
 * ========== 数据分析模块 ==========
 */

/** 项目统计数据 */
export interface ProjectStatistics {
  total: number;
  inProgress: number;
  completed: number;
  delayed: number;
  completionRate: number;
}

/** 任务统计数据 */
export interface TaskStatistics {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  completionRate: number;
}

/** 数据分析综合数据 */
export interface ProjectAnalysisData {
  projectStats: ProjectStatistics;
  taskStats: TaskStatistics;
  workflowStats: {
    total: number;
    pending: number;
    processing: number;
    completed: number;
  };
  meetingStats: {
    total: number;
    today: number;
    thisWeek: number;
    thisMonth: number;
  };
  trendData?: Array<{
    date: string;
    tasks: number;
    workflows: number;
    meetings: number;
  }>;
}

/**
 * ========== 首页面板配置 ==========
 */

/** 首页面板布局项 */
export interface ProjectPanelItem {
  instanceId: string;
  panelId?: string;
  panelCode: string;
  panelName: string;
  componentPath?: string;
  configJson?: string;
  dataApi?: string;
  span?: number;
  height?: number;
  x?: number;
  y?: number;
  sort?: number;
  collapsed?: boolean;
  refreshing?: boolean;
}

/** 首页面板配置 */
export interface ProjectHomeConfig {
  panels: ProjectPanelItem[];
  layoutType: string;
  userId?: number;
}

/**
 * ========== 工作小组模块 ==========
 */

/** 成员任务进度 */
export interface MemberProgress {
  userId: string;
  userName: string;
  photo?: string;
  projectCount: number;
  taskCount: number;
  finishCount: number;
  unfinishCount: number;
  deadlineCount: number;
  deadlineRate: number;
}

/** 成员进度查询参数 */
export interface MemberProgressQuery {
  userId?: string;
  projectId?: string;
  page?: number;
  pageSize?: number;
}

/** 项目成员 */
export interface ProjectMember {
  id: number;
  userId: number;
  userName: string;
  nickName?: string;
  photo?: string;
  role?: string;
  roleName?: string;
  joinTime?: string;
  taskCount?: number;
  completedTaskCount?: number;
}

/**
 * ========== 通讯录模块 ==========
 */

/** 部门信息 */
export interface Department {
  id: string;
  name: string;
  parentId?: string;
  userCount?: number;
  hasChildren?: boolean;
  children?: Department[];
  sort?: number;
}

/** 联系人信息 */
export interface Contact {
  id: string;
  name: string;
  photo?: string;
  email?: string;
  mobile?: string;
  phone?: string;
  position?: string;
  positionName?: string;
  officeId?: string;
  officeName?: string;
  viceOfficeId?: string;
  viceOfficeName?: string;
  wechatId?: string;
  address?: string;
  roleName?: string;
  companyName?: string;
  status?: string;
}

/** 联系人查询参数 */
export interface ContactQuery {
  name?: string;
  officeId?: string;
  position?: string;
  page?: number;
  pageSize?: number;
  keyword?: string;
}

/** 联系人统计 */
export interface ContactStatistics {
  total: number;
  byDepartment: Record<string, number>;
  byPosition: Record<string, number>;
}
