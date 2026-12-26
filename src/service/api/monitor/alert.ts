/**
 * 告警管理 API - Alert Management API
 *
 * 提供资源监测告警、内存泄漏检测、WebSocket连接监控等功能
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

/**
 * 告警模块支持的监控项目键。
 * monitor/index.ts 的 ProjectType 目前只登记了 flowengine，而本模块历史上使用
 * srjeeping / flowsvc 两套项目配置；这里按本文件 projectConfig 的真实键本地收敛，
 * 不修改 monitor/index.ts 的既有导出语义。
 */
export type AlertProjectKey = 'srjeeping' | 'flowsvc';

/** 项目配置映射 */
const projectConfig: Record<AlertProjectKey, { baseUrl: string; apiPrefix: string }> = {
  srjeeping: {
    baseUrl: '',
    apiPrefix: '/monitor'
  },
  flowsvc: {
    baseUrl: '/flowhost',
    apiPrefix: '/monitor'
  }
};

// 类型定义

/** 告警记录 */
export interface AlertRecord {
  timestamp: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  type: string;
  message: string;
  value?: number;
  details?: string;
}

/** 泄漏记录 */
export interface LeakRecord {
  timestamp: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  type: string;
  message: string;
  value?: number;
  details?: string;
}

/** 告警配置 */
export interface AlertConfig {
  detectionInterval: string;
  threadGrowthThreshold: number;
  autoCleanupThreshold: number;
  alertCooldownTime: string;
  autoCleanupEnabled: boolean;
  baselineThreadCount: number;
  currentThreadCount: number;
  threadGrowth: number;
}

/** WebSocket统计（旧接口，兼容） */
export interface WebSocketStats {
  imChatCount: number;
  messageNotificationCount: number;
  proxyCount: number;
  totalCount: number;
}

/** WebSocket统计（新版，对应后端 WebSocketStatsVO） */
export interface WebSocketStatsVO {
  totalConnections: number;
  activeConnections: number;
  idleConnections: number;
  maxConnections: number;
  messagesSent: number;
  messagesReceived: number;
  errorCount: number;
}

/** WebSocket清理结果 */
export interface WebSocketCleanupResult {
  totalClosed: number;
  imChatClosed: number;
  messageNotificationClosed: number;
  proxyClosed: number;
  beforeTotal: number;
  afterTotal: number;
}

/** 连接池统计 */
export interface ConnectionPoolStats {
  totalCount: number;
  activeCount: number;
  idleCount: number;
  type: string;
}

/** 连接池清理结果 */
export interface ConnectionPoolCleanupResult {
  cleanedConnections: number;
  beforeTotal: number;
  beforeActive: number;
  beforeIdle: number;
  afterTotal: number;
  afterActive: number;
  afterIdle: number;
}

/** 智能清理器统计 */
export interface SmartCleanerStats {
  totalCleanupCount: number;
  totalThreadsCleaned: number;
  lastCleanupTime: number;
  lastDeepCleanupTime: number;
  currentThreadCount: number;
  threshold: number;
  safeThreadCount: number;
  dailyCleanupTime: string;
}

/** 内存详情 */
export interface MemoryDetail {
  type: string;
  description: string;
  size: number;
  percent: number;
}

/** 日志文件 */
export interface LogFile {
  name: string;
  path: string;
  size: number;
  sizeText: string;
  lastModified: number;
  isDirectory: boolean;
  exists: boolean;
}

// API 函数

/**
 * 获取告警配置
 */
export function fetchAlertConfig(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get<{ config: AlertConfig }>(`${config.baseUrl}${config.apiPrefix}/leak/alertConfig`);
}

/**
 * 设置自动清理
 */
export function setAutoCleanup(project: AlertProjectKey, enabled: boolean) {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/leak/setAutoCleanup`, { enabled });
}

/**
 * 忽略告警
 */
export function ignoreAlert(project: AlertProjectKey, alertType: string, duration: number) {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/leak/ignoreAlert`, null, {
    params: { alertType, duration }
  });
}

/**
 * 重置基线
 */
export function resetBaseline(project: AlertProjectKey) {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/leak/resetBaseline`);
}

/**
 * 清除所有告警
 */
export function clearAlerts(project: AlertProjectKey) {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/leak/clearAlerts`);
}

/**
 * 获取WebSocket统计（对应后端 MonitorWebSocketController）
 */
export function fetchWebSocketStats() {
  return request.get<{ data: WebSocketStatsVO }>('/monitor/websocket/stats');
}

/**
 * 清理WebSocket连接（对应后端 MonitorWebSocketController）
 */
