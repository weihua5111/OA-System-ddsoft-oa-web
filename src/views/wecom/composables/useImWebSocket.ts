/**
 * IM WebSocket 连接管理
 *
 * 功能：
 * - 自动连接/重连（指数退避）
 * - 心跳保活（30s 间隔）
 * - 消息路由分发（friend/group/msg_state/open/user_login 等）
 * - 连接状态暴露
 */
import { ref, onUnmounted, type Ref } from 'vue';
import type { WsMessage } from '../types/im';

export interface UseImWebSocketOptions {
  userId: string | Ref<string>;
  onFriendMessage?: (msg: WsMessage) => void;
  onGroupMessage?: (msg: WsMessage) => void;
  onReadReceipt?: (msg: WsMessage) => void;
  onUserOnline?: (msg: WsMessage) => void;
  onUserOffline?: (msg: WsMessage) => void;
  onConnected?: () => void;
  onDisconnected?: () => void;
  onError?: (err: Event) => void;
}

export function useImWebSocket(options: UseImWebSocketOptions) {
  const connected = ref(false);
  const connecting = ref(false);
  const reconnectCount = ref(0);

  let ws: WebSocket | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let destroyed = false;

  function getUserId(): string {
    return typeof options.userId === 'string' ? options.userId : options.userId.value;
  }

  /** 获取 WebSocket URL */
  function getWsUrl(): string {
    const uid = getUserId();
    if (!uid) return '';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    return `${protocol}//${host}/ws-im-native/websocket/${uid}`;
  }

  /** 建立连接 */
  function connect() {
    if (destroyed || connecting.value) return;

    const url = getWsUrl();
    if (!url) {
      console.warn('[IM WS] userId 为空，无法连接');
      return;
    }

    connecting.value = true;
    console.log('[IM WS] 正在连接:', url);

    try {
      ws = new WebSocket(url);
    } catch (e) {
      console.error('[IM WS] 创建连接失败:', e);
      connecting.value = false;
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      console.log('[IM WS] 已连接');
      connected.value = true;
      connecting.value = false;
      reconnectCount.value = 0;
      startHeartbeat();
      options.onConnected?.();
    };

    ws.onmessage = (event) => {
      try {
        // 心跳响应
        if (event.data === 'heartCheck') {
          return;
        }

        const msg: WsMessage = JSON.parse(event.data);
        handleMessage(msg);
      } catch {
        // 非 JSON 消息（可能是心跳字符串）
      }
    };

    ws.onerror = (err) => {
      console.error('[IM WS] 错误:', err);
      options.onError?.(err);
    };

    ws.onclose = (event) => {
      console.log('[IM WS] 已断开, code:', event.code);
      connected.value = false;
      connecting.value = false;
      stopHeartbeat();
      options.onDisconnected?.();

      if (!destroyed) {
        scheduleReconnect();
      }
    };
  }

  /** 消息路由 */
  function handleMessage(msg: WsMessage) {
    switch (msg.type) {
      case 'friend':
        options.onFriendMessage?.(msg);
        break;
      case 'group':
        options.onGroupMessage?.(msg);
        break;
      case 'msg_state':
        options.onReadReceipt?.(msg);
        break;
      case 'user_login':
        options.onUserOnline?.(msg);
        break;
      case 'user_logout':
        options.onUserOffline?.(msg);
        break;
      // open / ack / heartbeat / error 内部处理
    }
  }

  /** 心跳 */
  function startHeartbeat() {
    stopHeartbeat();
    heartbeatTimer = setInterval(() => {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send('heartCheck');
      }
    }, 30000);
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  /** 指数退避重连 */
  function scheduleReconnect() {
    if (destroyed) return;
    const delay = Math.min(1000 * Math.pow(2, reconnectCount.value), 30000);
    reconnectCount.value++;
    console.log(`[IM WS] ${delay / 1000}s 后重连 (第 ${reconnectCount.value} 次)`);

    reconnectTimer = setTimeout(() => {
      connect();
    }, delay);
  }

  /** 主动重连（用于 userId 变更时） */
  function reconnect() {
    disconnect();
    reconnectCount.value = 0;
    setTimeout(() => connect(), 200);
  }

  /** 断开连接 */
  function disconnect() {
    destroyed = true;
    stopHeartbeat();
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (ws) {
      ws.onclose = null;
      ws.close();
      ws = null;
    }
    connected.value = false;
    connecting.value = false;
  }

  /** 发送消息（原始文本） */
  function send(data: string) {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  }

  /** 发送 JSON 消息 */
  function sendJson(data: Record<string, any>) {
    send(JSON.stringify(data));
  }

  onUnmounted(() => {
    disconnect();
  });

  return {
    connected,
    connecting,
    reconnectCount,
    connect,
    disconnect,
    reconnect,
    send,
    sendJson,
  };
}
