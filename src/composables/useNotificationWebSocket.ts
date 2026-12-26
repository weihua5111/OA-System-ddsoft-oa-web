/**
 * 消息通知 WebSocket Hook
 *
 * 功能：
 * - 实时接收消息通知
 * - 管理消息未读数
 * - 自动标记已读
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { useWebSocket } from '@vueuse/core';
// 20261226：通知 API 层重构后，历史命名对齐为 SysMessage / fetchUnreadCountList /
// markMessageAsRead（与 MessageMini.vue、NotificationPopup.vue 的别名接入保持一致）
import {
  type SysMessage as MessageNotice,
  fetchUnreadCountList as fetchFindUnreadCountList,
  markMessageAsRead as fetchReadNotice
} from '@/service/api/notification';
import { useAuthStore } from '@/store/modules/auth';
import { useNoticeStore } from '@/store/modules/notice';
import { resolveWsScheme } from '@/utils/wsScheme';

export interface UseNotificationWebSocketOptions {
  /** WebSocket 连接地址 */
  url?: string;
  /** 自动连接 */
  autoConnect?: boolean;
  /** 心跳间隔（毫秒） */
  heartbeatInterval?: number;
  /** 断线重连间隔（毫秒） */
  reconnectInterval?: number;
  /** 最大重连次数 */
  maxReconnectAttempts?: number;
}

export interface NotificationMessage {
  /** 消息类型 */
  type: 'message' | 'read' | 'delete' | 'count';
  /** 消息数据 */
  data: MessageNotice | MessageNotice[] | number;
}

export function useNotificationWebSocket(options: UseNotificationWebSocketOptions = {}) {
  const {
    url: customUrl,
    autoConnect = true,
    heartbeatInterval = 30000,
    reconnectInterval = 5000,
    maxReconnectAttempts = 5
  } = options;

  const authStore = useAuthStore();
  const noticeStore = useNoticeStore();

  /** WebSocket 状态 */
  const wsStatus = ref<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');

  /** 未读消息数 */
  const unreadCount = ref(0);

  /** 最新消息 */
  const latestMessage = ref<MessageNotice | null>(null);

  /** 消息列表 */
  const messageList = ref<MessageNotice[]>([]);

  /** 重连次数 */
  let reconnectAttempts = 0;

  /** 心跳定时器 */
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  /** WebSocket 实例 */
  let ws: WebSocket | null = null;

  /** 获取 WebSocket 地址 */
  function getWebSocketUrl(): string {
    if (customUrl) return customUrl;

    const { VITE_APP_BASE_URL } = import.meta.env;
    const wsProtocol = resolveWsScheme();
    const baseUrl = VITE_APP_BASE_URL || window.location.host;

    return `${wsProtocol}//${baseUrl}/ws/notification?userId=${authStore.userInfo?.user?.userId}`;
  }

  /** 连接 WebSocket */
  function connect() {
    if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) {
      return;
    }

    wsStatus.value = 'connecting';

    try {
      ws = new WebSocket(getWebSocketUrl());

      ws.onopen = () => {
        wsStatus.value = 'connected';
        reconnectAttempts = 0;
        startHeartbeat();

        // 连接成功后获取未读数
        refreshUnreadCount();
      };

      ws.onmessage = event => {
        try {
          const message: NotificationMessage = JSON.parse(event.data);
          handleMessage(message);
        } catch (e) {
          console.error('[NotificationWS] Parse message error:', e);
        }
      };

      ws.onerror = () => {
        wsStatus.value = 'error';
      };

      ws.onclose = () => {
        wsStatus.value = 'disconnected';
        stopHeartbeat();
        attemptReconnect();
      };
    } catch (e) {
      wsStatus.value = 'error';
      console.error('[NotificationWS] Connection error:', e);
    }
  }

  /** 断开连接 */
  function disconnect() {
    stopHeartbeat();
    if (ws) {
      ws.close();
      ws = null;
    }
    wsStatus.value = 'disconnected';
  }

  /** 处理接收到的消息 */
  function handleMessage(message: NotificationMessage) {
    switch (message.type) {
      case 'message':
        // 新消息
        const newMessage = message.data as MessageNotice;
        latestMessage.value = newMessage;
        messageList.value.unshift(newMessage);
        unreadCount.value++;

        // 添加到 noticeStore
        noticeStore.addNotice({
          title: newMessage.moduleName,
          read: false,
          message: newMessage.content,
          // createDate 为可选字段，addNotice.time 要求 string；断言保留运行时原值（含 undefined）
          time: newMessage.createDate as string
        });
        break;

      case 'read':
        // 消息已读
        if (Array.isArray(message.data) && message.data.length > 0 && 'id' in message.data[0]) {
          const readIds = message.data.map(msg => String(msg.id));
          messageList.value.forEach(msg => {
            if (readIds.includes(String(msg.id))) {
              msg.readFlag = '1';
            }
          });
        }
        refreshUnreadCount();
        break;

      case 'delete':
        // 消息删除
        if (Array.isArray(message.data) && message.data.length > 0 && 'id' in message.data[0]) {
          const deleteIds = message.data.map(msg => String(msg.id));
          messageList.value = messageList.value.filter(msg => !deleteIds.includes(String(msg.id)));
        }
        break;

      case 'count':
        // 未读数更新
        if (typeof message.data === 'number') {
          unreadCount.value = message.data;
        }
        break;
    }
  }

  /** 刷新未读数 */
  async function refreshUnreadCount() {
    const { data, error } = await fetchFindUnreadCountList();
    if (!error && data) {
      const unreadModule = data.find(m => m.code === '10000');
      unreadCount.value = unreadModule?.count || 0;
    }
  }

  /** 发送消息 */
  function send(data: unknown) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  }

  /** 开启心跳 */
  function startHeartbeat() {
    stopHeartbeat();
    heartbeatTimer = setInterval(() => {
      send({ type: 'ping' });
    }, heartbeatInterval);
  }

  /** 停止心跳 */
  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  /** 尝试重连 */
  function attemptReconnect() {
    if (reconnectAttempts >= maxReconnectAttempts) {
      console.warn('[NotificationWS] Max reconnect attempts reached');
      return;
    }

    reconnectAttempts++;

    setTimeout(() => {
      connect();
    }, reconnectInterval);
  }

  /** 标记消息已读 */
  async function markAsRead(messageId: string | number) {
    // 后端接口按 number 接收（内部 String(id) 拼参），WS 推送的 id 可能为字符串，
    // 这里仅做类型收窄，运行时仍把原始值透传给 API 层。
    const { error } = await fetchReadNotice(messageId as number);
    if (!error) {
      messageList.value.forEach(msg => {
        if (msg.id === messageId) {
          msg.readFlag = '1';
        }
      });
      unreadCount.value = Math.max(0, unreadCount.value - 1);

      // 通知服务端
      send({ type: 'read', data: [messageId] });
    }
  }

  /** 标记全部已读 */
  function markAllAsRead() {
    messageList.value.forEach(msg => {
      if (msg.readFlag === '0') {
        msg.readFlag = '1';
      }
    });
    unreadCount.value = 0;

    // 通知服务端
    send({ type: 'readAll' });
  }

  // 生命周期
  onMounted(() => {
    if (autoConnect) {
      connect();
    }
  });

  onUnmounted(() => {
    disconnect();
  });

  return {
    // 状态
    wsStatus,
    unreadCount,
    latestMessage,
    messageList,

    // 方法
    connect,
    disconnect,
    send,
    refreshUnreadCount,
    markAsRead,
    markAllAsRead
  };
}

export default useNotificationWebSocket;
