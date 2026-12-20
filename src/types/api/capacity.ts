/**
 * 容量治理与预警契约（GET /admin/capacity/overview、/admin/capacity/tiers）。
 *
 * 依赖：后端 CapacityOverviewService 的组装口径。
 * 约束：字段与后端一一对应，不在前端二次推导；预警建议动作由后端给出，前端只展示。
 */

/** 预警级别 */
export type CapacityAlertLevel = 'INFO' | 'WARN' | 'CRITICAL';

export interface CapacityAlert {
  level: CapacityAlertLevel;
  /** 稳定标识：CONNECTION_USAGE / CONNECTION_FORECAST / IN_FLIGHT_USAGE / LATENCY / ERROR_RATE / TOP_TIER / CONNECTION_DEGRADED */
  code: string;
  title: string;
  detail: string;
  /** 可执行动作，如「建议把节点数从 1 提到 6」 */
  suggestion: string;
}

/** 容量档：部署期确定，扩容只改这三项配置，阶梯不会自动调 */
export interface CapacityTierConfig {
  nodes: number;
  nodeMaxInFlight: number;
  nodeMaxConnections: number;
  connectionsPerUser: number;
  clusterMaxInFlight: number;
  clusterMaxConnections: number;
  /** 承载当前在线人数所需的节点数 */
  suggestedNodes: number;
}

export interface CapacityRuntime {
  online: number;
  active: number;
  inFlight: number;
  limit: number;
  tierMaxInFlight: number;
  rejectedTotal: number;
  avgLatencyMs: number;
  errorRate: number;
  windowSamples: number;
}

export interface CapacityConnections {
  ws: number;
  sse: number;
  total: number;
  /** 本次汇总到的节点数 */
  nodes: number;
  /** Redis 不可用时为 true，此时数值会低估实际压力 */
  degraded: boolean;
  /** 在线人数 × connectionsPerUser 的推算值 */
  forecast: number;
}

export interface CapacityCurrentTier {
  onlineThreshold: number;
  perUserConcurrency: number;
  perUserRatePerSecond: number;
  atTopTier: boolean;
}

export interface CapacityOverview {
  enabled: boolean;
  capacity: CapacityTierConfig;
  runtime: CapacityRuntime;
  connections: CapacityConnections;
  tier: CapacityCurrentTier;
  alerts: CapacityAlert[];
  generatedAt: number;
}

export interface CapacityTierRow {
  onlineThreshold: number;
  maxInFlight: number;
  perUserConcurrency: number;
  perUserRatePerSecond: number;
}
