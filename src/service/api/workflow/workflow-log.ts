/**
 * FlowEngine 工作流日志 API - Workflow Log API
 *
 * 后端接口: /workflow/log
 * 对应模块十二: 日志管理接口
 *
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

// ==================== 类型定义 ====================

/** 日志状态 */
export interface LogStatus {
  /** 日志启用状态 */
  enabled?: boolean;
  /** 日志级别 */
  level?: string;
  /** 日志目录 */
  logPath?: string;
  /** 日志文件大小限制 */
  maxFileSize?: string;
  /** 最大保留天数 */
  maxHistory?: number;
}

/** 日志使用情况 */
export interface LogUsage {
  /** 总日志大小（MB） */
  totalSize?: number;
  /** 业务日志大小 */
  businessLogSize?: number;
  /** 性能日志大小 */
  performanceLogSize?: number;
  /** 系统日志大小 */
  systemLogSize?: number;
  /** 日志文件数量 */
  fileCount?: number;
  /** 磁盘使用率 */
  diskUsagePercent?: number;
}

/** 日志级别配置 */
export interface LogLevelConfig {
  /** 日志级别 (TRACE/DEBUG/INFO/WARN/ERROR) */
  level?: string;
}

/** 业务日志状态 */
export interface BusinessLogStatus {
  /** 是否启用 */
  enabled?: boolean;
  /** 记录级别 */
  level?: string;
  /** 排除路径 */
  excludePaths?: string[];
}

/** 性能日志状态 */
export interface PerformanceLogStatus {
  /** 是否启用 */
  enabled?: boolean;
  /** 慢查询阈值（毫秒） */
  slowQueryThreshold?: number;
  /** 采样率 */
  samplingRate?: number;
}

/** 新日志条目 */
export interface NewLogEntry {
  /** 文件名 */
  fileName?: string;
  /** 文件大小 */
  size?: number;
  /** 最后修改时间 */
  lastModified?: string;
}

/** 日志内容 */
export interface LogContent {
  /** 文件名 */
  fileName?: string;
  /** 内容 */
  content?: string;
  /** 行数 */
  lineCount?: number;
  /** 编码 */
  encoding?: string;
}

/** 日志配置 */
export interface LogConfig {
  /** 日志路径 */
  logPath?: string;
  /** 日志级别 */
  level?: string;
  /** 最大文件大小 */
  maxFileSize?: string;
  /** 最大保留天数 */
  maxHistory?: number;
  /** 异步记录 */
  asyncEnabled?: boolean;
}

/** 日志趋势数据 */
export interface LogTrend {
  /** 趋势数据列表 */
  trends?: Array<{
    date: string;
    count: number;
    size: number;
  }>;
  /** 统计周期 */
  period?: string;
}

/** 压缩日志条目 */
export interface CompressedLogEntry {
  /** 文件名 */
  fileName?: string;
  /** 原始大小 */
  originalSize?: number;
  /** 压缩后大小 */
  compressedSize?: number;
  /** 压缩时间 */
  compressedTime?: string;
}

/** 日志列表项 */
export interface LogListItem {
  /** 文件名 */
  fileName?: string;
  /** 大小 */
  size?: number;
  /** 创建时间 */
  createTime?: string;
}

/** 业务日志条目 */
export interface BusinessLogEntry {
  /** 日志ID */
  id?: number;
  /** 操作类型 */
  operation?: string;
  /** 操作人 */
  operator?: string;
  /** 操作时间 */
  operateTime?: string;
  /** 操作结果 */
  result?: string;
  /** 耗时（毫秒） */
  duration?: number;
  /** 请求参数 */
  params?: string;
}

/** 日志分析结果 */
export interface LogAnalysis {
  /** 总日志数 */
  totalCount?: number;
  /** 错误数量 */
  errorCount?: number;
  /** 警告数量 */
  warnCount?: number;
  /** 平均响应时间 */
  avgResponseTime?: number;
  /** 慢查询数量 */
  slowQueryCount?: number;
  /** Top错误 */
  topErrors?: Array<{ message: string; count: number }>;
}

/** 性能日志条目 */
export interface PerformanceLogEntry {
  /** 日志ID */
  id?: number;
  /** 接口路径 */
  uri?: string;
  /** 请求方法 */
  method?: string;
  /** 响应时间（毫秒） */
  responseTime?: number;
  /** 请求时间 */
  requestTime?: string;
  /** 状态码 */
  statusCode?: number;
  /** 客户端IP */
  clientIp?: string;
}

// ==================== API 函数 ====================

// ==================== 日志控制 ====================

/**
 * 获取日志状态
 * GET /workflow/log/admin/status
 */
export function fetchLogStatus() {
  return request<LogStatus>({
    url: '/workflow/log/admin/status',
    method: 'get'
  });
}

/**
 * 获取日志使用情况
 * GET /workflow/log/admin/usage
 */
export function fetchLogUsage() {
  return request<LogUsage>({
    url: '/workflow/log/admin/usage',
    method: 'get'
  });
}

/**
 * 启用日志
 * POST /workflow/log/admin/enable
 */
export function enableLog(data?: LogLevelConfig) {
  return request<void>({
    url: '/workflow/log/admin/enable',
    method: 'post',
    data
  });
}

