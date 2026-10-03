/**
 * 系统监控 API - System Monitor API (FlowEngine 新后端)
 *
 * 接口新后端: D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 后端接口: /system/monitor
 *
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

// ==================== 类型定义 ====================

/** 监控配置实体 */
export interface SysMonitorConfig {
  /** 主键ID */
  id?: number;
  /** 检测间隔（秒） */
  detectionInterval?: number;
  /** 线程增长阈值 */
  threadGrowthThreshold?: number;
  /** 自动清理阈值 */
  autoCleanupThreshold?: number;
  /** 告警冷却时间（秒） */
  alertCooldownTime?: number;
  /** 是否启用自动清理 */
  autoCleanupEnabled?: boolean;
  /** 基线线程数 */
  baselineThreadCount?: number;
  /** 创建人 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新人 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
}

/** 监控告警实体 */
export interface SysMonitorAlert {
  /** 主键ID */
  id?: number;
  /** 告警类型 */
  alertType?: string;
  /** 告警级别 (LOW/MEDIUM/HIGH/CRITICAL) */
  severity?: string;
  /** 告警消息 */
  message?: string;
  /** 告警详情 */
  details?: string;
  /** 触发值 */
  triggerValue?: number;
  /** 阈值 */
  threshold?: number;
  /** 是否已处理 */
  resolved?: boolean;
  /** 处理时间 */
  resolvedTime?: string;
  /** 处理人 */
  resolvedBy?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 清理历史实体 */
export interface SysMonitorCleanupHistory {
  /** 主键ID */
  id?: number;
  /** 清理类型 */
  cleanupType?: string;
  /** 清理数量 */
  cleanupCount?: number;
  /** 清理前数量 */
  beforeCount?: number;
  /** 清理后数量 */
  afterCount?: number;
  /** 执行时长（毫秒） */
  duration?: number;
  /** 执行人 */
  operator?: string;
  /** 执行时间 */
  executeTime?: string;
  /** 结果状态 */
  status?: string;
  /** 备注 */
  remark?: string;
}

/** 资源统计 */
export interface ResourceStats {
  /** 线程数 */
  threadCount?: number;
  /** 最大线程数 */
  maxThreadCount?: number;
  /** 内存使用（MB） */
  memoryUsed?: number;
  /** 内存最大（MB） */
  memoryMax?: number;
  /** 内存使用率（%） */
  memoryUsagePercent?: number;
  /** 活动连接数 */
  activeConnections?: number;
  /** 空闲连接数 */
  idleConnections?: number;
  /** 最大连接数 */
  maxConnections?: number;
}

/** 系统信息 */
export interface SystemInfo {
  /** 系统名称 */
  sysName?: string;
  /** 操作系统 */
  os?: string;
  /** 服务器IP */
  serverIp?: string;
  /** 服务器端口 */
  serverPort?: number;
  /** JVM版本 */
  jvmVersion?: string;
  /** Java版本 */
  javaVersion?: string;
  /** 运行时间 */
  uptime?: string;
  /** 启动时间 */
  startTime?: string;
  /** 磁盘总量（GB） */
  diskTotal?: number;
  /** 磁盘使用（GB） */
  diskUsed?: number;
  /** 磁盘使用率（%） */
  diskUsagePercent?: number;
  /** CPU核心数 */
  cpuCount?: number;
  /** CPU使用率（%） */
  cpuUsagePercent?: number;
}

/** 监控查询参数 */
export interface MonitorQuery {
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 告警类型 */
  alertType?: string;
  /** 是否已处理 */
  resolved?: boolean;
  /** 告警级别 */
  severity?: string;
}

// ==================== API 函数 ====================

/**
 * 获取监控配置
 */
export function fetchMonitorConfig() {
  return request<SysMonitorConfig>({
    url: '/system/monitor/config',
    method: 'get'
  });
}

/**
 * 保存监控配置
 */
export function saveMonitorConfig(data: SysMonitorConfig) {
  return request<void>({
    url: '/system/monitor/config',
    method: 'post',
    data
  });
}

/**
 * 获取系统信息
 */
export function fetchSystemInfo() {
  return request<SystemInfo>({
    url: '/system/monitor/systemInfo',
    method: 'get'
  });
}

/**
 * 获取资源统计
 */
export function fetchResourceStats() {
  return request<ResourceStats>({
    url: '/system/monitor/stats',
    method: 'get'
  });
}

/**
 * 获取告警列表
 */
export function fetchAlerts(params?: MonitorQuery) {
  return request<SysMonitorAlert[]>({
    url: '/system/monitor/alerts',
    method: 'get',
    params
  });
}

/**
 * 获取未处理告警列表
 */
export function fetchUnresolvedAlerts() {
  return request<SysMonitorAlert[]>({
    url: '/system/monitor/alerts/unresolved',
    method: 'get'
  });
}

/**
 * 处理告警
 */
export function resolveAlert(id: number) {
  return request<void>({
    url: `/system/monitor/alerts/resolve/${id}`,
    method: 'put'
  });
}

/**
 * 清除所有告警
 */
export function clearAllAlerts() {
  return request<void>({
    url: '/system/monitor/alerts',
    method: 'delete'
  });
}

/**
 * 触发清理
 */
export function triggerCleanup() {
  return request<void>({
    url: '/system/monitor/cleanup',
    method: 'post'
  });
}

/**
 * 获取清理历史
 */
export function fetchCleanupHistory() {
  return request<SysMonitorCleanupHistory[]>({
    url: '/system/monitor/cleanup/history',
    method: 'get'
  });
}

/**
 * 获取JVM内存信息
 */
export function fetchJvmMemory() {
  return request<{
    heapUsed?: number;
    heapMax?: number;
    heapUsagePercent?: number;
    nonHeapUsed?: number;
    nonHeapMax?: number;
    metaspaceUsed?: number;
    metaspaceMax?: number;
  }>({
    url: '/system/monitor/jvm/memory',
    method: 'get'
  });
}

/**
 * 获取线程信息
 */
export function fetchThreadInfo() {
  return request<{
    threadCount?: number;
    peakThreadCount?: number;
    totalStartedThreadCount?: number;
    daemonThreadCount?: number;
  }>({
    url: '/system/monitor/thread/info',
    method: 'get'
  });
}

/**
 * 获取数据库连接池信息
 */
export function fetchDatabasePool() {
  return request<{
    type?: string;
    activeCount?: number;
    idleCount?: number;
    maxActive?: number;
    minIdle?: number;
    poolPreparedStatements?: number;
  }>({
    url: '/system/monitor/db/pool',
    method: 'get'
  });
}

/**
 * 获取Redis缓存信息
 */
export function fetchRedisCacheInfo() {
  return request<{
    version?: string;
    usedMemory?: string;
    connectedClients?: number;
    uptime?: number;
    keys?: number;
  }>({
    url: '/system/monitor/redis/info',
    method: 'get'
  });
}
