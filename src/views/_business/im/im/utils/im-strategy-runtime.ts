/**
 * IM 策略运行时状态（冷却 / 粘性 / 网络质量 / SSE 失败计数）
 * 纯逻辑可单测；socket 连接仍由 useImWebSocket 持有。
 */
import {
  type ImConnectionStrategy,
  type ImNetworkQuality,
  applySseFailureThreshold,
  computeNetworkQuality,
  maxAttemptsForQuality,
  orderStrategies,
  retryDelayForQuality,
  shouldSkipStrategy
} from './im-connection-strategy';

export type ImStrategyRuntimeLog = (...args: unknown[]) => void;

export class ImStrategyRuntime {
  quality: ImNetworkQuality = 'good';
  stickiness = 0;
  sseFailureCount = 0;
  readonly cooldowns: Record<string, number> = {};

  updateQuality(
    result: 'success' | 'failure',
    consecutiveFailures: number,
    lastSuccessTime: number,
    now = Date.now()
  ): ImNetworkQuality {
    this.quality = computeNetworkQuality({
      result,
      consecutiveFailures,
      timeSinceLastSuccessMs: now - lastSuccessTime
    });
    return this.quality;
  }

  maxAttempts(strategy: ImConnectionStrategy): number {
    return maxAttemptsForQuality(this.quality, strategy);
  }

  retryDelay(): number {
    return retryDelayForQuality(this.quality);
  }

  setCooldown(strategy: string, durationMs: number, now = Date.now()): void {
    if (!strategy || !durationMs) return;
    this.cooldowns[strategy] = now + durationMs;
  }

  shouldSkip(
    strategy: string,
    token: string,
    lastErrorStatus: number | null,
    opts?: { log?: ImStrategyRuntimeLog; now?: number }
  ): boolean {
    const r = shouldSkipStrategy({
      strategy,
      cooldowns: this.cooldowns,
      now: opts?.now,
      lastErrorStatus,
      token
    });
    if (r.setCooldownMs) this.setCooldown(strategy, r.setCooldownMs, opts?.now);
    if (r.skip) opts?.log?.(`[IM WS] ${strategy} 策略跳过`);
    return r.skip;
  }

  checkSseFailureThreshold(opts?: { warn?: ImStrategyRuntimeLog }): void {
    const hit = applySseFailureThreshold({ sseFailureCount: this.sseFailureCount });
    if (!hit) return;
    this.setCooldown('sse', hit.cooldownMs);
    opts?.warn?.(`[IM WS] SSE 连续失败 ${this.sseFailureCount} 次，进入冷却`);
    if (hit.resetCount) this.sseFailureCount = 0;
  }

  optimizeOrder(input: {
    base: ImConnectionStrategy[];
    preferWebTransport: boolean;
    stickyStrategy: ImConnectionStrategy;
  }): ImConnectionStrategy[] {
    const ordered = orderStrategies({
      base: input.base,
      preferWebTransport: input.preferWebTransport,
      stickyStrategy: input.stickyStrategy,
      stickinessLeft: this.stickiness
    });
    this.stickiness = ordered.nextStickiness;
    return ordered.strategies;
  }

  bumpSseFailure(): void {
    this.sseFailureCount += 1;
  }

  resetSseFailures(): void {
    this.sseFailureCount = 0;
  }

  resetCooldowns(): void {
    for (const k of Object.keys(this.cooldowns)) {
      delete this.cooldowns[k];
    }
  }
}
