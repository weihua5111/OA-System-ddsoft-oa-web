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

  /**
   * 各策略**自身**最近一次 HTTP 错误码
   *
   * 为什么必须按策略分开存：轮询通道拿到 401/403，与 WebSocket 能不能连上
   * 没有任何因果关系。早期实现用一个全局 lastErrorStatus，导致任意一次
   * 业务接口 401/403 会让**全部**策略（含从未尝试过的 WS）一起进 60s 冷却，
   * 实时通道因此长期得不到调度机会。
   */
  private readonly strategyErrorStatus: Record<string, number | null> = {};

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

  /**
   * 记录某个策略自身的 HTTP 错误码
   *
   * 传 null 表示该策略本轮成功，直接清除记录（不再参与跳过判定）。
   */
  setStrategyErrorStatus(strategy: string, status: number | null): void {
    if (!strategy) return;
    if (status === null) {
      Reflect.deleteProperty(this.strategyErrorStatus, strategy);
      return;
    }
    this.strategyErrorStatus[strategy] = status;
  }

  /** 读取某策略自身的 HTTP 错误码 */
  getStrategyErrorStatus(strategy: string): number | null {
    return this.strategyErrorStatus[strategy] ?? null;
  }

  shouldSkip(
    strategy: string,
    token: string,
    lastErrorStatus?: number | null,
    opts?: { log?: ImStrategyRuntimeLog; now?: number }
  ): boolean {
    // 以「该策略自身的错误码」为准；调用方传入的全局 lastErrorStatus 仅作兜底，
    // 且 websocket 策略完全忽略它 —— 轮询的错误码不该判定 WS 不可用。
    const ownStatus = this.getStrategyErrorStatus(strategy);
    const effectiveStatus = strategy === 'websocket' ? null : (ownStatus ?? lastErrorStatus ?? null);

    const r = shouldSkipStrategy({
      strategy,
      cooldowns: this.cooldowns,
      now: opts?.now,
      lastErrorStatus: effectiveStatus,
      token
    });
    if (r.setCooldownMs) this.setCooldown(strategy, r.setCooldownMs, opts?.now);
    if (r.skip) {
      const reason = effectiveStatus === 401 || effectiveStatus === 403 ? `（自身错误码 ${effectiveStatus}）` : '';
      opts?.log?.(`[IM WS] ${strategy} 策略跳过${reason}`);
    }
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
      Reflect.deleteProperty(this.cooldowns, k);
    }
  }
}
