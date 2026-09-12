/**
 * 连接句柄清理：切策略 / 全断 / 禁用通道
 */
import type { ImConnectionStrategy } from '@/views/_business/im/im/utils/im-connection-strategy';

export type ImTransportHandles = {
  ws: WebSocket | null;
  wt: { close: () => void } | null;
  wtWriter: unknown;
  eventSource: EventSource | null;
  pollingTimer: ReturnType<typeof setInterval> | null;
  isPollingActive: boolean;
};

export function cleanupInactiveTransports(active: ImConnectionStrategy, h: ImTransportHandles): ImTransportHandles {
  const next: ImTransportHandles = { ...h };

  if (active !== 'websocket' && next.ws) {
    try {
      next.ws.close(1000, 'switch strategy');
    } catch {
      /* ignore */
    }
    next.ws = null;
  }
  if (active !== 'webtransport' && next.wt) {
    try {
      next.wt.close();
    } catch {
      /* ignore */
    }
    next.wt = null;
    next.wtWriter = null;
  }
  if (active !== 'sse' && next.eventSource) {
    try {
      next.eventSource.close();
    } catch {
      /* ignore */
    }
    next.eventSource = null;
  }
  if (next.pollingTimer) {
    clearInterval(next.pollingTimer);
    next.pollingTimer = null;
  }
  if (active !== 'long-polling' && active !== 'polling') {
    next.isPollingActive = false;
  }
  if (active === 'websocket' || active === 'webtransport') {
    next.isPollingActive = false;
  }
  return next;
}

export function closeAllTransports(h: ImTransportHandles, reason = 'Manual disconnect'): ImTransportHandles {
  if (h.ws) {
    try {
      h.ws.close(1000, reason);
    } catch {
      /* ignore */
    }
  }
  if (h.wt) {
    try {
      h.wt.close();
    } catch {
      /* ignore */
    }
  }
  if (h.eventSource) {
    try {
      h.eventSource.close();
    } catch {
      /* ignore */
    }
  }
  if (h.pollingTimer) {
    clearInterval(h.pollingTimer);
  }
  return {
    ws: null,
    wt: null,
    wtWriter: null,
    eventSource: null,
    pollingTimer: null,
    isPollingActive: false
  };
}
