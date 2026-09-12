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
});
