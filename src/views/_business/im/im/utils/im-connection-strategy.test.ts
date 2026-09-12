import { describe, expect, it } from 'vitest';
import {
  applySseFailureThreshold,
  computeNetworkQuality,
  maxAttemptsForQuality,
  orderStrategies,
  retryDelayForQuality,
  shouldSkipStrategy
} from './im-connection-strategy';

describe('im-connection-strategy', () => {
  it('computeNetworkQuality good on success with no failures', () => {
    expect(computeNetworkQuality({ result: 'success', consecutiveFailures: 0, timeSinceLastSuccessMs: 0 })).toBe(
      'good'
    );
  });

  it('computeNetworkQuality bad after many failures', () => {
    expect(computeNetworkQuality({ result: 'failure', consecutiveFailures: 5, timeSinceLastSuccessMs: 1000 })).toBe(
      'bad'
    );
  });

  it('maxAttemptsForQuality forces sse=1', () => {
    expect(maxAttemptsForQuality('good', 'sse')).toBe(1);
    expect(maxAttemptsForQuality('good', 'websocket')).toBe(2);
  });

  it('retryDelayForQuality scales with quality', () => {
    expect(retryDelayForQuality('good')).toBe(1000);
    expect(retryDelayForQuality('bad')).toBe(5000);
  });

  it('shouldSkipStrategy honors cooldown and missing token', () => {
    const now = 1_000_000;
    expect(
      shouldSkipStrategy({
        strategy: 'websocket',
        cooldowns: { websocket: now + 5000 },
        now,
        token: 't'
      }).skip
    ).toBe(true);

    const noToken = shouldSkipStrategy({
      strategy: 'websocket',
      cooldowns: {},
      now,
      token: ''
    });
    expect(noToken.skip).toBe(true);
    expect(noToken.setCooldownMs).toBe(30000);
  });

  it('orderStrategies prefers WT and sticky', () => {
    const r = orderStrategies({
      base: ['websocket', 'sse', 'long-polling', 'polling'],
      preferWebTransport: true,
      stickyStrategy: 'sse',
      stickinessLeft: 2
    });
    expect(r.strategies[0]).toBe('sse');
    expect(r.strategies).toContain('webtransport');
    expect(r.nextStickiness).toBe(1);
  });

  it('applySseFailureThreshold cools down after threshold', () => {
    expect(applySseFailureThreshold({ sseFailureCount: 4 })).toBeNull();
    const hit = applySseFailureThreshold({ sseFailureCount: 5 });
    expect(hit?.cooldownMs).toBe(600_000);
  });
});
