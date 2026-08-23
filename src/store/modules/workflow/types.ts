/**
 * 工作流 Store 类型定义
 * @description 定义工作流、任务、待办相关的各种数据类型
 * @date 2026-04-09
 */

/** ==================== 工作流相关类型 ==================== */

/** 流程定义 */
export interface FlowDefinition {
  id?: string;
  name?: string;
  key?: string;
  version?: number;
  categoryId?: string;
  status?: string;
  description?: string;
  createTime?: string;
  [key: string]: unknown;
}

/** 流程实例 */
export interface FlowInstance {
  id?: string;
  definitionId?: string;
  definitionName?: string;
  businessKey?: string;
  startUserId?: string;
  startTime?: string;
  currentActivity?: string;
  status?: string;
  [key: string]: unknown;
}

/** 流程启动 DTO */
export interface StartProcessDTO {
  processDefinitionId: string;
  businessKey?: string;
  variables?: Record<string, unknown>;
  [key: string]: unknown;
}

/** 流程分类 */
export interface FlowCategory {
  id?: string;
  name?: string;
  code?: string;
  parentId?: string;
  sort?: number;
  children?: FlowCategory[];
  [key: string]: unknown;
}

/** ==================== 任务相关类型 ==================== */

/** 流程任务 */
export interface FlowTask {
  id?: string;
  name?: string;
  assignee?: string;
  assigneeName?: string;
  taskDefinitionKey?: string;
  processInstanceId?: string;
  processDefinitionId?: string;
  executionId?: string;
  createTime?: string;
  dueDate?: string;
  priority?: number;
  description?: string;
  businessKey?: string;
  variables?: Record<string, unknown>;
  [key: string]: unknown;
}

/** 任务操作 DTO */
export interface TaskActionDTO {
  taskId: string;
  action: 'approve' | 'reject' | 'delegate';
  opinion?: string;
  variables?: Record<string, unknown>;
  [key: string]: unknown;
}

/** 委托 DTO */
export interface DelegateDTO {
  taskId: string;
  userId: string;
  opinion?: string;
  [key: string]: unknown;
}

/** 退回 DTO */
export interface RejectDTO {
  taskId: string;
  reason?: string;
  targetTaskId?: string;
  [key: string]: unknown;
}

/** 任务统计 */
export interface FlowTaskCount {
  todoCount: number;
  doneCount: number;
  ccCount: number;
  myApplyCount: number;
  ccMeCount: number;
}

/** ==================== TaskMini 相关类型 ==================== */

/** TaskMini 任务 */
export interface TaskMini {
  id?: string;
  title?: string;
  content?: string;
  assignee?: string;
  assigneeName?: string;
  status?: number;
  priority?: number;
  startTime?: string;
  endTime?: string;
  planStartTime?: string;
  planEndTime?: string;
  actualStartTime?: string;
  actualEndTime?: string;
  createTime?: string;
  updateTime?: string;
  [key: string]: unknown;
}

/** TaskMini 查询参数 */
export interface TaskMiniQuery {
  searchType?: string;
  status?: string;
  relatedType?: string;
  joinType?: string;
  searchUnfinished?: string;
  searcType?: string;
  readFlag?: string;
  pageSize?: number;
  pageNum?: number;
  [key: string]: unknown;
}

/** TaskMini 保存 DTO */
export interface TaskMiniSaveDTO {
  id?: string;
  title?: string;
  content?: string;
  assignee?: string;
  startTime?: string;
  endTime?: string;
  priority?: number;
  [key: string]: unknown;
}

/** TaskMini 用户配置 */
export interface TaskMiniConfig {
  funcShowWpage?: string;
  [key: string]: unknown;
}

/** TaskMini 指派 DTO */
export interface TaskMiniAssignDTO {
  orderId: string;
  assignee: string;
  [key: string]: unknown;
}

/** TaskMini 催办 DTO */
export interface TaskMiniUrgeDTO {
  orderId: string;
  message?: string;
  [key: string]: unknown;
}

/** TaskMini 分类 */
export interface TaskMiniCategory {
  id?: string;
  matter?: string;
  data?: string;
  [key: string]: unknown;
}

/** TaskMini 侧边栏项 */
export interface TaskMiniSiderItem {
  key: string;
  value: string;
  num: string;
  unread: string;
}

/** TaskMini 侧边栏分组 */
export interface TaskMiniSiderGroup {
  title: string;
  children: TaskMiniSiderItem[];
}

/** TaskMini 统计信息 */
export interface TaskMiniStats {
  countAll: number;
  countUnstarted: number;
  countOngoing: number;
  countTimeOut: number;
  countFinished: number;
  countAtMe: number;
  countCopyTo: number;
  countCopyBy: number;
  countCreateBy: number;
}
