/**
 * BI 数据分析 API
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 数据概览 */
export interface OverviewData {
  totalProjects?: number;
  activeProjects?: number;
  totalTasks?: number;
  pendingTasks?: number;
  completedTasks?: number;
  overdueTasks?: number;
  teamMembers?: number;
  recentActivities?: number;
}

/** 项目统计 */
export interface ProjectStats {
  category?: string;
  count?: number;
  percentage?: number;
}

/** 任务统计 */
export interface TaskStats {
  status?: string;
  label?: string;
  count?: number;
  percentage?: number;
}

/** 趋势数据 */
export interface TrendData {
  date?: string;
  value?: number;
  label?: string;
}

/** 人员统计 */
export interface MemberStats {
  userId?: number;
  userName?: string;
  avatar?: string;
  taskCount?: number;
  completedCount?: number;
  overdueCount?: number;
}

/** 团队效率 */
export interface TeamEfficiency {
  userId?: number;
  userName?: string;
  avatar?: string;
  avgCompletionTime?: number;
  completionRate?: number;
  qualityScore?: number;
}

/** 工作量统计 */
export interface WorkloadStats {
  userId?: number;
  userName?: string;
  avatar?: string;
  totalTasks?: number;
  pendingTasks?: number;
  inProgressTasks?: number;
  completedTasks?: number;
  workloadLevel?: 'low' | 'normal' | 'high' | 'overload';
}

/** 导出选项 */
export interface ExportOptions {
  type: 'excel' | 'pdf' | 'csv';
  dateRange?: { start: string; end: string };
  categories?: string[];
  includeCharts?: boolean;
  includeRawData?: boolean;
}

/** ========== 数据概览 API ========== */

/** 获取数据概览 */
export function fetchOverviewData(params?: { startDate?: string; endDate?: string }) {
  return request<OverviewData>({ url: '/bi/overview', method: 'get', params });
}

/** ========== 项目统计 API ========== */

/** 获取项目状态统计 */
export function fetchProjectStatusStats(params?: { startDate?: string; endDate?: string }) {
  return request<ProjectStats[]>({ url: '/bi/project/status', method: 'get', params });
}

/** 获取项目趋势数据 */
export function fetchProjectTrendData(params?: {
  startDate?: string;
  endDate?: string;
  type?: 'day' | 'week' | 'month';
}) {
  return request<TrendData[]>({ url: '/bi/project/trend', method: 'get', params });
}

/** 获取项目分类统计 */
export function fetchProjectCategoryStats(params?: { startDate?: string; endDate?: string }) {
  return request<ProjectStats[]>({ url: '/bi/project/category', method: 'get', params });
}

/** 获取项目进度统计 */
export function fetchProjectProgressStats(params?: { startDate?: string; endDate?: string }) {
  return request<ProjectStats[]>({ url: '/bi/project/progress', method: 'get', params });
}

/** ========== 任务统计 API ========== */

/** 获取任务状态统计 */
export function fetchTaskStatusStats(params?: { startDate?: string; endDate?: string }) {
  return request<TaskStats[]>({ url: '/bi/task/status', method: 'get', params });
}

/** 获取任务优先级统计 */
export function fetchTaskPriorityStats(params?: { startDate?: string; endDate?: string }) {
  return request<TaskStats[]>({ url: '/bi/task/priority', method: 'get', params });
}

/** 获取任务趋势数据 */
export function fetchTaskTrendData(params?: { startDate?: string; endDate?: string; type?: 'day' | 'week' | 'month' }) {
  return request<TrendData[]>({ url: '/bi/task/trend', method: 'get', params });
}

/** 获取任务人员统计 */
export function fetchTaskMemberStats(params?: { startDate?: string; endDate?: string }) {
  return request<MemberStats[]>({ url: '/bi/task/member', method: 'get', params });
}

/** ========== 团队分析 API ========== */

/** 获取团队效率统计 */
export function fetchTeamEfficiencyStats(params?: { startDate?: string; endDate?: string }) {
  return request<TeamEfficiency[]>({ url: '/bi/team/efficiency', method: 'get', params });
}

/** 获取团队工作量统计 */
export function fetchTeamWorkloadStats(params?: { startDate?: string; endDate?: string }) {
  return request<WorkloadStats[]>({ url: '/bi/team/workload', method: 'get', params });
}

/** ========== 综合数据 API ========== */

/** 获取 BI 仪表盘数据 */
export function fetchBIDashboardData(params?: { startDate?: string; endDate?: string }) {
  return request<{
    overview: OverviewData;
    projectStats: ProjectStats[];
    taskStats: TaskStats[];
    trends: TrendData[];
  }>({ url: '/bi/dashboard', method: 'get', params });
}

/** ========== 导出 API ========== */

/** 导出 BI 报表 */
export function exportBIReport(options: ExportOptions) {
  return request<Blob>({
    url: '/bi/export',
    method: 'post',
    data: options,
    responseType: 'blob'
  });
}

/** 生成导出任务 */
export function generateExportTask(options: ExportOptions) {
  return request<{ taskId: string }>({ url: '/bi/export/task', method: 'post', data: options });
}

/** 获取导出任务状态 */
export function getExportTaskStatus(taskId: string) {
  return request<{
    taskId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    progress?: number;
    downloadUrl?: string;
  }>({ url: `/bi/export/task/${taskId}/status`, method: 'get' });
}

/** 下载导出文件 */
export function downloadExportFile(taskId: string) {
  return request<Blob>({ url: `/bi/export/task/${taskId}/download`, method: 'get', responseType: 'blob' });
}
