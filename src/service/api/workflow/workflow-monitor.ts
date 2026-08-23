/**
 * FlowEngine 工作流监控 API - Workflow Monitor API
 *
 * 后端接口: /workflow/monitor
 * 对应模块十三: 诊断监控接口
 *
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

// ==================== 类型定义 ====================

/** CPU 监控状态 */
export interface CpuStatus {
  /** CPU 使用率（%） */
  usagePercent?: number;
  /** 系统 CPU 使用率（%） */
  systemPercent?: number;
  /** 用户 CPU 使用率（%） */
  userPercent?: number;
  /** CPU 核心数 */
  coreCount?: number;
  /** 负载平均值 */
  loadAverage?: number[];
  /** 监控状态 */
  status?: string;
}

/** CPU 监控报告 */
export interface CpuReport {
  /** 当前使用率 */
  currentUsage?: number;
  /** 平均使用率 */
  averageUsage?: number;
  /** 峰值使用率 */
  peakUsage?: number;
  /** 趋势数据 */
  trend?: Array<{ time: string; value: number }>;
  /** 告警列表 */
  alerts?: string[];
}

/** CPU 系统信息 */
export interface CpuSystem {
  /** 处理器名称 */
  processorName?: string;
  /** 核心数 */
  coreCount?: number;
  /** 逻辑处理器数 */
  logicalProcessorCount?: number;
  /** 系统架构 */
  architecture?: string;
  /** 系统名称 */
  osName?: string;
  /** 系统版本 */
  osVersion?: string;
}

/** CPU 日志记录配置 */
export interface CpuLogging {
  /** 是否启用 */
  enabled?: boolean;
  /** 日志级别 */
  level?: string;
  /** 日志路径 */
  logPath?: string;
  /** 日志格式 */
  format?: string;
}

/** CPU 健康状态 */
export interface CpuHealth {
  /** 健康状态 */
  healthy?: boolean;
  /** 状态码 */
  statusCode?: number;
  /** 状态描述 */
  statusDesc?: string;
  /** 诊断时间 */
  diagnosticTime?: string;
}

/** CPU 监控配置 */
export interface CpuConfig {
  /** 采样间隔（秒） */
  samplingInterval?: number;
  /** 告警阈值 */
  alertThreshold?: number;
  /** 保留历史数 */
  historySize?: number;
  /** 启用状态 */
  enabled?: boolean;
}

// ==================== 堆内存监控类型 ====================

/** 堆内存状态 */
export interface HeapStatus {
  /** 堆内存使用量（MB） */
  heapUsed?: number;
  /** 堆内存最大值（MB） */
  heapMax?: number;
  /** 堆内存使用率（%） */
  usagePercent?: number;
  /** 非堆内存使用量（MB） */
  nonHeapUsed?: number;
  /** 元空间使用量（MB） */
  metaspaceUsed?: number;
  /** 元空间最大值（MB） */
  metaspaceMax?: number;
  /** 监控状态 */
  status?: string;
}

/** 堆内存报告 */
export interface HeapReport {
  /** 当前使用量 */
  currentUsed?: number;
  /** 平均使用量 */
  averageUsed?: number;
  /** 峰值使用量 */
  peakUsed?: number;
  /** 增长趋势 */
  growthTrend?: string;
  /** 告警信息 */
  alerts?: string[];
}

/** 堆内存历史记录 */
export interface HeapHistory {
  /** 历史记录列表 */
  records?: Array<{
    time: string;
    used: number;
    max: number;
    usagePercent: number;
  }>;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
}

// ==================== 资源泄漏检测类型 ====================

/** 资源泄漏状态 */
export interface ResourceLeakStatus {
  /** 检测状态 */
  status?: string;
  /** 是否存在泄漏 */
  hasLeak?: boolean;
  /** 检测到的泄漏数量 */
  leakCount?: number;
  /** 最后检测时间 */
  lastDetectionTime?: string;
  /** 泄漏类型 */
  leakTypes?: string[];
}

/** 资源泄漏报告 */
export interface ResourceLeakReport {
  /** 报告时间 */
  reportTime?: string;
  /** 检测到的泄漏列表 */
  leaks?: Array<{
    type: string;
    resource: string;
    location: string;
    severity: string;
  }>;
  /** 建议 */
  recommendations?: string[];
}

/** 资源泄漏历史 */
export interface ResourceLeakHistory {
  /** 历史记录列表 */
  records?: Array<{
    time: string;
    type: string;
    count: number;
    resolved: boolean;
  }>;
}

// ==================== 资源管理类型 ====================

/** 资源状态 */
export interface ResourceStatus {
  /** 线程数 */
  threadCount?: number;
  /** 峰值线程数 */
  peakThreadCount?: number;
  /** 活动线程数 */
  activeThreadCount?: number;
  /** 守护线程数 */
  daemonThreadCount?: number;
  /** 数据库连接数 */
  dbConnectionCount?: number;
  /** 活跃连接数 */
  activeDbConnections?: number;
  /** 监控状态 */
  status?: string;
}

