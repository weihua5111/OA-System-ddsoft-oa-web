/**
 * 审批业务报表 API（20261117-chenweihua 新增）。
 *
 * 后端前缀：/workflow/report/analysis
 * 与旧统计接口（/workflow/task/statistics/*、/bi/workflow/stat/*）完全隔离，
 * 旧接口行为不受影响。
 *
 * 口径：发起时间落在 [start, end) 的实例集合；办结 = status=3；
 * 部门 = 发起人所属部门；时间只传日期时，结束日期包含当天（后端 +1 天）。
 */
import { request } from '@/service/request';

/** 报表筛选条件（时间格式：yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss） */
export interface WorkflowReportFilter {
  /** 起始时间 */
  start?: string;
  /** 结束时间 */
  end?: string;
  /** 流程 key，多个用英文逗号分隔 */
  procKeys?: string;
  /** 流程分类 ID */
  categoryId?: string;
  /** 发起部门 ID（后端展开子部门） */
  deptId?: string;
  /** 数据范围：all / self / dept */
  scope?: 'all' | 'self' | 'dept';
  /** 趋势粒度：day / week / month */
  granularity?: 'day' | 'week' | 'month';
}

/** KPI 汇总 */
export interface WorkflowReportSummary {
  startedCount: number;
  completedCount: number;
  /** 办结率（百分比，保留 2 位小数） */
  completionRate: number;
  /** 平均办结时长（小时） */
  avgHours: number;
  /** 超时率（超时办结 / 办结量，百分比） */
  timeoutRate: number;
  /** 当前未办结实例数（不受时间区间限制） */
  backlogCount: number;
}

/** 趋势点 */
export interface WorkflowReportTrendPoint {
  /** yyyy-MM-dd（周粒度为当周周一） */
  date: string;
  started: number;
  completed: number;
  avgHours: number;
}

/** 按流程维度 */
export interface WorkflowReportCategoryRow {
  procKey: string;
  procName: string;
  started: number;
  completed: number;
  avgHours: number;
  timeoutRate: number;
}

/** 按部门维度 */
export interface WorkflowReportDeptRow {
  deptId: number | null;
  deptName: string;
  started: number;
  completed: number;
  completionRate: number;
  avgHours: number;
}

/** 办结时长分布 */
export interface WorkflowReportDurationBucket {
  bucket: string;
  label: string;
  count: number;
}

/** 报表明细行 */
export interface WorkflowReportInstanceRow {
  instId: string;
  sn: string;
  title: string;
  processName: string;
  procKey: string;
  starter: string;
  starterName: string;
  deptName: string | null;
  startTime: string;
  endTime: string | null;
  status: number;
  currentStepName: string | null;
  timeOutStatus: number | null;
  durationHours: number | null;
}

/** 明细分页结果 */
export interface WorkflowReportInstancePage {
  total: number;
  page: number;
  size: number;
  rows: WorkflowReportInstanceRow[];
}

/** KPI 汇总 */
export function fetchWorkflowReportSummary(params: WorkflowReportFilter) {
  return request<WorkflowReportSummary>({
    url: '/workflow/report/analysis/summary',
    method: 'get',
    params
  });
}

/** 发起/办结趋势 */
export function fetchWorkflowReportTrend(params: WorkflowReportFilter) {
  return request<WorkflowReportTrendPoint[]>({
    url: '/workflow/report/analysis/trend',
    method: 'get',
    params
  });
}

/** 按流程维度 Top N */
export function fetchWorkflowReportByCategory(params: WorkflowReportFilter & { limit?: number }) {
  return request<WorkflowReportCategoryRow[]>({
    url: '/workflow/report/analysis/by-category',
    method: 'get',
    params
  });
}

/** 按部门维度 Top N */
export function fetchWorkflowReportByDept(params: WorkflowReportFilter & { limit?: number }) {
  return request<WorkflowReportDeptRow[]>({
    url: '/workflow/report/analysis/by-dept',
    method: 'get',
    params
  });
}

/** 办结时长分布 */
export function fetchWorkflowReportDuration(params: WorkflowReportFilter) {
  return request<WorkflowReportDurationBucket[]>({
    url: '/workflow/report/analysis/duration-distribution',
    method: 'get',
    params
  });
}

/** 明细分页 */
export function fetchWorkflowReportInstances(
  params: WorkflowReportFilter & {
    page?: number;
    size?: number;
    sortField?: 'startTime' | 'durationHours';
    sortOrder?: 'asc' | 'desc';
  }
) {
  return request<WorkflowReportInstancePage>({
    url: '/workflow/report/analysis/instances',
    method: 'get',
    params
  });
}

/** 导出 CSV（blob，携带鉴权头） */
export function exportWorkflowReport(params: WorkflowReportFilter) {
  // 20261129：ResponseType 是 FlatRequestInstance 的泛型参数，responseType: 'blob' 时必须显式传 R
  return request<Blob, 'blob'>({
    url: '/workflow/report/analysis/export',
    method: 'get',
    params,
    responseType: 'blob'
  });
}
