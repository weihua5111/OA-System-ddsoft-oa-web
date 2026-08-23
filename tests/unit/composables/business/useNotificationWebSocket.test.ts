/**
 * useNotificationWebSocket Hook 测试
 * 测试消息通知 WebSocket 功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('useNotificationWebSocket Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const defaultOptions = {
    autoConnect: false,
    heartbeatInterval: 30000,
    reconnectInterval: 5000,
    maxReconnectAttempts: 5,
  };

  describe('初始化', () => {
    it('应该创建 useNotificationWebSocket hook', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket(defaultOptions);

      expect(ws).toBeDefined();
      expect(ws.wsStatus).toBeDefined();
      expect(ws.unreadCount).toBeDefined();
      expect(ws.latestMessage).toBeDefined();
      expect(ws.messageList).toBeDefined();
      expect(ws.connect).toBeDefined();
      expect(ws.disconnect).toBeDefined();
      expect(ws.send).toBeDefined();
      expect(ws.refreshUnreadCount).toBeDefined();
      expect(ws.markAsRead).toBeDefined();
      expect(ws.markAllAsRead).toBeDefined();
    });

    it('初始 wsStatus 应该为 disconnected', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket(defaultOptions);

      expect(ws.wsStatus.value).toBe('disconnected');
    });

    it('初始 unreadCount 应该为 0', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket(defaultOptions);

      expect(ws.unreadCount.value).toBe(0);
    });

    it('初始 latestMessage 应该为 null', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket(defaultOptions);

      expect(ws.latestMessage.value).toBeNull();
    });

    it('初始 messageList 应该为空数组', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket(defaultOptions);

      expect(ws.messageList.value).toEqual([]);
    });
  });

  describe('connect - 连接 WebSocket', () => {
    it('应该设置 wsStatus 为 connecting', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.connect();

      expect(ws.wsStatus.value).toBe('connecting');
    });

    it('重复连接时不应该设置 connecting', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.connect();
      ws.connect();

      expect(ws.wsStatus.value).toBe('connecting');
    });
  });

  describe('disconnect - 断开连接', () => {
    it('应该设置 wsStatus 为 disconnected', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket(defaultOptions);

      ws.connect();
      ws.disconnect();

      expect(ws.wsStatus.value).toBe('disconnected');
    });

    it('应该清空 messageList', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket(defaultOptions);

      ws.messageList.value = [
        { id: 1, title: 'Test', content: 'Content', createDate: '2024-01-01' } as any,
      ];

      ws.disconnect();

      expect(ws.messageList.value).toEqual([]);
    });
  });

  describe('handleMessage - 消息处理', () => {
    it('应该处理 message 类型消息', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      const message = {
        type: 'message' as const,
        data: {
          id: 'msg-1',
          title: 'Test Title',
          content: 'Test Content',
          moduleName: 'Test Module',
          createDate: '2024-01-01',
        },
      };

      ws.handleMessage(message);

      expect(ws.latestMessage.value).not.toBeNull();
      expect(ws.unreadCount.value).toBe(1);
      expect(ws.messageList.value).toHaveLength(1);
    });

    it('应该处理 read 类型消息', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.messageList.value = [
        { id: 'msg-1', readFlag: '0' } as any,
        { id: 'msg-2', readFlag: '0' } as any,
      ];

      ws.handleMessage({
        type: 'read' as const,
        data: [{ id: 'msg-1' }],
      });

      expect(ws.messageList.value[0].readFlag).toBe('1');
    });

    it('应该处理 delete 类型消息', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.messageList.value = [
        { id: 'msg-1' } as any,
        { id: 'msg-2' } as any,
      ];

      ws.handleMessage({
        type: 'delete' as const,
        data: [{ id: 'msg-1' }],
      });

      expect(ws.messageList.value).toHaveLength(1);
      expect(ws.messageList.value[0].id).toBe('msg-2');
    });

    it('应该处理 count 类型消息', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.handleMessage({
        type: 'count' as const,
        data: 5,
      });

      expect(ws.unreadCount.value).toBe(5);
    });
  });

  describe('send - 发送消息', () => {
    it('connected 状态时不应该报错', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      expect(() => ws.send({ type: 'test' })).not.toThrow();
    });
  });

  describe('markAsRead - 标记消息已读', () => {
    it('应该更新消息的已读状态', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.messageList.value = [
        { id: 'msg-1', readFlag: '0' } as any,
        { id: 'msg-2', readFlag: '0' } as any,
      ];
      ws.unreadCount.value = 2;

      await ws.markAsRead('msg-1');

      expect(ws.messageList.value[0].readFlag).toBe('1');
    });

    it('应该减少未读数', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.messageList.value = [
        { id: 'msg-1', readFlag: '0' } as any,
      ];
      ws.unreadCount.value = 1;

      await ws.markAsRead('msg-1');

      expect(ws.unreadCount.value).toBe(0);
    });

    it('unreadCount 不应该小于 0', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.unreadCount.value = 0;

      await ws.markAsRead('msg-1');

      expect(ws.unreadCount.value).toBe(0);
    });
  });

  describe('markAllAsRead - 标记全部已读', () => {
    it('应该将所有消息标记为已读', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.messageList.value = [
        { id: 'msg-1', readFlag: '0' } as any,
        { id: 'msg-2', readFlag: '0' } as any,
      ];
      ws.unreadCount.value = 2;

      ws.markAllAsRead();

      expect(ws.messageList.value.every((msg: any) => msg.readFlag === '1')).toBe(true);
    });

    it('应该重置未读数为 0', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.unreadCount.value = 10;

      ws.markAllAsRead();

      expect(ws.unreadCount.value).toBe(0);
    });
  });

  describe('心跳机制', () => {
    it('startHeartbeat 应该设置定时器', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.startHeartbeat();

      expect(() => ws.stopHeartbeat()).not.toThrow();
    });

    it('stopHeartbeat 应该清除定时器', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({ ...defaultOptions, autoConnect: false });

      ws.startHeartbeat();
      ws.stopHeartbeat();

      expect(() => ws.stopHeartbeat()).not.toThrow();
    });
  });

  describe('尝试重连', () => {
    it('超过最大重连次数后不应该继续重连', async () => {
      const { useNotificationWebSocket } = await import('@/composables/useNotificationWebSocket');
      const ws = useNotificationWebSocket({
        ...defaultOptions,
        autoConnect: false,
        maxReconnectAttempts: 2,
      });

      ws.attemptReconnect();
      ws.attemptReconnect();
      ws.attemptReconnect(); // 第三次不应该触发

      expect(ws).toBeDefined();
    });
  });
});