/** 资源报告 */
export interface ResourceReport {
  /** 资源摘要 */
  summary?: {
    totalThreads?: number;
    totalConnections?: number;
    peakThreads?: number;
    peakConnections?: number;
  };
  /** 趋势数据 */
  trend?: Array<{ time: string; threads: number; connections: number }>;
  /** 告警信息 */
  alerts?: string[];
}

/** 资源历史 */
export interface ResourceHistory {
  /** 历史记录列表 */
  records?: Array<{
    time: string;
    threads: number;
    connections: number;
    memory: number;
  }>;
}

/** 热点资源 */
export interface ResourceHot {
  /** 热点资源列表 */
  resources?: Array<{
    name: string;
    type: string;
    usageCount: number;
    lastUsed: string;
  }>;
}

// ==================== API 函数 ====================

// ==================== CPU监控 ====================

/**
 * 获取 CPU 状态
 * GET /workflow/monitor/cpu/status
 */
export function fetchCpuStatus() {
  return request<CpuStatus>({
    url: '/workflow/monitor/cpu/status',
    method: 'get'
  });
}

/**
 * 获取 CPU 报告
 * GET /workflow/monitor/cpu/report
 */
export function fetchCpuReport() {
  return request<CpuReport>({
    url: '/workflow/monitor/cpu/report',
    method: 'get'
  });
}

/**
 * 获取 CPU 系统信息
 * GET /workflow/monitor/cpu/system
 */
export function fetchCpuSystem() {
  return request<CpuSystem>({
    url: '/workflow/monitor/cpu/system',
    method: 'get'
  });
}

/**
 * 获取 CPU 日志记录配置
 * GET /workflow/monitor/cpu/logging
 */
export function fetchCpuLogging() {
  return request<CpuLogging>({
    url: '/workflow/monitor/cpu/logging',
    method: 'get'
  });
}

/**
 * 获取 CPU 健康状态
 * GET /workflow/monitor/cpu/health
 */
export function fetchCpuHealth() {
  return request<CpuHealth>({
    url: '/workflow/monitor/cpu/health',
    method: 'get'
  });
}

/**
 * 获取 CPU 监控配置
 * GET /workflow/monitor/cpu/config
 */
export function fetchCpuConfig() {
  return request<CpuConfig>({
    url: '/workflow/monitor/cpu/config',
    method: 'get'
  });
}

// ==================== 堆内存监控 ====================

/**
 * 获取堆内存状态
 * GET /workflow/monitor/heap/status
 */
export function fetchHeapStatus() {
  return request<HeapStatus>({
    url: '/workflow/monitor/heap/status',
    method: 'get'
  });
}

/**
 * 获取堆内存报告
 * GET /workflow/monitor/heap/report
 */
export function fetchHeapReport() {
  return request<HeapReport>({
    url: '/workflow/monitor/heap/report',
    method: 'get'
  });
}

/**
 * 获取堆内存历史
 * GET /workflow/monitor/heap/history
 */
export function fetchHeapHistory() {
  return request<HeapHistory>({
    url: '/workflow/monitor/heap/history',
    method: 'get'
  });
}

// ==================== 资源泄漏检测 ====================

/**
 * 获取资源泄漏状态
 * GET /workflow/monitor/resource-leak/status
 */
export function fetchResourceLeakStatus() {
  return request<ResourceLeakStatus>({
    url: '/workflow/monitor/resource-leak/status',
    method: 'get'
  });
}

/**
 * 获取资源泄漏报告
 * GET /workflow/monitor/resource-leak/report
 */
export function fetchResourceLeakReport() {
  return request<ResourceLeakReport>({
    url: '/workflow/monitor/resource-leak/report',
    method: 'get'
  });
}

/**
 * 获取资源泄漏历史
 * GET /workflow/monitor/resource-leak/history
 */
export function fetchResourceLeakHistory() {
  return request<ResourceLeakHistory>({
    url: '/workflow/monitor/resource-leak/history',
    method: 'get'
  });
}

// ==================== 资源管理 ====================

/**
 * 获取资源状态
 * GET /workflow/monitor/resource/status
 */
export function fetchResourceStatus() {
  return request<ResourceStatus>({
    url: '/workflow/monitor/resource/status',
    method: 'get'
  });
}

/**
 * 获取资源报告
 * GET /workflow/monitor/resource/report
 */
export function fetchResourceReport() {
  return request<ResourceReport>({
    url: '/workflow/monitor/resource/report',
    method: 'get'
  });
}

/**
 * 获取资源历史
 * GET /workflow/monitor/resource/history
 */
export function fetchResourceHistory() {
  return request<ResourceHistory>({
    url: '/workflow/monitor/resource/history',
    method: 'get'
  });
}

/**
 * 获取热点资源
 * GET /workflow/monitor/resource/hot
 */
export function fetchResourceHot() {
  return request<ResourceHot>({
    url: '/workflow/monitor/resource/hot',
    method: 'get'
  });
}
