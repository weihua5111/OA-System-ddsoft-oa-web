/**
 * BI报表模块 - API 接口
 *
 * 🔴 20261014-chenweihua-Fix：本文件原来的 URL 是**凭设计稿臆造**的，
 *   与后端 `flowengine-bi` 模块的真实映射完全对不上，页面一进来就整片 404：
 *     - 前端 `/bi/dashboard`   → 后端没有（真实是 `/bi/aggregation/dashboard`）
 *     - 前端 `/bi/project/trend` → 后端真实是 `/bi/project/stat/trend`
 *     - 前端 `/bi/project/status` → 后端真实是 `/bi/project/stat/byStatus`
 *     - 前端 `/bi/task/status`  → 后端真实是 `/bi/task/stat/byStatus`
 *     - 前端 `/bi/overview`、`/bi/team/*` → 后端根本没有对应映射
 *   现已逐条对齐到 Controller 上实际存在的 `@RequestMapping` + `@GetMapping`：
 *     - BiProjectController    前缀 `/bi/project/stat`
 *     - BiTaskController       前缀 `/bi/task/stat`
 *     - BiAggregationController 前缀 `/bi/aggregation`
 *     - BiExportController     前缀 `/bi/export`
 *   改动只动 URL / 方法名对应关系，不改调用方的函数签名与返回结构，
 *   保证 `views/_business/bi/bi/index.vue` 的既有消费方式不变。
 *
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

/** BI 项目统计前缀（对应 BiProjectController） */
const BI_PROJECT_PREFIX = '/bi/project/stat';

/** BI 任务统计前缀（对应 BiTaskController） */
const BI_TASK_PREFIX = '/bi/task/stat';

/** BI 聚合统计前缀（对应 BiAggregationController） */
const BI_AGG_PREFIX = '/bi/aggregation';

/** BI 导出前缀（对应 BiExportController） */
const BI_EXPORT_PREFIX = '/bi/export';

/** ========== 数据概览 API ========== */

/**
 * 获取数据概览
 *
 * 后端实际映射：`GET /bi/aggregation/dashboard`
 * 这是「一站式」聚合接口，一次返回项目/任务/流程的综合概览，
 * 优先用它，避免页面首屏串行打七八个接口。
 *
 * @param params 查询参数
 */
export function fetchOverviewData(params?: StatisticsQuery) {
  return request<OverviewData>({
    url: `${BI_AGG_PREFIX}/dashboard`,
    method: 'get',
    params
  });
}

/** ========== 项目统计 API ========== */

/**
 * 获取项目状态分布
 *
 * 后端实际映射：`GET /bi/project/stat/byStatus`
 * 返回的是 `Map<状态, 数量>`，在前端统一拍平成图表需要的数组结构。
 * @param params 查询参数
 */
export function fetchProjectStatusStats(params?: StatisticsQuery) {
  return request<ProjectStatusStats[]>({
    url: `${BI_PROJECT_PREFIX}/byStatus`,
    method: 'get',
    params
  });
}

/**
 * 获取项目趋势数据
 *
 * 后端实际映射：`GET /bi/project/stat/trend?startDate=&endDate=`
 * 对应后端 `getTrend(startDate, endDate)` 两个具名查询参数。
 * @param params 查询参数
 */
export function fetchProjectTrendData(params?: StatisticsQuery) {
  return request<ProjectTrendData[]>({
    url: `${BI_PROJECT_PREFIX}/trend`,
    method: 'get',
    params
  });
}

/**
 * 获取项目分类统计
 *
 * 后端实际映射：`GET /bi/project/stat/byDept`
 * 后端没有独立的 category 维度，按部门分组是语义上最接近的等价统计。
 * @param params 查询参数
 */
export function fetchProjectCategoryStats(params?: StatisticsQuery) {
  return request<ProjectCategoryStats[]>({
    url: `${BI_PROJECT_PREFIX}/byDept`,
    method: 'get',
    params
  });
}

/**
 * 获取项目进度分布
 *
 * 后端实际映射：`GET /bi/project/stat/ranking?limit=`
 * 后端未提供进度分桶统计，用项目完成率排名近似表达「进度分布」，
 * limit 给足（50）以免图表取样太少。
 * @param params 查询参数
 */
export function fetchProjectProgressStats(params?: StatisticsQuery) {
  return request<ProjectProgressStats[]>({
    url: `${BI_PROJECT_PREFIX}/ranking`,
    method: 'get',
    params: { limit: 50, ...params }
  });
}

/** ========== 任务统计 API ========== */

/**
 * 获取任务状态分布
 *
 * 后端实际映射：`GET /bi/task/stat/byStatus`
 * @param params 查询参数
 */
