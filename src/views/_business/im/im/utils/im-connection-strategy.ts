/**
 * IM 连接策略纯函数（网络质量 / 冷却 / 策略排序）
 * 便于单测，不依赖 Vue 实例。
 */

export type ImConnectionStrategy = 'webtransport' | 'websocket' | 'sse' | 'long-polling' | 'polling' | 'none';
export type ImNetworkQuality = 'good' | 'poor' | 'bad';

export const IM_DEFAULT_STRATEGIES: ImConnectionStrategy[] = ['websocket', 'sse', 'long-polling', 'polling'];

export function computeNetworkQuality(input: {
  result: 'success' | 'failure';
  consecutiveFailures: number;
  timeSinceLastSuccessMs: number;
}): ImNetworkQuality {
  const { result, consecutiveFailures, timeSinceLastSuccessMs } = input;
  if (result === 'success') {
    if (consecutiveFailures === 0) return 'good';
    if (consecutiveFailures <= 2) return 'poor';
    return 'bad';
  }
  if (consecutiveFailures >= 5 || timeSinceLastSuccessMs > 60000) return 'bad';
  if (consecutiveFailures >= 3 || timeSinceLastSuccessMs > 30000) return 'poor';
  return 'poor';
}

export function maxAttemptsForQuality(quality: ImNetworkQuality, strategy: ImConnectionStrategy): number {
  if (strategy === 'sse') return 1;
  switch (quality) {
    case 'good':
      return 2;
    case 'poor':
      return 3;
    case 'bad':
      return 1;
    default:
      return 2;
  }
}

export function retryDelayForQuality(quality: ImNetworkQuality): number {
  switch (quality) {
    case 'good':
      return 1000;
    case 'poor':
      return 3000;
    case 'bad':
      return 5000;
    default:
      return 2000;
  }
}

export function shouldSkipStrategy(input: {
  strategy: string;
  cooldowns: Record<string, number>;
  now?: number;
  /**
   * 该**策略自身**的最近 HTTP 错误码（已由 ImStrategyRuntime 按策略隔离）
   *
   * 注意：不要绕过 ImStrategyRuntime 直接把全局/其它通道的错误码传进来。
   * 轮询拿到 401/403 并不代表 WebSocket 连不上，跨通道污染会让实时通道
   * 被无谓地冷却 60s。
   */
  lastErrorStatus?: number | null;
  token?: string;
}): { skip: boolean; setCooldownMs?: number } {
  const now = input.now ?? Date.now();
  const cooldownUntil = input.cooldowns[input.strategy] || 0;
  if (cooldownUntil && now < cooldownUntil) {
    return { skip: true };
  }
  // websocket 不受错误码影响：它的可用性只能由握手结果本身判定
  if (input.strategy !== 'websocket' && (input.lastErrorStatus === 401 || input.lastErrorStatus === 403)) {
    return { skip: true, setCooldownMs: 60000 };
  }
  if (!input.token) {
    return { skip: true, setCooldownMs: 30000 };
  }
  return { skip: false };
}

export function orderStrategies(input: {
  base: ImConnectionStrategy[];
  preferWebTransport: boolean;
  stickyStrategy?: ImConnectionStrategy | null;
  stickinessLeft: number;
}): { strategies: ImConnectionStrategy[]; nextStickiness: number } {
  let strategies = [...input.base];
  if (input.preferWebTransport) {
    strategies = ['webtransport', ...strategies.filter(s => s !== 'webtransport')];
  }
  let nextStickiness = input.stickinessLeft;
  if (nextStickiness > 0 && input.stickyStrategy) {
    strategies = strategies.filter(s => s !== input.stickyStrategy);
    strategies.unshift(input.stickyStrategy);
    nextStickiness -= 1;
  }
  return { strategies, nextStickiness };
}

export function applySseFailureThreshold(input: {
  sseFailureCount: number;
  threshold?: number;
}): { cooldownMs: number; resetCount: boolean } | null {
  const threshold = input.threshold ?? 5;
  if (input.sseFailureCount >= threshold) {
    return { cooldownMs: 600_000, resetCount: true };
  }
  return null;
}
