/**
 * 任务管理模块类型定义
 * FlowEngine Reborn 前端项目
 * @version 1.0.0
 */

import { computed } from 'vue';
import type { EmergencyLevel, Priority, TaskStatus } from '@/service/api/oa';
import { $t } from '@/locales';

// ============================================================
// 任务状态和常量
// ============================================================

/** 任务状态配置 */
export type TaskStatusConfig = {
  label: string;
  type: 'default' | 'info' | 'warning' | 'error' | 'success';
  color: string;
};

/** 紧急程度配置 */
export type EmergencyLevelConfig = { label: string; color: string };

/** 进度类型配置 */
export type ProgressTypeConfig = { label: string; color: string };

/** 任务状态选项 */
export const TASK_STATUS_OPTIONS = computed(() => [
  { label: $t('oa.task.status.all'), value: 0 },
  { label: $t('oa.task.status.unassigned'), value: 1 },
  { label: $t('oa.task.status.notStarted'), value: 2 },
  { label: $t('oa.task.status.inProgress'), value: 3 },
  { label: $t('oa.task.status.overtime'), value: 4 },
  { label: $t('oa.task.status.completed'), value: 5 },
  { label: $t('oa.task.status.paused'), value: 9 }
]);

/** 任务状态映射 */
export const TASK_STATUS_MAP = computed<Record<TaskStatus, TaskStatusConfig>>(() => ({
  0: { label: $t('oa.task.status.all'), type: 'default', color: '#838383' },
  1: { label: $t('oa.task.status.unassigned'), type: 'info', color: '#2080f0' },
  2: { label: $t('oa.task.status.notStarted'), type: 'default', color: '#000' },
  3: { label: $t('oa.task.status.inProgress'), type: 'warning', color: '#6400ff' },
  4: { label: $t('oa.task.status.overtime'), type: 'error', color: '#f5212d' },
  5: { label: $t('oa.task.status.completed'), type: 'success', color: '#45c500' },
  9: { label: $t('oa.task.status.paused'), type: 'warning', color: '#ffa500' }
}));

/** 优先级映射 */
export const TASK_PRIORITY_MAP: Record<Priority, { label: string; type: 'default' | 'info' | 'warning' | 'error' }> = {
  1: { label: 'P1', type: 'default' },
  2: { label: 'P2', type: 'info' },
  3: { label: 'P3', type: 'warning' },
  4: { label: 'P4', type: 'error' },
  5: { label: 'P5', type: 'error' }
};

/** 紧急程度映射 */
export const EMERGENCY_LEVEL_MAP = computed<Record<EmergencyLevel, EmergencyLevelConfig>>(() => ({
  normal: { label: $t('oa.task.level.normal'), color: '#1890ff' },
  urgent: { label: $t('oa.task.level.urgent'), color: '#ff7a45' },
  critical: { label: $t('oa.task.level.critical'), color: '#f5212d' }
}));

/** 进度类型映射 */
export const PROGRESS_TYPE_MAP = computed<Record<string, ProgressTypeConfig>>(() => ({
  normal: { label: $t('oa.task.progress.normal'), color: '#52c41a' },
  risk: { label: $t('oa.task.progress.risk'), color: '#faad14' },
  blocked: { label: $t('oa.task.progress.blocked'), color: '#f5212d' }
}));

/** 视图模式 */
export type TaskViewMode = 'list' | 'kanban' | 'tree';

/** 参与类型 */
export type JoinType = '1' | '2' | '3' | '4';

// ============================================================
// 任务相关类型
// ============================================================

/** 任务成员 */
export interface TaskMember {
  id: string;
  name: string;
  photo?: string;
}

/** 任务团队成员 */
export interface TaskWorker {
  id: string;
  type: number; // 1: 参与人, 2: 抄送人
  isLeader?: boolean;
  teamWorker: TaskMember;
  taskStatus?: string;
  beginDate?: string;
  wcDate?: string;
  read?: string;
  readDate?: string;
}

/** 任务标签 */
export interface TaskLabel {
  id: string;
  name: string;
  color?: string;
}

