/**
 * BI报表模块 - API 接口
 * @author chenweihua
 */

import { request } from '@/service/request';
import type {
  BIDashboardData,
  ExportOptions,
  OverviewData,
  ProjectCategoryStats,
  ProjectProgressStats,
  ProjectStatusStats,
  ProjectTrendData,
  StatisticsQuery,
  TaskMemberStats,
  TaskPriorityStats,
  TaskStatusStats,
  TaskTrendData,
  TeamEfficiencyStats,
  TeamWorkloadStats
} from '@/types/api/bi';

/** BI API前缀 */
const BI_API_PREFIX = '/bi';

/** ========== 数据概览 API ========== */

/**
 * 获取数据概览
 * @param params 查询参数
 */
export function fetchOverviewData(params?: StatisticsQuery) {
  return request<OverviewData>({
    url: `${BI_API_PREFIX}/overview`,
    method: 'get',
    params
  });
}

/** ========== 项目统计 API ========== */

/**
 * 获取项目状态分布
 * @param params 查询参数
 */
export function fetchProjectStatusStats(params?: StatisticsQuery) {
  return request<ProjectStatusStats[]>({
    url: `${BI_API_PREFIX}/project/status`,
    method: 'get',
    params
  });
}

/**
 * 获取项目趋势数据
 * @param params 查询参数
 */
export function fetchProjectTrendData(params?: StatisticsQuery) {
  return request<ProjectTrendData[]>({
    url: `${BI_API_PREFIX}/project/trend`,
    method: 'get',
    params
  });
}

/**
 * 获取项目分类统计
 * @param params 查询参数
 */
export function fetchProjectCategoryStats(params?: StatisticsQuery) {
  return request<ProjectCategoryStats[]>({
    url: `${BI_API_PREFIX}/project/category`,
    method: 'get',
    params
  });
}

/**
 * 获取项目进度分布
 * @param params 查询参数
 */
export function fetchProjectProgressStats(params?: StatisticsQuery) {
  return request<ProjectProgressStats[]>({
    url: `${BI_API_PREFIX}/project/progress`,
    method: 'get',
    params
  });
}

/** ========== 任务统计 API ========== */

/**
 * 获取任务状态分布
 * @param params 查询参数
 */
export function fetchTaskStatusStats(params?: StatisticsQuery) {
  return request<TaskStatusStats[]>({
    url: `${BI_API_PREFIX}/task/status`,
    method: 'get',
    params
  });
}

/**
 * 获取任务优先级分布
 * @param params 查询参数
 */
export function fetchTaskPriorityStats(params?: StatisticsQuery) {
  return request<TaskPriorityStats[]>({
    url: `${BI_API_PREFIX}/task/priority`,
    method: 'get',
    params
  });
}

/**
 * 获取任务趋势数据
 * @param params 查询参数
 */
export function fetchTaskTrendData(params?: StatisticsQuery) {
  return request<TaskTrendData[]>({
    url: `${BI_API_PREFIX}/task/trend`,
    method: 'get',
    params
  });
}

/**
 * 获取任务人员统计
 * @param params 查询参数
 */
export function fetchTaskMemberStats(params?: StatisticsQuery) {
  return request<TaskMemberStats[]>({
    url: `${BI_API_PREFIX}/task/member`,
    method: 'get',
    params
  });
}

/** ========== 团队分析 API ========== */

/**
 * 获取团队效率统计
 * @param params 查询参数
 */
export function fetchTeamEfficiencyStats(params?: StatisticsQuery) {
  return request<TeamEfficiencyStats[]>({
    url: `${BI_API_PREFIX}/team/efficiency`,
    method: 'get',
    params
  });
}

/**
 * 获取团队工作量统计
 * @param params 查询参数
 */
export function fetchTeamWorkloadStats(params?: StatisticsQuery) {
  return request<TeamWorkloadStats[]>({
    url: `${BI_API_PREFIX}/team/workload`,
    method: 'get',
    params
  });
}

/** ========== 综合数据 API ========== */

/**
 * 获取BI报表综合数据
 * @param params 查询参数
 */
export function fetchBIDashboardData(params?: StatisticsQuery) {
  return request<BIDashboardData>({
    url: `${BI_API_PREFIX}/dashboard`,
    method: 'get',
    params
  });
}

/** ========== 导出 API ========== */

/**
 * 导出BI报表
 * @param options 导出选项
 */
export function exportBIReport(options: ExportOptions) {
  return request<Blob>({
    url: `${BI_API_PREFIX}/export`,
    method: 'post',
    data: options,
    responseType: 'blob'
  });
}

/**
 * 生成导出文件（异步）
 * @param options 导出选项
 */
export function generateExportTask(options: ExportOptions) {
  return request<{ taskId: string }>({
    url: `${BI_API_PREFIX}/export/task`,
    method: 'post',
    data: options
  });
}

/**
 * 获取导出任务状态
 * @param taskId 任务ID
 */
export function getExportTaskStatus(taskId: string) {
  return request<{
    taskId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    progress?: number;
    downloadUrl?: string;
  }>({
    url: `${BI_API_PREFIX}/export/task/${taskId}/status`,
    method: 'get'
  });
}

/**
 * 下载导出文件
 * @param taskId 任务ID
 */
export function downloadExportFile(taskId: string) {
  return request<Blob>({
    url: `${BI_API_PREFIX}/export/task/${taskId}/download`,
    method: 'get',
    responseType: 'blob'
  });
}