export function cleanupWebSocketConnections() {
  return request.post('/monitor/websocket/cleanup');
}

/**
 * 获取连接池统计
 */
export function fetchConnectionPoolStats(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get<{ stats: ConnectionPoolStats }>(`${config.baseUrl}${config.apiPrefix}/connectionPool/stats`);
}

/**
 * 清理连接池
 */
export function cleanupConnectionPool(project: AlertProjectKey) {
  const config = projectConfig[project];
  return request.post<{ result: ConnectionPoolCleanupResult }>(
    `${config.baseUrl}${config.apiPrefix}/connectionPool/cleanup`
  );
}

/**
 * 获取智能线程清理器统计
 */
export function fetchSmartCleanerStats(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get<{ stats: SmartCleanerStats }>(`${config.baseUrl}${config.apiPrefix}/smartCleaner/stats`);
}

/**
 * 获取智能连接池清理器统计
 */
export function fetchSmartConnectionPoolCleanerStats(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get<{ stats: SmartCleanerStats }>(
    `${config.baseUrl}${config.apiPrefix}/smartConnectionPoolCleaner/stats`
  );
}

/**
 * 触发智能清理
 */
export function triggerSmartCleanup(project: AlertProjectKey, isDeepCleanup: boolean) {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/smartCleaner/trigger`, null, {
    params: { isDeepCleanup }
  });
}

/**
 * 触发智能连接池清理
 */
export function triggerSmartConnectionPoolCleanup(project: AlertProjectKey, isDeepCleanup: boolean) {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/smartConnectionPoolCleaner/trigger`, null, {
    params: { isDeepCleanup }
  });
}

/**
 * 获取内存详情
 */
export function fetchMemoryDetails(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get<{ details: MemoryDetail[] }>(`${config.baseUrl}${config.apiPrefix}/leak/memoryDetails`);
}

/**
 * 获取日志文件列表
 */
export function fetchLogFiles(project: AlertProjectKey, path?: string) {
  const config = projectConfig[project];
  return request.get<{ files: LogFile[]; logsPath: string; currentPath: string }>(
    `${config.baseUrl}${config.apiPrefix}/leak/listLogs`,
    { params: { path: path || '' } }
  );
}

/**
 * 下载日志文件
 */
export function downloadLogFile(project: AlertProjectKey, fileName: string) {
  const config = projectConfig[project];
  return request.get(`${config.baseUrl}${config.apiPrefix}/leak/downloadLog`, {
    params: { fileName },
    responseType: 'blob'
  });
}

/**
 * 线程清理
 */
export function cleanupThreads(project: AlertProjectKey) {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/cleanup`);
}

/**
 * 触发检测
 */
export function triggerDetection(project: AlertProjectKey) {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/leak/trigger`);
}

/**
 * 生成报告
 */
export function generateReport(project: AlertProjectKey) {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/leak/generateReport`);
}

/**
 * 获取资源监测报告
 */
export function fetchMonitorReport(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get(`${config.baseUrl}${config.apiPrefix}/report`);
}

/**
 * 获取资源监测状态
 */
export function fetchMonitorStatus(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get(`${config.baseUrl}${config.apiPrefix}/status`);
}

/**
 * 获取线程分析
 */
export function fetchThreadAnalysis(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get(`${config.baseUrl}${config.apiPrefix}/thread/analysis`);
}

// 泄漏相关 API

/**
 * 获取泄漏记录
 */
export function fetchLeakRecords(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get<{ recentLeaks: LeakRecord[]; records: LeakRecord[] }>(
    `${config.baseUrl}${config.apiPrefix}/leak/report`
  );
}

/**
 * 清除泄漏记录
 */
export function clearLeakRecords(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/leak/clearAlerts`);
}

/**
 * 触发泄漏检测
 */
export function triggerLeakDetection(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/leak/trigger`);
}

/**
 * 获取清理历史
 */
export function fetchCleanupHistory(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get<{
    history: Array<{ timestamp: number; beforeThreadCount: number; afterThreadCount: number; cleanedCount: number }>;
  }>(`${config.baseUrl}${config.apiPrefix}/leak/cleanupHistory`);
}

/**
 * 获取连接池详情
 */
export function fetchConnectionPoolInfo(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.get<{ pool: Record<string, any> }>(`${config.baseUrl}${config.apiPrefix}/leak/connectionPool`);
}

/**
 * 清理数据库连接
 */
export function cleanupConnections(project: AlertProjectKey = 'srjeeping') {
  const config = projectConfig[project];
  return request.post(`${config.baseUrl}${config.apiPrefix}/leak/cleanupConnections`);
}
