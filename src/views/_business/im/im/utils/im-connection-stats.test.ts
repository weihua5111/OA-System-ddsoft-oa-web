import { describe, expect, it } from 'vitest';
import { buildConnectionStats } from './im-connection-stats';

describe('im-connection-stats', () => {
  it('buildConnectionStats mirrors snapshot fields', () => {
    const stats = buildConnectionStats({
      connected: true,
      connecting: false,
      strategy: 'websocket',
      networkQuality: 'good',
      reconnectAttempts: 2,
      maxAttempts: 20,
      backendAvailable: true,
      queuedMessages: 3,
      sseConnections: 1,
      tabLeadership: { isLeader: true }
    });
    expect(stats.connected).toBe(true);
    expect(stats.strategy).toBe('websocket');
    expect(stats.queuedMessages).toBe(3);
    expect(stats.tabLeadership).toEqual({ isLeader: true });
  });
});
