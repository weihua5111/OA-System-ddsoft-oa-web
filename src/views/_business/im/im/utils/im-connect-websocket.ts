/**
 * IM WebSocket 建连（Promise 封装，状态由 hooks 回写）
 */

export const IM_WS_CONNECT_TIMEOUT_MS = 15_000;

export type ImWebSocketConnectHooks = {
  getUrl: () => string;
  beforeCreate?: () => void;
  onSocket: (socket: WebSocket | null) => void;
  onOpen: () => void;
  onMessage: (data: unknown) => void;
  onClose: (event: CloseEvent) => void;
  onFailure: (kind: 'create' | 'timeout' | 'error', detail?: unknown) => void;
  log?: (...args: unknown[]) => void;
  warn?: (...args: unknown[]) => void;
  error?: (...args: unknown[]) => void;
};

/** 建立一条 WebSocket；成功 resolve(true)，失败 resolve(false) */
export function connectImWebSocket(hooks: ImWebSocketConnectHooks): Promise<boolean> {
  return new Promise(resolve => {
    const wsUrl = hooks.getUrl();
    if (!wsUrl) {
      hooks.warn?.('[IM WS] WebSocket URL 为空，跳过');
      resolve(false);
      return;
    }

    hooks.beforeCreate?.();

    let socket: WebSocket;
    try {
      socket = new WebSocket(wsUrl);
    } catch (e) {
      hooks.error?.('[IM WS] WebSocket 创建失败:', e);
      hooks.onFailure('create', e);
      hooks.onSocket(null);
      resolve(false);
      return;
    }

    hooks.onSocket(socket);

    const timeout = setTimeout(() => {
      hooks.warn?.('[IM WS] WebSocket 连接超时');
      try {
        socket.close();
      } catch {
        /* ignore */
      }
      hooks.onFailure('timeout');
      resolve(false);
    }, IM_WS_CONNECT_TIMEOUT_MS);

    socket.onopen = () => {
      clearTimeout(timeout);
      hooks.log?.('[IM WS] ✓ WebSocket 连接已建立');
      hooks.onOpen();
      resolve(true);
    };

    socket.onmessage = event => {
      try {
        hooks.onMessage(JSON.parse(event.data));
      } catch (e) {
        hooks.warn?.('[IM WS] 消息解析失败:', event.data, e);
      }
    };

    socket.onerror = () => {
      hooks.warn?.('[IM WS] WebSocket 连接错误');
      hooks.onFailure('error');
      try {
        socket.close();
      } catch {
        /* ignore */
      }
      hooks.onSocket(null);
      resolve(false);
    };

    socket.onclose = event => {
      clearTimeout(timeout);
      hooks.log?.(`[IM WS] WebSocket 连接关闭: code=${event.code}, reason=${event.reason || '无'}`);
      hooks.onClose(event);
      hooks.onSocket(null);
    };
  });
}
