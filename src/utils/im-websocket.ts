/**
 * FlowEngine IM WebSocket 实时通讯服务
 * 高性能企业级即时通讯WebSocket客户端
 * @author chenweihua
 * @version 1.0.0
 */

import { useImStore } from '@/views/_business/im/im/store/im';
import type { Message } from '@/views/_business/im/im/types/im';

type WsMessageType = 'chat' | 'system' | 'ack' | 'heartbeat' | 'read' | 'withdraw' | 'typing';

interface WsMessage {
  type: WsMessageType;
  data: unknown;
  timestamp?: number;
}

interface ChatMessageData {
  msgId: string;
  fromId: string;
  fromName: string;
  fromAvatar: string;
  toUserId: string;
  msgSourceId: string;
  type: 'friend' | 'group';
  content: string;
  contentType: string;
  timestamp: number;
  cid?: string;
  replyInfo?: unknown;
}

class ImWebSocketService {
  private ws: WebSocket | null = null;
  private url: string = '';
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatInterval: number = 30000;
  private maxReconnectAttempts: number = 5;
  private reconnectAttempts: number = 0;
  private isManualClose: boolean = false;
  private messageQueue: WsMessage[] = [];
  private isConnected: boolean = false;

  /**
   * 初始化WebSocket连接
   */
  connect(url?: string) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      console.warn('[IM WS] WebSocket already connected');
      return;
    }

    this.isManualClose = false;
    const protocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
    const baseUrl = url || `${protocol}${window.location.host}${import.meta.env.VITE_APP_BASE_API}`;

    // 构建WebSocket URL
    const userId = localStorage.getItem('user_id') || '';
    this.url = `${baseUrl}/ws/im?userId=${userId}`;

    console.log('[IM WS] Connecting to:', this.url);

    try {
      this.ws = new WebSocket(this.url);
      this.setupEventHandlers();
    } catch (error) {
      console.error('[IM WS] Connection error:', error);
      this.scheduleReconnect();
    }
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers() {
    if (!this.ws) return;

    this.ws.onopen = () => {
      console.log('[IM WS] Connected successfully');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.startHeartbeat();

      // 发送队列表中的消息
      this.flushMessageQueue();

      // 更新Store状态
      const imStore = useImStore();
      imStore.wsConnected = true;
    };

    this.ws.onmessage = (event) => {
      try {
        const message: WsMessage = JSON.parse(event.data);
        this.handleMessage(message);
      } catch (error) {
        console.error('[IM WS] Failed to parse message:', error);
      }
    };

    this.ws.onerror = (error) => {
      console.error('[IM WS] Error:', error);
    };

    this.ws.onclose = (event) => {
      console.log('[IM WS] Connection closed:', event.code, event.reason);
      this.isConnected = false;
      this.stopHeartbeat();

      const imStore = useImStore();
      imStore.wsConnected = false;

      if (!this.isManualClose) {
        this.scheduleReconnect();
      }
    };
  }

  /**
   * 处理接收到的消息
   */
  private handleMessage(message: WsMessage) {
    const imStore = useImStore();

    switch (message.type) {
      case 'chat':
        this.handleChatMessage(message.data as ChatMessageData);
        break;

      case 'system':
        this.handleSystemMessage(message.data as { title: string; content: string });
        break;

      case 'ack':
        this.handleAckMessage(message.data as { cid: string; msgId: string });
        break;

      case 'read':
        this.handleReadMessage(message.data as { msgId: string; userId: string });
        break;

      case 'withdraw':
        this.handleWithdrawMessage(message.data as { msgId: string });
        break;

      case 'typing':
        this.handleTypingMessage(message.data as { userId: string; userName: string });
        break;

      case 'heartbeat':
        // 心跳响应，跳过
        break;

      default:
        console.warn('[IM WS] Unknown message type:', message.type);
    }
  }

  /**
   * 处理聊天消息
   */
  private handleChatMessage(data: ChatMessageData) {
    const imStore = useImStore();
    const userId = localStorage.getItem('user_id') || '';

    const message: Message = {
      msgId: data.msgId,
      fromId: data.fromId,
      fromName: data.fromName,
      fromAvatar: data.fromAvatar,
      toUserId: data.toUserId,
      msgSourceId: data.msgSourceId,
      type: data.type,
      content: data.content,
      contentType: data.contentType as any,
      timestamp: data.timestamp,
      readState: 0,
      msgReceiveType: 0,
      msgSourceType: 1,
      isWithdraw: '0',
      mine: data.fromId === userId,
      cid: data.cid,
      status: 'ok',
      replyInfo: data.replyInfo as any,
    };

    // 如果是当前会话的消息，添加到消息列表
    if (imStore.currentSessionId === data.msgSourceId) {
      imStore.messageList = [...imStore.messageList, message];
    }

    // 更新对应会话的未读数和最后消息
    const sessionIdx = imStore.sessionList.findIndex((s) => s.id === data.msgSourceId);
    if (sessionIdx !== -1) {
      // 如果IM弹框没打开，显示通知
      if (!imStore.imVisible && data.fromId !== userId) {
        const sessionName = imStore.sessionList[sessionIdx].name || '新消息';
        this.showNotification(sessionName, data.content);
      }

      // 更新Store
      imStore.sessionList = imStore.sessionList.map((s) => {
        if (s.id !== data.msgSourceId) return s;
        return {
          ...s,
          message: [...(s.message || []), message],
          lastChatTime: new Date(data.timestamp).toISOString(),
          unRead: imStore.currentSessionId !== data.msgSourceId ? (s.unRead || 0) + 1 : (s.unRead || 0),
        };
      });
    }
  }

  /**
   * 处理系统消息
   */
  private handleSystemMessage(data: { title: string; content: string }) {
    window.$message?.info(data.content);
  }

  /**
   * 处理消息ACK
   */
  private handleAckMessage(data: { cid: string; msgId: string }) {
    const imStore = useImStore();

    // 更新消息状态
    const messages = [...imStore.messageList];
    const msgIndex = messages.findIndex((m) => m.cid === data.cid);
    if (msgIndex !== -1) {
      messages[msgIndex] = {
        ...messages[msgIndex],
        msgId: data.msgId,
        status: 'ok',
      };
      imStore.messageList = messages;
    }
  }

  /**
   * 处理已读消息
   */
  private handleReadMessage(data: { msgId: string; userId: string }) {
    const imStore = useImStore();

    // 更新消息的已读状态
    const messages = [...imStore.messageList];
    const msgIndex = messages.findIndex((m) => m.msgId === data.msgId);
    if (msgIndex !== -1) {
      messages[msgIndex] = {
        ...messages[msgIndex],
        readState: 1,
      };
      imStore.messageList = messages;
    }
  }

  /**
   * 处理撤回消息
   */
  private handleWithdrawMessage(data: { msgId: string }) {
    const imStore = useImStore();

    // 从消息列表移除
    imStore.messageList = imStore.messageList.filter((m) => m.msgId !== data.msgId);
    window.$message?.info('对方撤回了一条消息');
  }

  /**
   * 处理正在输入消息
   */
  private handleTypingMessage(data: { userId: string; userName: string }) {
    // 可以在这个地方实现"正在输入"提示
    console.log(`[IM WS] ${data.userName} is typing...`);
  }

  /**
   * 发送消息
   */
  send(message: WsMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      // 消息加入队列，等待连接恢复
      this.messageQueue.push(message);
    }
  }

  /**
   * 发送聊天消息
   */
  sendChatMessage(data: {
    toUserId: string;
    type: 'friend' | 'group';
    content: string;
    contentType: string;
    cid: string;
    replyInfo?: unknown;
  }) {
    this.send({
      type: 'chat',
      data,
      timestamp: Date.now(),
    });
  }

  /**
   * 发送已读回执
   */
  sendReadReceipt(msgId: string, toUserId: string) {
    this.send({
      type: 'read',
      data: { msgId, toUserId },
      timestamp: Date.now(),
    });
  }

  /**
   * 发送正在输入
   */
  sendTyping(toUserId: string) {
    this.send({
      type: 'typing',
      data: { toUserId },
      timestamp: Date.now(),
    });
  }

  /**
   * 发送心跳
   */
  private sendHeartbeat() {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.send({ type: 'heartbeat', data: null, timestamp: Date.now() });
    }
  }

  /**
   * 刷新消息队列
   */
  private flushMessageQueue() {
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      if (message) {
        this.send(message);
      }
    }
  }

  /**
   * 启动心跳
   */
  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      this.sendHeartbeat();
    }, this.heartbeatInterval);
  }

  /**
   * 停止心跳
   */
  private stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  /**
   * 计划重连
   */
  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[IM WS] Max reconnect attempts reached');
      return;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    // 指数退避
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;

    console.log(`[IM WS] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    this.reconnectTimer = setTimeout(() => {
      this.connect(this.url);
    }, delay);
  }

  /**
   * 关闭连接
   */
  disconnect() {
    this.isManualClose = true;
    this.stopHeartbeat();

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      this.ws.close(1000, 'Manual close');
      this.ws = null;
    }

    this.isConnected = false;
    const imStore = useImStore();
    imStore.wsConnected = false;
  }

  /**
   * 显示浏览器通知
   */
  private showNotification(title: string, body: string) {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/logo.png' });
    }
  }

  /**
   * 请求通知权限
   */
  requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  /**
   * 检查连接状态
   */
  isActive(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

// 导出单例
export const imWebSocket = new ImWebSocketService();

// 导出类型
export type { WsMessage, WsMessageType, ChatMessageData };
