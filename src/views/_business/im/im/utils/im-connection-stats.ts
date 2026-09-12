/**
 * IM 连接统计快照组装（纯函数）
 */
export type ImConnectionStatsInput = {
  connected: boolean;
  connecting: boolean;
  strategy: string;
  networkQuality: string;
  reconnectAttempts: number;
  maxAttempts: number;
  backendAvailable: boolean;
  queuedMessages: number;
  sseConnections: number;
  tabLeadership: Record<string, unknown> | object;
};

export function buildConnectionStats(input: ImConnectionStatsInput) {
  return {
    connected: input.connected,
    connecting: input.connecting,
    strategy: input.strategy,
    networkQuality: input.networkQuality,
    reconnectAttempts: input.reconnectAttempts,
    maxAttempts: input.maxAttempts,
    backendAvailable: input.backendAvailable,
    queuedMessages: input.queuedMessages,
    sseConnections: input.sseConnections,
    tabLeadership: input.tabLeadership
  };
}