/** 任务目标 */
export interface TaskTarget {
  id: string;
  target: string;
  stageName?: string;
  oaTaskTargetResultList: TaskTargetResult[];
}

/** 任务目标结果 */
export interface TaskTargetResult {
  id: string;
  targetId?: string;
  value: string;
  isDone?: boolean;
  doneTime?: string;
}

/** 任务日志 */
export interface TaskLog {
  id: string;
  tableId: string;
  userId: string;
  userName?: string;
  user?: TaskMember;
  loginIp?: string;
  memo: string;
  createDate: string;
}

/** 任务评论 */
export interface TaskComment {
  id: string;
  orderId: string;
  parentId?: string;
  replyerId?: string;
  replyerName?: string;
  comment: string;
  user: TaskMember;
  likeNum?: number;
  isLiked?: boolean;
  dataFileList?: TaskFile[];
  children?: TaskComment[];
  createDate: string;
}

/** 任务汇报 */
export interface TaskReport {
  id: string;
  orderId: string;
  reportUser?: TaskMember;
  reportType?: string;
  reportDate?: string;
  workDate?: string;
  workContent: string;
  workHour?: number;
  dataFileList?: TaskFile[];
  createDate: string;
}

/** 任务汇报请求 */
export interface TaskReportDTO {
  orderId: string;
  reportType?: string;
  workDate?: string;
  workContent: string;
  workHour?: number;
  dataFileList?: TaskFile[];
  contentUrl?: string;
  appContentUrl?: string;
}

/** 任务文件 */
export interface TaskFile {
  id?: string;
  fileName: string;
  filePath: string;
  fileUrl?: string;
  fileSize?: number;
  fileType?: string;
}

/** 项目信息 */
export interface TaskProject {
  id: string;
  name: string;
  color?: string;
}

/** 项目阶段信息 */
export interface TaskProjectStage {
  id: string;
  stageName: string;
}

/** 工作节点信息 */
export interface TaskWorkNode {
  nodeId: string;
  fullName: string;
}

/** 父任务信息 */
export interface TaskParent {
  id: string;
  title: string;
}

/** 创建用户信息 */
export interface TaskCreateUser {
  id: string;
  name: string;
  photo?: string;
}

/** 任务数据 */
export interface Task {
  id: string;
  title: string;
  titleColor?: string;
  taskNo?: string;
  comment?: string;
  memo?: string;
  status: TaskStatus;
  statusName?: string;
  priority?: Priority;
  emergenry?: EmergencyLevel;
  type?: string;
  typeName?: string;
  workHour?: number;
  workHourCost?: number;
  startDate?: string;
  deadline?: string;
  finishDate?: string;
  color?: string;
  label?: string;
  labelList?: TaskLabel[];
  commentType?: boolean;
  isTask?: boolean;
  readFlag?: string;
  favorites?: string;

  // 时间戳
  createBy?: string;
  createDate?: string;
  createTime?: string;
  updateDate?: string;
  updateTime?: string;

  // 关联人员
  createUser?: TaskCreateUser;
  executor?: TaskMember;
  operator?: TaskMember;

  // 关联项目
  project?: TaskProject;
  oaProject?: TaskProject;
  projectStage?: TaskProjectStage;
  oaProjectStage?: TaskProjectStage;
  workNode?: TaskWorkNode;
  parent?: TaskParent;

  // 团队成员
  oaTaskTeamWorkerList?: TaskWorker[];

  // 目标列表
  oaTaskTargetList?: TaskTarget[];

  // 日志列表
  oaLogList?: TaskLog[];

  // 附件
  dataFileList?: TaskFile[];

  // 子任务
  children?: Task[];
  childCount?: number;
}

// ============================================================
// 查询和请求类型
// ============================================================

/** 任务查询参数 */
export interface TaskQuery {
  title?: string;
  keyword?: string;
  status?: TaskStatus;
  priority?: Priority;
  joinType?: JoinType;
  searchUsers?: string[];
  nodeId?: string;
  projectId?: string;
  stageId?: string;
  parentId?: string;
  startDateFrom?: string;
  startDateTo?: string;
  createDateFrom?: string;
  createDateTo?: string;
  searchCreateUser?: string;
  searchMember?: string;
  type?: string;
  emergenry?: string;
  pageNo?: number;
  pageSize?: number;
}

