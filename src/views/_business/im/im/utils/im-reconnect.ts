/**
 * 重连退避 + 短窗熔断 + 心跳间隔（纯函数，供 useImWebSocket 使用）
 */
export const IM_RECONNECT_DELAYS = [1000, 2000, 5000, 10000, 15000, 30000] as const;

export const IM_HEARTBEAT_VISIBLE_MS = 30_000;
export const IM_HEARTBEAT_HIDDEN_MS = 120_000;

export const IM_FAIL_WINDOW_MS = 10_000;
export const IM_FAIL_WINDOW_TRIP_AT = 5;
export const IM_FAIL_WINDOW_PAUSE_MS = 30_000;

export type ImFailWindow = { start: number; count: number };

export function reconnectDelayMs(attempt: number, delays: readonly number[] = IM_RECONNECT_DELAYS): number {
  const idx = Math.min(Math.max(attempt - 1, 0), delays.length - 1);
  return delays[idx];
}

/**
 * 累加短窗失败；超过 tripAt 则 tripped（调用方应暂停 pause）。
 */
export function advanceFailWindow(
  window: ImFailWindow,
  now: number,
  opts?: { windowMs?: number; tripAt?: number }
): { window: ImFailWindow; tripped: boolean } {
  const windowMs = opts?.windowMs ?? IM_FAIL_WINDOW_MS;
  const tripAt = opts?.tripAt ?? IM_FAIL_WINDOW_TRIP_AT;
  let next: ImFailWindow = { ...window };
  if (!next.start || now - next.start > windowMs) {
    next = { start: now, count: 0 };
  }
  next.count += 1;
  return { window: next, tripped: next.count > tripAt };
}

export function heartbeatIntervalMs(pageVisible: boolean): number {
  return pageVisible ? IM_HEARTBEAT_VISIBLE_MS : IM_HEARTBEAT_HIDDEN_MS;
}

/** 页面是否可见（SSR / 无 document 时视为可见） */
export function isPageVisible(): boolean {
  return typeof document === 'undefined' || !document.hidden;
}
