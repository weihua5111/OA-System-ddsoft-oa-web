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

/**
 * 主动关闭一个 WebSocket，兼容「还在 CONNECTING」的情况。
 *
 * 20261114-修复：对 readyState=CONNECTING 的 ws 直接调 close(1000, ...)，Chrome 会在控制台打
 *   WebSocket connection to 'ws://...' failed: WebSocket is closed before the connection is established.
 * 这个红字本身不影响功能（旧握手确实被取消了），但它会被当成报错刷控制台，且在重连风暴里
 * 反复出现。正确做法：CONNECTING 状态不主动 close，挂一个 onopen，等握手一旦完成立刻 close，
 * 这样既不触发 Chrome 的红字，又能保证半连接最终被服务端心跳/关闭帧清理，不会在 devices 表
 * 里堆积。
 */
function closeWebSocketSafely(socket: WebSocket, reason: string): void {
  detachSocketHandlers(socket);
  if (socket.readyState === WebSocket.CONNECTING) {
    // 握手还在进行：不主动 close（否则 Chrome 报红字），等它 open 后立刻关
    socket.onopen = () => {
      try {
        socket.close(1000, reason);
      } catch {
        /* ignore */
      }
    };
    return;
  }
  try {
    socket.close(1000, reason);
  } catch {
    /* ignore */
  }
}

export function cleanupInactiveTransports(active: ImConnectionStrategy, h: ImTransportHandles): ImTransportHandles {
  const next: ImTransportHandles = { ...h };

  if (active !== 'websocket' && next.ws) {
    closeWebSocketSafely(next.ws, 'switch strategy');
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
  // 20261127-chenweihua：任何策略切换都先停轮询。旧实现切到 long-polling/polling 时
  // 保留 isPollingActive=true，long-polling→polling 切换后旧循环的 shouldContinue
  // 仍为真，新旧两个循环并发跑、各占一条 HTTP 连接。调用方（connectImLongPolling /
  // connectImPolling）在 cleanup 之后会立刻 markPollingActive 重新置真，不受影响。
  next.isPollingActive = false;
  return next;
}

export function closeAllTransports(h: ImTransportHandles, reason = 'Manual disconnect'): ImTransportHandles {
  if (h.ws) {
    closeWebSocketSafely(h.ws, reason);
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
