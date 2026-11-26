/**
 * SSE 连接表辅助（同 Tab 复用 / 上限）
 */

// 20261127-chenweihua：上限从 2 收敛为 1。浏览器同源 HTTP/1.1 只有 6 条连接，
// 全局 /api/sse 已常驻占 1 条，IM SSE 再占 2 条（乘上多标签页）会把连接池占满，
// 普通接口全部排队到超时。每标签页 IM 最多 1 条 SSE 才守得住连接预算。
export const IM_MAX_SSE_PER_TAB = 1;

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