/**
 * 禁用日志
 * POST /workflow/log/admin/disable
 */
export function disableLog() {
  return request<void>({
    url: '/workflow/log/admin/disable',
    method: 'post'
  });
}

/**
 * 设置业务日志配置
 * POST /workflow/log/admin/business
 */
export function setBusinessLog(data: BusinessLogStatus) {
  return request<void>({
    url: '/workflow/log/admin/business',
    method: 'post',
    data
  });
}

/**
 * 获取业务日志状态
 * GET /workflow/log/admin/business/status
 */
export function fetchBusinessLogStatus() {
  return request<BusinessLogStatus>({
    url: '/workflow/log/admin/business/status',
    method: 'get'
  });
}

/**
 * 设置性能日志配置
 * POST /workflow/log/admin/performance
 */
export function setPerformanceLog(data: PerformanceLogStatus) {
  return request<void>({
    url: '/workflow/log/admin/performance',
    method: 'post',
    data
  });
}

/**
 * 获取性能日志状态
 * GET /workflow/log/admin/performance/status
 */
export function fetchPerformanceLogStatus() {
  return request<PerformanceLogStatus>({
    url: '/workflow/log/admin/performance/status',
    method: 'get'
  });
}

// ==================== 新日志监控 ====================

/**
 * 获取新日志列表
 * GET /workflow/log/new
 */
export function fetchNewLogs() {
  return request<NewLogEntry[]>({
    url: '/workflow/log/new',
    method: 'get'
  });
}

/**
 * 获取新日志内容
 * GET /workflow/log/new/{fileName}
 */
export function fetchNewLogContent(fileName: string) {
  return request<LogContent>({
    url: `/workflow/log/new/${fileName}`,
    method: 'get'
  });
}

/**
 * 获取今日日志
 * GET /workflow/log/new/today
 */
export function fetchTodayLogs() {
  return request<NewLogEntry[]>({
    url: '/workflow/log/new/today',
    method: 'get'
  });
}

/**
 * 获取日志配置
 * GET /workflow/log/config
 */
export function fetchLogConfig() {
  return request<LogConfig>({
    url: '/workflow/log/config',
    method: 'get'
  });
}

/**
 * 获取日志趋势
 * GET /workflow/log/trend
 */
export function fetchLogTrend() {
  return request<LogTrend>({
    url: '/workflow/log/trend',
    method: 'get'
  });
}

// ==================== 压缩日志 ====================

/**
 * 获取压缩日志列表
 * GET /workflow/log/compressed
 */
export function fetchCompressedLogs() {
  return request<CompressedLogEntry[]>({
    url: '/workflow/log/compressed',
    method: 'get'
  });
}

/**
 * 获取压缩日志内容
 * GET /workflow/log/compressed/{fileName}
 */
export function fetchCompressedLogContent(fileName: string) {
  return request<LogContent>({
    url: `/workflow/log/compressed/${fileName}`,
    method: 'get'
  });
}

/**
 * 获取压缩日志文件列表
 * GET /workflow/log/compressed/list
 */
export function fetchCompressedLogList() {
  return request<LogListItem[]>({
    url: '/workflow/log/compressed/list',
    method: 'get'
  });
}

// ==================== 日志监控 ====================

/**
 * 获取业务日志列表
 * GET /workflow/log/business
 */
export function fetchBusinessLogs(params?: { page?: number; pageSize?: number; startTime?: string; endTime?: string }) {
  return request<{ rows: BusinessLogEntry[]; total: number }>({
    url: '/workflow/log/business',
    method: 'get',
    params
  });
}

/**
 * 获取日志分析结果
 * GET /workflow/log/analysis
 */
export function fetchLogAnalysis(params?: { startTime?: string; endTime?: string }) {
  return request<LogAnalysis>({
    url: '/workflow/log/analysis',
    method: 'get',
    params
  });
}

// ==================== 性能日志 ====================

/**
 * 获取性能日志列表
 * GET /workflow/log/performance
 */
export function fetchPerformanceLogs(params?: {
  page?: number;
  pageSize?: number;
  startTime?: string;
  endTime?: string;
}) {
  return request<{ rows: PerformanceLogEntry[]; total: number }>({
    url: '/workflow/log/performance',
    method: 'get',
    params
  });
}

/**
 * 获取性能日志内容
 * GET /workflow/log/performance/{fileName}
 */
export function fetchPerformanceLogContent(fileName: string) {
  return request<LogContent>({
    url: `/workflow/log/performance/${fileName}`,
    method: 'get'
  });
}

// ==================== 业务日志 ====================

/**
 * 获取业务日志列表（备用）
 * GET /workflow/log/business
 */
export function fetchBusinessLogsAlt(params?: {
  page?: number;
  pageSize?: number;
  startTime?: string;
  endTime?: string;
}) {
  return request<{ rows: BusinessLogEntry[]; total: number }>({
    url: '/workflow/log/business',
    method: 'get',
    params
  });
}

/**
 * 获取业务日志内容
 * GET /workflow/log/business/{fileName}
 */
export function fetchBusinessLogContent(fileName: string) {
  return request<LogContent>({
    url: `/workflow/log/business/${fileName}`,
    method: 'get'
  });
}
