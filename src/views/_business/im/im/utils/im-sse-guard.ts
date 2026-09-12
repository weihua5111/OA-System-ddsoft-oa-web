/**
 * SSE 连接表辅助（同 Tab 复用 / 上限）
 */

export const IM_MAX_SSE_PER_TAB = 2;

export type SseReuseDecision =
  { action: 'reuse-existing' } | { action: 'reuse-any-open' } | { action: 'reject-at-cap' } | { action: 'create' };

/** 决定是否新建 / 复用 / 拒绝 SSE */
export function decideSseConnection(input: {
  existing: EventSource | null | undefined;
  openCount: number;
  maxPerTab?: number;
}): SseReuseDecision {
  const max = input.maxPerTab ?? IM_MAX_SSE_PER_TAB;
  const existing = input.existing;
  if (existing && existing.readyState !== EventSource.CLOSED) {
    return { action: 'reuse-existing' };
  }
  if (input.openCount >= max) {
    return { action: 'reuse-any-open' };
  }
  return { action: 'create' };
}

export function countOpenEventSources(map: Map<string, EventSource>): number {
  let n = 0;
  for (const conn of map.values()) {
    if (conn.readyState !== EventSource.CLOSED) n += 1;
  }
  return n;
}

/** 是否存在任意未关闭的 EventSource */
export function findAnyOpenEventSource(map: Map<string, EventSource>): EventSource | null {
  for (const conn of map.values()) {
    if (conn.readyState !== EventSource.CLOSED) return conn;
  }
  return null;
}
