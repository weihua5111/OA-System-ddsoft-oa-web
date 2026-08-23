/**
 * 流程启动模块类型定义
 * j前端参考: trunk/src/api/flow.js
 * 创建时间：2026-04-28
 */

/** 通用 API 响应结果 */
export interface ApiResult<T = unknown> {
  code: number | string;
  message: string;
  data: T;
}

/**
 * ========== 流程分类 ==========
 */

/** 流程分类树节点 */
export interface ProcessCategory {
  id: string;
  title: string;
  name?: string;
  key?: string;
  instNum?: number;
  children?: ProcessCategory[];
  parentId?: string;
  sort?: number;
}

/**
 * ========== 流程定义 ==========
 */

/** 流程定义信息 */
export interface ProcessDefinition {
  id: string;
  modelId?: string;
  name: string;
  title?: string;
  key?: string;
  version: number;
  categoryId?: string;
  categoryName?: string;
  deptName?: string;
  description?: string;
  formid?: string;
  formId?: string;
  frmver?: string;
  frmVer?: string;
  stepid?: string;
  stepId?: string;
  
  // 创建状态
  traditionCreateStatus?: number;
  traditionCreateValue?: string;
  bootCreateStatus?: number;
  bootCreateValue?: string;
  
  // 收藏状态
  collection?: boolean;
  
  // 自定义按钮
  customButton?: string;
  startFlowAppButton?: number;
  
  // 状态
  procStatus?: string;
  isDeleted?: number;
  
  // 其他
  externalUse?: number;
  creatorName?: string;
  creatime?: string;
  userId?: number;
}

/** 流程列表查询参数 */
export interface ProcessDefinitionQuery {
  name?: string;
  cateId?: string;
  kind?: 'recent' | 'query' | 'favorite';
  page?: number;
  pageSize?: number;
}

/** 流程列表统计数据 */
export interface ProcessListNum {
  recent: number;
  all: number;
  favorite: number;
}

/**
 * ========== 流程统计 ==========
 */

/** 流程统计数据 */
export interface FlowReportStatistics {
  totalCount: number;
  pendingCount: number;
  processingCount: number;
  completedCount: number;
  averageDuration: number;
  completionRate: number;
}

/** 流程趋势数据 */
export interface FlowReportTrend {
  date: string;
  startCount: number;
  completeCount: number;
  pendingCount?: number;
}

/** 流程分类统计数据 */
export interface FlowCategoryData {
  categoryId: string;
  categoryName: string;
  count: number;
  startCount: number;
  completeCount: number;
  completeRate: number;
}

/** 流程部门统计数据 */
export interface FlowDeptData {
  deptId: string;
  deptName: string;
  count: number;
  avgDuration?: number;
}

/** 流程报表查询参数 */
export interface FlowReportQuery {
  timeRange?: string;
  startDate?: string;
  endDate?: string;
  categoryId?: string;
  deptId?: string;
}

/**
 * ========== 流程实例 ==========
 */

/** 流程实例信息 */
export interface ProcessInstance {
  id: string;
  instId?: string;
  procId?: string;
  name: string;
  sn?: string;
  startuser?: string;
  startuserId?: number;
  startDate?: string;
  curstep?: string;
  curHandler?: string;
  urgency?: string;
  status?: number;
  deleteStatus?: number;
  holdUpStatus?: number;
}

/** 流程实例查询参数 */
export interface ProcessInstanceQuery {
  name?: string;
  sn?: string;
  cateId?: string;
  fromdate?: string;
  todate?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

/**
 * ========== 流程操作 ==========
 */

/** 发起流程参数 */
export interface StartProcessParams {
  procId: string;
}

/** 发起流程响应 */
export interface StartProcessResponse {
  instId: string;
  taskId: string;
  stepName: string;
}

/**
 * ========== 收藏 ==========
 */

/** 收藏状态 */
export interface FavoriteStatus {
  id: string;
  collection: boolean;
}
