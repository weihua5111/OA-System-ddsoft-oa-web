import { request } from '@/service/request';

/** WebSocket 限流配置项 */
export interface WebsocketConfig {
  /** 配置ID */
  id?: number;
  /** 配置键 */
  configKey: string;
  /** 配置值 */
  configValue: number;
  /** 配置描述 */
  configDesc?: string;
  /** 默认值 */
  defaultValue?: number;
  /** 最小值 */
  minValue?: number;
  /** 最大值 */
  maxValue?: number;
  /** 备注 */
  remark?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
}

/** 获取所有 WebSocket 限流配置 */
export function fetchWebsocketConfigList() {
  return request<WebsocketConfig[]>({
    url: '/monitor/websocket/config/list',
    method: 'get'
  });
}

/** 获取 WebSocket 限流配置详情 */
export function fetchWebsocketConfig(id: number) {
  return request<WebsocketConfig>({
    url: `/monitor/websocket/config/${id}`,
    method: 'get'
  });
}

/** 新增 WebSocket 限流配置 */
export function fetchAddWebsocketConfig(data: WebsocketConfig) {
  return request<void>({
    url: '/monitor/websocket/config',
    method: 'post',
    data
  });
}

/** 修改 WebSocket 限流配置 */
export function fetchUpdateWebsocketConfig(data: WebsocketConfig) {
  return request<void>({
    url: '/monitor/websocket/config',
    method: 'put',
    data
  });
}

/** 重置单个配置为默认值 */
export function fetchResetWebsocketConfig(id: number) {
  return request<void>({
    url: `/monitor/websocket/config/reset/${id}`,
    method: 'post'
  });
}

/** 重置所有配置为默认值 */
export function fetchResetAllWebsocketConfig() {
  return request<void>({
    url: '/monitor/websocket/config/resetAll',
    method: 'post'
  });
}

/** 刷新配置缓存 */
export function fetchRefreshWebsocketConfigCache() {
  return request<void>({
    url: '/monitor/websocket/config/refreshCache',
    method: 'post'
  });
}

// ==================== WebSocket 连接监控 API ====================

/** WebSocket 连接统计 */
export interface WebsocketStats {
  totalConnections: number;
  activeConnections: number;
  idleConnections: number;
  maxConnections: number;
  messagesSent: number;
  messagesReceived: number;
  errorCount: number;
}

/** WebSocket 连接详情 */
export interface WebsocketConnection {
  userId: number;
  userName?: string;
  sessionId: string;
  instanceId: string;
  serverId?: string;
  connectedTime: string;
  lastHeartbeat: string;
  remoteAddress: string;
  protocol?: string;
}

/** 用户连接统计 */
export interface UserConnectionStats {
  userId: number;
  userName?: string;
  connectionCount: number;
  lastActivity: string;
  serverId?: string;
}

/** 获取 WebSocket 连接统计 */
export function fetchWebsocketStats() {
  return request<WebsocketStats>({
    url: '/monitor/websocket/stats',
    method: 'get'
  });
}
