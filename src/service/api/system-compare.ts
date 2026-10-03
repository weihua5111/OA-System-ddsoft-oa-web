/**
 * 系统对比模块 API
 *
 * 功能：
 * 1. 系统列表管理（获删/添加/待对比系统）
 * 2. 系统性能数据获取
 * 3. 多系统性能指标对比
 * 4. 导出对比报告
 * 5. 告警阈值设置
 *
 * 技术栈：Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

// ============================================================
// 类型定义
// ============================================================

/** 系统类型 */
export type ProjectType = 'srjeeping' | 'flowsvc';

/** 系统信息 */
export interface SystemInfo {
  /** 系统ID */
  id: string;
  /** 系统名称 */
  name: string;
  /** 系统类型 */
  type: ProjectType;
  /** 系统地址 */
  url: string;
  /** 状态 */
  status: 'online' | 'offline' | 'warning';
  /** 描述 */
  description?: string;
}

/** 系统性能指标 */
export interface SystemMetrics {
  /** 系统ID */
  systemId: string;
  /** 系统名称 */
  systemName: string;
  /** CPU使用率(%) */
  cpuUsage: number;
  /** 内存使用率(%) */
  memoryUsage: number;
  /** 磁盘使用率(%) */
  diskUsage: number;
  /** 网络入口流量 (KB/s) */
  networkIn: number;
  /** 网络出口流量 (KB/s) */
  networkOut: number;
  /** 响应时间 (ms) */
  responseTime: number;
  /** 并发连接数 */
  connections: number;
  /** JVM堆内存使用(MB) */
  jvmHeapUsed: number;
  /** JVM堆内存最大(MB) */
  jvmHeapMax: number;
  /** 数据库连接数 */
  dbConnections: number;
  /** 活跃线程数 */
  activeThreads: number;
  /** 更新时间 */
  updateTime: string;
}

/** 对比数据项 */
export interface CompareDataItem {
  /** 指标名称 */
  metricName: string;
  /** 指标中文名 */
  label: string;
  /** 指标值 */
  value: number;
  /** 单位 */
  unit: string;
  /** 最大值 */
  maxValue?: number;
  /** 最小值 */
  minValue?: number;
  /** 平均值 */
  avgValue?: number;
}

/** 对比结果 */
export interface CompareResult {
  /** 系统列表 */
  systems: SystemMetrics[];
  /** 对比数据 */
  compareData: CompareDataItem[];
  /** 雷达图数据 */
  radarData: RadarDataItem[];
  /** 生成时间 */
  generateTime: string;
}

/** 雷达图数据项 */
export interface RadarDataItem {
  /** 系统ID */
  systemId: string;
  /** 系统名称 */
  systemName: string;
  /** 指标值数组 */
  values: number[];
}

/** 告警阈值配置 */
export interface AlertThreshold {
  /** 指标名称 */
  metricName: string;
  /** 指标中文名 */
  label: string;
  /** 警告阈值 */
  warning: number;
  /** 危险阈值 */
  danger: number;
  /** 单位 */
  unit: string;
}

/** 时间范围 */
export type TimeRange = '1h' | '6h' | '24h' | '7d' | '30d';

/** 查询参数 */
export interface CompareQueryParams {
  /** 系统ID列表 */
  systemIds: string[];
  /** 时间范围 */
  timeRange?: TimeRange;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
}

/** 导出参数 */
export interface ExportParams {
  /** 系统ID列表 */
  systemIds: string[];
  /** 时间范围 */
  timeRange: TimeRange;
  /** 导出格式 */
  format: 'pdf' | 'excel' | 'csv';
  /** 包含图表 */
  includeCharts: boolean;
}

// ============================================================
// API 接口
// ============================================================

/**
 * 获取可选系统列表
 * @description 获取所有可用于对比的系统列表
 */
export function fetchSystemList() {
  return request<SystemInfo[]>({
    url: '/system-compare/systems',
    method: 'get'
  });
}

/**
 * 获取已选系统列表
 * @description 获取当前已添加到对比列表的系统
 */
export function fetchSelectedSystems() {
  return request<SystemInfo[]>({
    url: '/system-compare/selected',
    method: 'get'
  });
}

/**
 * 添加系统到对比列表
 * @param systemId 系统ID
 */
export function fetchAddSystem(systemId: string) {
  return request<SystemInfo[]>({
    url: '/system-compare/selected',
    method: 'post',
    data: { systemId }
  });
}

/**
 * 批量添加系统到对比列表
 * @param systemIds 系统ID列表
 */
export function fetchBatchAddSystems(systemIds: string[]) {
  return request<SystemInfo[]>({
    url: '/system-compare/selected/batch',
    method: 'post',
    data: { systemIds }
  });
}

/**
 * 从对比列表移除系统
 * @param systemId 系统ID
 */
export function fetchRemoveSystem(systemId: string) {
  return request<void>({
    url: `/system-compare/selected/${systemId}`,
    method: 'delete'
  });
}

/**
 * 清空对比列表
 */
export function fetchClearSelected() {
  return request<void>({
    url: '/system-compare/selected',
    method: 'delete'
  });
}

/**
 * 获取系统性能数据
 * @param systemId 系统ID
 */
export function fetchSystemMetrics(systemId: string) {
  return request<SystemMetrics>({
    url: `/system-compare/metrics/${systemId}`,
    method: 'get'
  });
}

/**
 * 批量获取系统性能数据
 * @param systemIds 系统ID列表
 */
export function fetchBatchSystemMetrics(systemIds: string[]) {
  return request<SystemMetrics[]>({
    url: '/system-compare/metrics/batch',
    method: 'post',
    data: { systemIds }
  });
}

/**
 * 获取对比数据
 * @param params 查询参数
 */
export function fetchCompareData(params: CompareQueryParams) {
  return request<CompareResult>({
    url: '/system-compare/compare',
    method: 'post',
    data: params
  });
}

/**
 * 获取历史对比数据
 * @param params 查询参数
 */
export function fetchCompareHistory(params: CompareQueryParams) {
  return request<CompareResult[]>({
    url: '/system-compare/compare/history',
    method: 'post',
    data: params
  });
}

/**
 * 获取告警阈值配置
 */
export function fetchAlertThresholds() {
  return request<AlertThreshold[]>({
    url: '/system-compare/thresholds',
    method: 'get'
  });
}

/**
 * 保存告警阈值配置
 * @param thresholds 阈值配置列表
 */
export function fetchSaveAlertThresholds(thresholds: AlertThreshold[]) {
  return request<void>({
    url: '/system-compare/thresholds',
    method: 'put',
    data: thresholds
  });
}

/**
 * 导出对比报告
 * @param params 导出参数
 */
export function fetchExportReport(params: ExportParams) {
  return request<Blob>({
    url: '/system-compare/export',
    method: 'post',
    data: params,
    responseType: 'blob'
  });
}

/**
 * 获取对比配置
 */
export function fetchCompareConfig() {
  return request<{
    /** 最大对比系统数 */
    maxCompareSystems: number;
    /** 默认时间范围 */
    defaultTimeRange: TimeRange;
    /** 可用的时间范围选项 */
    availableTimeRanges: TimeRange[];
  }>({
    url: '/system-compare/config',
    method: 'get'
  });
}

/**
 * 保存对比配置
 * @param config 配置
 */
export function fetchSaveCompareConfig(config: {
  /** 最大对比系统数 */
  maxCompareSystems?: number;
  /** 默认时间范围 */
  defaultTimeRange?: TimeRange;
}) {
  return request<void>({
    url: '/system-compare/config',
    method: 'put',
    data: config
  });
}
