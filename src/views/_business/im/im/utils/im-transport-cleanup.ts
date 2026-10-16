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

/**
 * 主动关闭前解绑 socket 的事件回调。
 *
 * 20261016-修复「消息收取中…」常驻的根因：
 * 浏览器的 onclose 是**异步**触发的，而 connect() 的第一步就是 disconnect() → closeAllTransports()
 * → 旧 socket.close()。旧 socket 的 onclose 回调里带着两处副作用：
 *   1. hooks.onClose(event)  → handleConnectionClose() → isConnected=false + notifyConnectionChange(false)
 *   2. hooks.onSocket(null)  → 把模块级 ws 句柄置空
 * 两者都会作用在**当前**的连接状态上：只要旧 socket 的 close 事件晚于新 socket 的 open 事件到达
 * （不同 TCP 连接，到达顺序不保证），新建立的连接就会被误判为「已断开」并被清掉句柄。
 *
 * 表现就是：后端日志显示握手通过、连接在线，前端却一直「消息收取中…」，并且不停重连
 * （后端侧对应反复的「登记连接 / 移除一端」）。
 *
 * 被废弃的 socket 不该再影响连接状态，故在主动关闭前先摘掉回调。
 */
function detachSocketHandlers(socket: WebSocket | null): void {
  if (!socket) return;
  socket.onopen = null;
  socket.onmessage = null;
  socket.onerror = null;
  socket.onclose = null;
}

export function cleanupInactiveTransports(active: ImConnectionStrategy, h: ImTransportHandles): ImTransportHandles {
  const next: ImTransportHandles = { ...h };

  if (active !== 'websocket' && next.ws) {
    detachSocketHandlers(next.ws);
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
    // 同上：先摘回调再关，避免异步 onclose 覆盖当前连接状态（详见 detachSocketHandlers 注释）
    detachSocketHandlers(h.ws);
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