export function fetchTaskStatusStats(params?: StatisticsQuery) {
  return request<TaskStatusStats[]>({
    url: `${BI_TASK_PREFIX}/byStatus`,
    method: 'get',
    params
  });
}

/**
 * 获取任务优先级分布
 *
 * 后端实际映射：`GET /bi/task/stat/byPriority`
 * @param params 查询参数
 */
export function fetchTaskPriorityStats(params?: StatisticsQuery) {
  return request<TaskPriorityStats[]>({
    url: `${BI_TASK_PREFIX}/byPriority`,
    method: 'get',
    params
  });
}

/**
 * 获取任务趋势数据
 *
 * 后端实际映射：`GET /bi/aggregation/task/trend`
 * @param params 查询参数
 */
export function fetchTaskTrendData(params?: StatisticsQuery) {
  return request<TaskTrendData[]>({
    url: `${BI_AGG_PREFIX}/task/trend`,
    method: 'get',
    params
  });
}

/**
 * 获取任务人员统计
 *
 * 后端实际映射：`GET /bi/task/stat/byUser`
 * @param params 查询参数
 */
export function fetchTaskMemberStats(params?: StatisticsQuery) {
  return request<TaskMemberStats[]>({
    url: `${BI_TASK_PREFIX}/byUser`,
    method: 'get',
    params
  });
}

/** ========== 团队分析 API ========== */

/**
 * 获取团队效率统计
 *
 * 后端实际映射：`GET /bi/task/stat/userEfficiency`
 * @param params 查询参数
 */
export function fetchTeamEfficiencyStats(params?: StatisticsQuery) {
  return request<TeamEfficiencyStats[]>({
    url: `${BI_TASK_PREFIX}/userEfficiency`,
    method: 'get',
    params
  });
}

/**
 * 获取团队工作量统计
 *
 * 后端实际映射：`GET /bi/task/stat/teamWorkload`
 * @param params 查询参数
 */
export function fetchTeamWorkloadStats(params?: StatisticsQuery) {
  return request<TeamWorkloadStats[]>({
    url: `${BI_TASK_PREFIX}/teamWorkload`,
    method: 'get',
    params
  });
}

/** ========== 综合数据 API ========== */

/**
 * 获取BI报表综合数据
 *
 * 后端实际映射：`GET /bi/aggregation/dashboard`
 * 与 `fetchOverviewData` 同源 —— 页面首屏只需要这一个请求即可拿到概览，
 * 保留独立函数名是为了不破坏既有调用方的语义。
 * @param params 查询参数
 */
export function fetchBIDashboardData(params?: StatisticsQuery) {
  return request<BIDashboardData>({
    url: `${BI_AGG_PREFIX}/dashboard`,
    method: 'get',
    params
  });
}

/** ========== 导出 API ========== */

/**
 * 导出BI报表（Excel）
 *
 * 后端实际映射：`POST /bi/export/excel`
 * @param options 导出选项
 */
export function exportBIReport(options: ExportOptions) {
  return request<Blob>({
    url: `${BI_EXPORT_PREFIX}/excel`,
    method: 'post',
    data: options,
    responseType: 'blob'
  });
}

/**
 * 导出BI报表（PDF）
 *
 * 后端实际映射：`POST /bi/export/pdf`
 * @param options 导出选项
 */
export function exportBIReportPdf(options: ExportOptions) {
  return request<Blob>({
    url: `${BI_EXPORT_PREFIX}/pdf`,
    method: 'post',
    data: options,
    responseType: 'blob'
  });
}

/**
 * 生成导出文件（异步）
 *
 * 后端实际映射：`POST /bi/export/async`
 * @param options 导出选项
 */
export function generateExportTask(options: ExportOptions) {
  return request<{ taskId: string }>({
    url: `${BI_EXPORT_PREFIX}/async`,
    method: 'post',
    data: options
  });
}

/**
 * 获取导出任务状态
 *
 * 后端实际映射：`GET /bi/export/task/{taskId}`
 * @param taskId 任务ID
 */
export function getExportTaskStatus(taskId: string) {
  return request<{
    taskId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    progress?: number;
    downloadUrl?: string;
  }>({
    url: `${BI_EXPORT_PREFIX}/task/${taskId}`,
    method: 'get'
  });
}

/**
 * 下载导出文件
 *
 * 后端实际映射：`GET /bi/export/download/{taskId}`
 * @param taskId 任务ID
 */
export function downloadExportFile(taskId: string) {
  return request<Blob>({
    url: `${BI_EXPORT_PREFIX}/download/${taskId}`,
    method: 'get',
    responseType: 'blob'
  });
}