/** 任务创建DTO */
export interface TaskCreateDTO {
  title: string;
  taskNo?: string;
  comment?: string;
  memo?: string;
  priority?: Priority;
  emergenry?: EmergencyLevel;
  type?: string;
  workHour?: number;
  startDate?: string;
  deadline?: string;
  executorId?: string;
  executor?: TaskMember;
  operatorId?: string;
  operator?: TaskMember;
  projectId?: string;
  projectStageId?: string;
  parentId?: string;
  nodeId?: string;
  label?: string;
  color?: string;
  commentType?: boolean;
  isTask?: boolean;
  oaTaskTeamWorkerList?: Array<{ type: number; teamWorker: { id: string } }>;
  oaTaskTargetList?: Array<{ target: string }>;
  dataFileList?: TaskFile[];
  contentUrl?: string;
  appContentUrl?: string;
}

/** 任务指派DTO */
export interface TaskAssignDTO {
  orderId: string;
  memo?: string;
  oaTaskTeamWorkerList: Array<{ type: number; teamWorker: { id: string } }>;
  contentUrl?: string;
  appContentUrl?: string;
}

/** 任务催办DTO */
export interface TaskUrgeDTO {
  orderId: string;
  userIds: string[];
  content: string;
  contentUrl?: string;
  appContentUrl?: string;
}

/** 完工申请DTO */
export interface TaskFinishApplyDTO {
  orderId: string;
  content: string;
  isFinish: '0' | '1';
  dataFileList?: TaskFile[];
  contentUrl?: string;
  appContentUrl?: string;
}

/** 评论请求DTO */
export interface TaskCommentDTO {
  orderId: string;
  comment: string;
  parentId?: string;
  replyerId?: string;
  dataFileList?: TaskFile[];
  contentUrl?: string;
  appContentUrl?: string;
}

/** 检查项请求DTO */
export interface TaskCheckDTO {
  id: string;
  resultId?: string;
  value?: string;
}

/** 选择器请求DTO */
export interface TaskSelectorDTO {
  selectedIds?: string[];
  excludeIds?: string[];
  projectId?: string;
  status?: TaskStatus;
  keyword?: string;
  pageNo?: number;
  pageSize?: number;
}

// ============================================================
// 响应类型
// ============================================================

/** 任务列表响应 */
export interface TaskListResp {
  list: Task[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 任务角标统计 */
export interface TaskCountStat {
  countAll: number;
  countUnAssign: number;
  countUnstarted: number;
  countOngoing: number;
  countTimeOut: number;
  countPause: number;
  countFinished: number;
}

/** 任务树节点 */
export interface TaskTreeNode {
  id: string;
  title: string;
  status?: TaskStatus;
  priority?: Priority;
  deadline?: string;
  children?: TaskTreeNode[];
  raw?: Task;
}

/** 看板列 */
export interface KanbanColumn {
  status: TaskStatus;
  label: string;
  color: string;
  tasks: Task[];
}

/** 完成历史 */
export interface CompletionHistory {
  id: string;
  orderId: string;
  finishUser?: TaskMember;
  finishDate: string;
  finishMemo?: string;
  isValid?: boolean;
  status?: string;
}

/** 完工记录（TaskFinishRecord 的别名） */
export type TaskFinishRecord = CompletionHistory;

/** 完工审核DTO */
export interface TaskFinishAuditDTO {
  id: string;
  isFinish: '0' | '1';
  approveMemo?: string;
}

/** 汇报详情 */
export interface ReportDetail {
  id: string;
  orderId: string;
  reportUser?: TaskMember;
  reportDate: string;
  workContent: string;
  workHour?: number;
  dataFileList?: TaskFile[];
  approveStatus?: string;
  approveMemo?: string;
  approveUser?: TaskMember;
  approveDate?: string;
}

/** 用户任务统计 */
export interface UserTaskStat {
  userId: string;
  user?: TaskMember;
  totalCount: number;
  ongoingCount: number;
  completedCount: number;
  overdueCount: number;
}

// ============================================================
// API 响应类型
// ============================================================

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
