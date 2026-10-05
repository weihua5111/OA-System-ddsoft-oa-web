import { describe, expect, it } from 'vitest';
import { ImStrategyRuntime } from './im-strategy-runtime';

describe('im-strategy-runtime', () => {
  it('setCooldown causes shouldSkip until expiry', () => {
    const rt = new ImStrategyRuntime();
    const now = 1_000_000;
    rt.setCooldown('websocket', 5000, now);
    expect(rt.shouldSkip('websocket', 'tok', null, { now })).toBe(true);
    expect(rt.shouldSkip('websocket', 'tok', null, { now: now + 6000 })).toBe(false);
  });

  it('updateQuality and maxAttempts/retryDelay track quality', () => {
    const rt = new ImStrategyRuntime();
    rt.updateQuality('success', 0, Date.now());
    expect(rt.quality).toBe('good');
    expect(rt.maxAttempts('websocket')).toBe(2);
    expect(rt.retryDelay()).toBe(1000);

    rt.updateQuality('failure', 5, Date.now() - 70_000);
    expect(rt.quality).toBe('bad');
    expect(rt.maxAttempts('websocket')).toBe(1);
  });

  it('checkSseFailureThreshold cools sse and resets count', () => {
    const rt = new ImStrategyRuntime();
    rt.sseFailureCount = 5;
    const warns: string[] = [];
    rt.checkSseFailureThreshold({ warn: m => warns.push(String(m)) });
    expect(rt.sseFailureCount).toBe(0);
    expect(rt.cooldowns.sse).toBeGreaterThan(Date.now());
    expect(warns.length).toBe(1);
  });

  it('optimizeOrder applies stickiness then decrements', () => {
    const rt = new ImStrategyRuntime();
    rt.stickiness = 2;
    const first = rt.optimizeOrder({
      base: ['websocket', 'sse', 'polling'],
      preferWebTransport: false,
      stickyStrategy: 'sse'
    });
    expect(first[0]).toBe('sse');
    expect(rt.stickiness).toBe(1);
  });

  // --- 回归：lastErrorStatus 全局污染导致 WS 被无谓冷却（2026-10-05 修复） ---

  it('轮询的 401 不冷却 websocket（错误码按策略隔离）', () => {
    const rt = new ImStrategyRuntime();
    rt.setStrategyErrorStatus('long-polling', 401);
    // 即便调用方传入全局 401，WS 也不受影响
    expect(rt.shouldSkip('websocket', 'tok', 401)).toBe(false);
    // 而写入方自身仍会被冷却
    expect(rt.shouldSkip('long-polling', 'tok', 401)).toBe(true);
  });

  it('401/403 仅冷却自身策略，不影响其它策略', () => {
    const rt = new ImStrategyRuntime();
    rt.setStrategyErrorStatus('polling', 403);
    expect(rt.shouldSkip('polling', 'tok')).toBe(true);
    expect(rt.shouldSkip('websocket', 'tok', 403)).toBe(false);
    // sse 未被标记，且不应继承 polling 的 403
    expect(rt.shouldSkip('sse', 'tok')).toBe(false);
  });

  it('策略成功（null）后清除自身错误码，不再跳过', () => {
    const rt = new ImStrategyRuntime();
    rt.setStrategyErrorStatus('long-polling', 401);
    expect(rt.getStrategyErrorStatus('long-polling')).toBe(401);
    rt.setStrategyErrorStatus('long-polling', null);
    expect(rt.getStrategyErrorStatus('long-polling')).toBeNull();
    expect(rt.shouldSkip('long-polling', 'tok')).toBe(false);
  });

  it('无 token 时任何策略都跳过', () => {
    const rt = new ImStrategyRuntime();
    expect(rt.shouldSkip('websocket', '')).toBe(true);
  });
});
