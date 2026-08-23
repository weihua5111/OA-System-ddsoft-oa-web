import { request } from '@/service/request';

/** WebSocket日志统计数据 */
export interface WebSocketLogStats {
  onlineCount: number;
  todayTotalCount: number;
  todayOnlineUserCount: number;
  todayDisconnectCount: number;
  onlineUserCount: number;
  onlineIpCount: number;
}

/** WebSocket日志项 */
export interface WebSocketLogItem {
  id: string;
  sessionId: string;
  userId: number;
  userName: string;
  deptName: string;
  ipAddress: string;
  location: string;
  browser: string;
  os: string;
  deviceType: string;
  clientKey: string;
  connectionType: string;
  connectTime: string;
  disconnectTime: string;
  durationSeconds: number;
  disconnectReason: string;
  status: string;
  tenantId: string;
  createTime: string;
  updateTime: string;
}

/** 获取WebSocket日志统计 */
export function fetchWebSocketLogStats() {
  return request<WebSocketLogStats>({
    url: '/monitor/websocket/log/stats',
    method: 'get'
  });
}

/** 分页查询WebSocket日志 */
export function fetchWebSocketLogList(params?: {
  pageNum?: number;
  pageSize?: number;
  userName?: string;
  ipAddress?: string;
}) {
  return request<{ rows: WebSocketLogItem[]; total: number }>({
    url: '/monitor/websocket/log/list',
    method: 'get',
    params
  });
}

/** 根据用户ID查询连接历史 */
export function fetchWebSocketLogHistory(userId: number | string, limit?: number) {
  return request<WebSocketLogItem[]>({
    url: `/monitor/websocket/log/history/${userId}`,
    method: 'get',
    params: { limit }
  });
}

/** 统计连接数量 */
export function fetchWebSocketLogCount(params?: {
  userName?: string;
  ipAddress?: string;
  minuteStart?: number;
  minuteEnd?: number;
}) {
  return request<number>({
    url: '/monitor/websocket/log/count',
    method: 'get',
    params
  });
}
