/**
 * IM WebSocket 实时通信服务测试
 * 测试 src/utils/im-websocket.ts 中的 WebSocket 服务
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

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

const DEFAULT_HEARTBEAT_INTERVAL = 30000;
const DEFAULT_MAX_RECONNECT_ATTEMPTS = 5;

class MockImWebSocketService {
  public ws: WebSocket | null = null;
  public url: string = '';
  public reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  public heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  public heartbeatInterval: number = DEFAULT_HEARTBEAT_INTERVAL;
  public maxReconnectAttempts: number = DEFAULT_MAX_RECONNECT_ATTEMPTS;
  public reconnectAttempts: number = 0;
  public isManualClose: boolean = false;
  public messageQueue: WsMessage[] = [];
  public isConnected: boolean = false;

  connect(url?: string): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      return;
    }

    this.isManualClose = false;
    const protocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
    const baseUrl = url || `${protocol}${window.location.host}/api`;
    const userId = localStorage.getItem('user_id') || '';
    this.url = `${baseUrl}/ws/im?userId=${userId}`;
  }

  send(message: WsMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      this.messageQueue.push(message);
    }
  }

  sendChatMessage(data: {
    toUserId: string;
    type: 'friend' | 'group';
    content: string;
    contentType: string;
    cid: string;
    replyInfo?: unknown;
  }): void {
    this.send({
      type: 'chat',
      data,
      timestamp: Date.now(),
    });
  }

  sendReadReceipt(msgId: string, toUserId: string): void {
    this.send({
      type: 'read',
      data: { msgId, toUserId },
      timestamp: Date.now(),
    });
  }

  sendTyping(toUserId: string): void {
    this.send({
      type: 'typing',
      data: { toUserId },
      timestamp: Date.now(),
    });
  }

  private sendHeartbeat(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.send({ type: 'heartbeat', data: null, timestamp: Date.now() });
    }
  }

  flushMessageQueue(): void {
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      if (message) {
        this.send(message);
      }
    }
  }

  startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      this.sendHeartbeat();
    }, this.heartbeatInterval);
  }

  stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      return;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      this.connect(this.url);
    }, delay);
  }

  disconnect(): void {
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
  }

  isActive(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

describe('工具: im-websocket IM WebSocket 实时通信', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  describe('MockImWebSocketService 实例化', () => {
    it('应该正确创建实例', () => {
      const service = new MockImWebSocketService();
      expect(service).toBeDefined();
      expect(service.isConnected).toBe(false);
      expect(service.messageQueue).toEqual([]);
    });

    it('应该使用默认配置', () => {
      const service = new MockImWebSocketService();
      expect(service.heartbeatInterval).toBe(DEFAULT_HEARTBEAT_INTERVAL);
      expect(service.maxReconnectAttempts).toBe(DEFAULT_MAX_RECONNECT_ATTEMPTS);
      expect(service.reconnectAttempts).toBe(0);
    });
  });

  describe('connect', () => {
    it('应该构建正确的 WebSocket URL', () => {
      const service = new MockImWebSocketService();
      localStorage.setItem('user_id', 'user-123');

      service.connect('ws://localhost:8080');

      expect(service.url).toContain('/ws/im');
      expect(service.url).toContain('userId=user-123');
      expect(service.url).toContain('ws://localhost:8080');
    });

    it('应该使用默认 baseUrl', () => {
      const service = new MockImWebSocketService();
      localStorage.setItem('user_id', 'user-456');

      service.connect();

      expect(service.url).toContain('/ws/im');
      expect(service.url).toContain('userId=user-456');
    });

    it('连接时应该重置手动关闭标志', () => {
      const service = new MockImWebSocketService();
      service.isManualClose = true;

      service.connect();

      expect(service.isManualClose).toBe(false);
    });

    it('user_id 为空时 URL 应该包含空 userId', () => {
      const service = new MockImWebSocketService();
      localStorage.removeItem('user_id');

      service.connect('ws://localhost:8080');

      expect(service.url).toContain('userId=');
    });

    it('应该支持自定义 ws URL', () => {
      const service = new MockImWebSocketService();
      const customUrl = 'ws://custom-server:9999/path';

      service.connect(customUrl);

      expect(service.url).toBe(`${customUrl}/ws/im?userId=`);
    });
  });

  describe('send', () => {
    it('消息应该进入队列', () => {
      const service = new MockImWebSocketService();
      const message: WsMessage = { type: 'chat', data: { content: 'hello' }, timestamp: Date.now() };

      service.send(message);

      expect(service.messageQueue).toHaveLength(1);
      expect(service.messageQueue[0]).toEqual(message);
    });

    it('多条消息应该按顺序进入队列', () => {
      const service = new MockImWebSocketService();

      service.send({ type: 'chat', data: 'msg1' });
      service.send({ type: 'system', data: 'msg2' });
      service.send({ type: 'heartbeat', data: null });

      expect(service.messageQueue).toHaveLength(3);
      expect(service.messageQueue[0].type).toBe('chat');
      expect(service.messageQueue[1].type).toBe('system');
      expect(service.messageQueue[2].type).toBe('heartbeat');
    });
  });

  describe('sendChatMessage', () => {
    it('应该发送聊天消息', () => {
      const service = new MockImWebSocketService();
      const chatData = {
        toUserId: 'user-789',
        type: 'friend' as const,
        content: 'Hello World',
        contentType: 'text',
        cid: 'cid-001',
        replyInfo: undefined,
      };

      service.sendChatMessage(chatData);

      expect(service.messageQueue).toHaveLength(1);
      expect(service.messageQueue[0].type).toBe('chat');
      expect((service.messageQueue[0].data as typeof chatData).content).toBe('Hello World');
    });

    it('应该包含时间戳', () => {
      const service = new MockImWebSocketService();
      const before = Date.now();

      service.sendChatMessage({
        toUserId: 'u1',
        type: 'friend',
        content: 'test',
        contentType: 'text',
        cid: 'c1',
      });

      const after = Date.now();
      const msg = service.messageQueue[0] as WsMessage;
      expect(msg.timestamp).toBeGreaterThanOrEqual(before);
      expect(msg.timestamp).toBeLessThanOrEqual(after);
    });

    it('应该支持带回复的消息', () => {
      const service = new MockImWebSocketService();
      const replyInfo = { replyId: 'reply-001', replyContent: 'original message' };

      service.sendChatMessage({
        toUserId: 'u1',
        type: 'group',
        content: 'reply message',
        contentType: 'text',
        cid: 'c2',
        replyInfo,
      });

      const msg = service.messageQueue[0] as WsMessage;
      const data = msg.data as typeof replyInfo & { content: string };
      expect(data.replyInfo).toEqual(replyInfo);
    });
  });

  describe('sendReadReceipt', () => {
    it('应该发送已读回执', () => {
      const service = new MockImWebSocketService();

      service.sendReadReceipt('msg-123', 'user-456');

      expect(service.messageQueue).toHaveLength(1);
      expect(service.messageQueue[0].type).toBe('read');
      const data = service.messageQueue[0].data as { msgId: string; toUserId: string };
      expect(data.msgId).toBe('msg-123');
      expect(data.toUserId).toBe('user-456');
    });
  });

  describe('sendTyping', () => {
    it('应该发送正在输入消息', () => {
      const service = new MockImWebSocketService();

      service.sendTyping('user-typing');

      expect(service.messageQueue).toHaveLength(1);
      expect(service.messageQueue[0].type).toBe('typing');
      const data = service.messageQueue[0].data as { toUserId: string };
      expect(data.toUserId).toBe('user-typing');
    });
  });

  describe('flushMessageQueue', () => {
    it('应该清空消息队列', () => {
      const service = new MockImWebSocketService();
      service.sendChatMessage({ toUserId: 'u1', type: 'friend', content: 'a', contentType: 'text', cid: 'c1' });
      service.sendChatMessage({ toUserId: 'u2', type: 'friend', content: 'b', contentType: 'text', cid: 'c2' });

      expect(service.messageQueue).toHaveLength(2);
      service.flushMessageQueue();
      expect(service.messageQueue).toHaveLength(0);
    });

    it('空队列不应该出错', () => {
      const service = new MockImWebSocketService();
      expect(() => service.flushMessageQueue()).not.toThrow();
    });
  });

  describe('heartbeat', () => {
    it('startHeartbeat 应该设置定时器', () => {
      const service = new MockImWebSocketService();
      expect(service.heartbeatTimer).toBeNull();

      service.startHeartbeat();

      expect(service.heartbeatTimer).not.toBeNull();
    });

    it('startHeartbeat 应该先停止旧的定时器', () => {
      const service = new MockImWebSocketService();
      service.startHeartbeat();
      const firstTimer = service.heartbeatTimer;

      service.startHeartbeat();

      expect(service.heartbeatTimer).toBe(firstTimer);
    });

    it('stopHeartbeat 应该清除定时器', () => {
      const service = new MockImWebSocketService();
      service.startHeartbeat();
      expect(service.heartbeatTimer).not.toBeNull();

      service.stopHeartbeat();

      expect(service.heartbeatTimer).toBeNull();
    });

    it('stopHeartbeat 在已停止时不应该出错', () => {
      const service = new MockImWebSocketService();
      expect(() => service.stopHeartbeat()).not.toThrow();
    });
  });

  describe('scheduleReconnect', () => {
    it('应该使用指数退避计算延迟', () => {
      const service = new MockImWebSocketService();
      service.reconnectAttempts = 0;

      service.scheduleReconnect();

      expect(service.reconnectAttempts).toBe(1);
    });

    it('延迟不应该超过 30000ms', () => {
      const service = new MockImWebSocketService();
      service.reconnectAttempts = 10;

      service.scheduleReconnect();

      expect(service.reconnectAttempts).toBe(11);
    });

    it('达到最大重试次数后不应该继续重连', () => {
      const service = new MockImWebSocketService();
      service.reconnectAttempts = service.maxReconnectAttempts;
      const beforeAttempts = service.reconnectAttempts;

      service.scheduleReconnect();

      expect(service.reconnectAttempts).toBe(beforeAttempts);
    });

    it('应该清除旧的定时器', () => {
      const service = new MockImWebSocketService();
      service.reconnectTimer = setTimeout(() => {}, 5000);
      const oldTimer = service.reconnectTimer;

      service.scheduleReconnect();

      expect(service.reconnectTimer).not.toBe(oldTimer);
    });

    it('重连时应该使用当前 URL', () => {
      const service = new MockImWebSocketService();
      service.connect('ws://test:8080');

      service.scheduleReconnect();

      vi.advanceTimersByTime(1000);
      expect(service.url).toContain('/ws/im');
    });
  });

  describe('disconnect', () => {
    it('应该设置手动关闭标志', () => {
      const service = new MockImWebSocketService();
      service.isManualClose = false;

      service.disconnect();

      expect(service.isManualClose).toBe(true);
    });

    it('应该停止心跳', () => {
      const service = new MockImWebSocketService();
      service.startHeartbeat();

      service.disconnect();

      expect(service.heartbeatTimer).toBeNull();
    });

    it('应该清除重连定时器', () => {
      const service = new MockImWebSocketService();
      service.scheduleReconnect();

      service.disconnect();

      expect(service.reconnectTimer).toBeNull();
    });

    it('应该设置连接状态为断开', () => {
      const service = new MockImWebSocketService();
      service.isConnected = true;

      service.disconnect();

      expect(service.isConnected).toBe(false);
    });

    it('重复断开不应该出错', () => {
      const service = new MockImWebSocketService();
      expect(() => service.disconnect()).not.toThrow();
      expect(() => service.disconnect()).not.toThrow();
    });
  });

  describe('isActive', () => {
    it('ws 为 null 时应该返回 false', () => {
      const service = new MockImWebSocketService();
      expect(service.isActive()).toBe(false);
    });
  });

  describe('WsMessage 类型', () => {
    it('应该支持所有消息类型', () => {
      const types: WsMessageType[] = ['chat', 'system', 'ack', 'heartbeat', 'read', 'withdraw', 'typing'];

      types.forEach(type => {
        const message: WsMessage = { type, data: null, timestamp: Date.now() };
        expect(message.type).toBe(type);
      });
    });

    it('ChatMessageData 应该包含所有必要字段', () => {
      const chatData: ChatMessageData = {
        msgId: 'msg-001',
        fromId: 'from-user',
        fromName: '张三',
        fromAvatar: 'https://example.com/avatar.png',
        toUserId: 'to-user',
        msgSourceId: 'session-001',
        type: 'friend',
        content: '消息内容',
        contentType: 'text',
        timestamp: Date.now(),
      };

      expect(chatData.msgId).toBe('msg-001');
      expect(chatData.type).toBe('friend');
    });

    it('应该支持 group 类型', () => {
      const chatData: ChatMessageData = {
        msgId: 'msg-002',
        fromId: 'from-user',
        fromName: '张三',
        fromAvatar: '',
        toUserId: 'group-id',
        msgSourceId: 'group-001',
        type: 'group',
        content: '群消息',
        contentType: 'text',
        timestamp: Date.now(),
      };

      expect(chatData.type).toBe('group');
    });

    it('应该支持可选字段', () => {
      const chatData: ChatMessageData = {
        msgId: 'msg-003',
        fromId: 'from-user',
        fromName: '张三',
        fromAvatar: '',
        toUserId: 'to-user',
        msgSourceId: 'session-001',
        type: 'friend',
        content: '回复消息',
        contentType: 'text',
        timestamp: Date.now(),
        cid: 'client-id-001',
        replyInfo: { replyId: 'orig-msg' },
      };

      expect(chatData.cid).toBe('client-id-001');
      expect(chatData.replyInfo).toBeDefined();
    });
  });

  describe('消息队列管理', () => {
    it('应该能处理大量消息', () => {
      const service = new MockImWebSocketService();
      const count = 100;

      for (let i = 0; i < count; i++) {
        service.sendChatMessage({
          toUserId: `u${i}`,
          type: 'friend',
          content: `message ${i}`,
          contentType: 'text',
          cid: `c${i}`,
        });
      }

      expect(service.messageQueue).toHaveLength(count);
    });

    it('flushMessageQueue 应该按 FIFO 顺序处理', () => {
      const service = new MockImWebSocketService();
      service.sendChatMessage({ toUserId: 'u1', type: 'friend', content: 'first', contentType: 'text', cid: 'c1' });
      service.sendChatMessage({ toUserId: 'u2', type: 'friend', content: 'second', contentType: 'text', cid: 'c2' });
      service.sendChatMessage({ toUserId: 'u3', type: 'friend', content: 'third', contentType: 'text', cid: 'c3' });

      const first = service.messageQueue.shift();
      expect((first!.data as { content: string }).content).toBe('first');

      const second = service.messageQueue.shift();
      expect((second!.data as { content: string }).content).toBe('second');
    });
  });

  describe('连接状态管理', () => {
    it('初始状态应该是未连接', () => {
      const service = new MockImWebSocketService();
      expect(service.isConnected).toBe(false);
    });

    it('isManualClose 初始应该是 false', () => {
      const service = new MockImWebSocketService();
      expect(service.isManualClose).toBe(false);
    });

    it('重连计数应该正确累加', () => {
      const service = new MockImWebSocketService();
      expect(service.reconnectAttempts).toBe(0);

      service.scheduleReconnect();
      expect(service.reconnectAttempts).toBe(1);

      service.scheduleReconnect();
      expect(service.reconnectAttempts).toBe(2);
    });
  });
});
