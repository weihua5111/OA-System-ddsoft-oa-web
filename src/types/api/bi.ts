/**
 * BI报表模块类型定义
 * FlowEngine BI报表模块
 * 创建时间：2026-04-05
 */

/** API统一返回结果 */
export interface ApiResult<T = unknown> {
  code: number;
  msg: string;
  data: T;
}

/** 分页结果 */
export interface PageResult<T = unknown> {
  list: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

/** ========== 数据概览类型 ========== */

/** 数据概览卡片项 */
export interface OverviewCard {
  label: string;
  value: number | string;
  change?: number;
  changeType?: 'up' | 'down' | 'neutral';
  icon?: string;
  color?: string;
}

/** 数据概览数据 */
export interface OverviewData {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  overdueProjects: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionRate: number;
  teamEfficiency: number;
  avgTaskDuration: number;
  onTimeRate: number;
}

/** ========== 项目统计类型 ========== */

/** 项目状态统计 */
export interface ProjectStatusStats {
  status: string;
  statusName: string;
  count: number;
  percentage: number;
  color?: string;
}

/** 项目趋势数据 */
export interface ProjectTrendData {
  date: string;
  total: number;
  completed: number;
  active: number;
  delayed: number;
}

/** 项目分类统计 */
export interface ProjectCategoryStats {
  category: string;
  categoryName: string;
  count: number;
  percentage: number;
  avgProgress?: number;
}

/** 项目进度统计 */
export interface ProjectProgressStats {
  range: string;
  rangeName: string;
  count: number;
  percentage: number;
}

/** ========== 任务统计类型 ========== */

/** 任务状态统计 */
export interface TaskStatusStats {
  status: string;
  statusName: string;
  count: number;
  percentage: number;
  color?: string;
}

/** 任务优先级统计 */
export interface TaskPriorityStats {
  priority: string;
  priorityName: string;
  count: number;
  percentage: number;
  color?: string;
}

/** 任务趋势数据 */
export interface TaskTrendData {
  date: string;
  total: number;
  completed: number;
  created: number;
  overdue: number;
}

/** 任务人员统计 */
export interface TaskMemberStats {
  userId: number;
  userName: string;
  avatar?: string;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  completionRate: number;
}

/** 任务分布统计 */
export interface TaskDistributionStats {
  projectName: string;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
}

/** ========== 团队分析类型 ========== */

/** 团队效率统计 */
export interface TeamEfficiencyStats {
  userId: number;
  userName: string;
  avatar?: string;
  efficiency: number;
  completedTasks: number;
  avgTaskDuration: number;
  onTimeRate: number;
}

/** 团队工作量统计 */
export interface TeamWorkloadStats {
  userId: number;
  userName: string;
  avatar?: string;
  workload: number;
  tasks: number;
  completedTasks: number;
}

/** ========== 导出类型 ========== */

/** 导出格式枚举 */
export type ExportFormat = 'excel' | 'pdf' | 'csv';

/** 导出数据类型枚举 */
export type ExportDataType = 'overview' | 'project' | 'task' | 'team' | 'all';

/** 导出选项 */
export interface ExportOptions {
  format: ExportFormat;
  dataType: ExportDataType;
  columns?: string[];
  includeCharts?: boolean;
  dateRange?: [string, string];
  fileName?: string;
}

/** 导出列配置 */
export interface ExportColumn {
  key: string;
  label: string;
  width?: number;
  checked?: boolean;
}

/** 导出配置 */
export interface ExportConfig {
  columns: ExportColumn[];
  formats: Array<{
    type: ExportFormat;
    label: string;
    icon: string;
  }>;
}

/** ========== 筛选类型 ========== */

/** 日期范围快捷选项 */
export type DateRangePreset = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

/** 筛选条件 */
export interface FilterOptions {
  dateRange?: [number, number];
  datePreset?: DateRangePreset;
  projectIds?: string[];
  userIds?: number[];
  departmentIds?: number[];
  taskStatus?: string[];
  taskPriority?: string[];
}

/** ========== BI页面完整数据 ========== */

/** BI页面综合数据 */
export interface BIDashboardData {
  overview: OverviewData;
  projectStats: {
    status: ProjectStatusStats[];
    trend: ProjectTrendData[];
    category: ProjectCategoryStats[];
    progress: ProjectProgressStats[];
  };
  taskStats: {
    status: TaskStatusStats[];
    priority: TaskPriorityStats[];
    trend: TaskTrendData[];
    member: TaskMemberStats[];
    distribution: TaskDistributionStats[];
  };
  teamStats: {
    efficiency: TeamEfficiencyStats[];
    workload: TeamWorkloadStats[];
  };
  lastUpdateTime: string;
}

/** ========== 请求参数类型 ========== */

/** 统计数据请求参数 */
export interface StatisticsQuery {
  startDate?: string;
  endDate?: string;
  projectIds?: string[];
  userIds?: number[];
  departmentIds?: number[];
}

/** 导出请求参数 */
export interface ExportQuery extends StatisticsQuery {
  format: ExportFormat;
  dataType: ExportDataType;
  columns?: string[];
}
