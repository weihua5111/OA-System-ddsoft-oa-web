import { describe, expect, it } from 'vitest';
import {
  IM_FAIL_WINDOW_TRIP_AT,
  IM_RECONNECT_DELAYS,
  advanceFailWindow,
  heartbeatIntervalMs,
  isPageVisible,
  reconnectDelayMs
} from './im-reconnect';

describe('im-reconnect', () => {
  it('reconnectDelayMs clamps to delay table', () => {
    expect(reconnectDelayMs(1)).toBe(1000);
    expect(reconnectDelayMs(2)).toBe(2000);
    expect(reconnectDelayMs(99)).toBe(IM_RECONNECT_DELAYS[IM_RECONNECT_DELAYS.length - 1]);
    expect(reconnectDelayMs(0)).toBe(1000);
  });

  it('advanceFailWindow trips after threshold within window', () => {
    const t0 = 1_000_000;
    let w = { start: 0, count: 0 };
    let tripped = false;
    for (let i = 0; i <= IM_FAIL_WINDOW_TRIP_AT; i++) {
      const r = advanceFailWindow(w, t0 + i * 100);
      w = r.window;
      tripped = r.tripped;
    }
    expect(tripped).toBe(true);
    expect(w.count).toBe(IM_FAIL_WINDOW_TRIP_AT + 1);
  });

  it('advanceFailWindow resets after window expires', () => {
    const t0 = 1_000_000;
    const r = advanceFailWindow({ start: t0, count: 4 }, t0 + 11_000);
    expect(r.window.count).toBe(1);
    expect(r.tripped).toBe(false);
  });

  it('heartbeatIntervalMs respects visibility', () => {
    expect(heartbeatIntervalMs(true)).toBe(30_000);
    expect(heartbeatIntervalMs(false)).toBe(120_000);
  });

  it('isPageVisible returns boolean', () => {
    expect(typeof isPageVisible()).toBe('boolean');
  });
});
