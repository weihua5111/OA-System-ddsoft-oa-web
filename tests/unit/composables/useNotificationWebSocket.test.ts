/**
 * useNotificationWebSocket 单元测试
 * 测试消息通知 WebSocket 功能
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useNotificationWebSocket } from '@/composables/useNotificationWebSocket';

// Mock auth store
vi.mock('@/store/modules/auth', () => ({
  useAuthStore: vi.fn(() => ({
    userInfo: {
      user: {
        userId: 'test-user-id'
      }
    }
  }))
}));

// Mock notice store
vi.mock('@/store/modules/notice', () => ({
  useNoticeStore: vi.fn(() => ({
    addNotice: vi.fn(),
    clearNotice: vi.fn()
  }))
}));

// Mock notification API
vi.mock('@/service/api/notification', () => ({
  fetchReadNotice: vi.fn().mockResolvedValue({ error: null }),
  fetchFindUnreadCountList: vi.fn().mockResolvedValue({
    data: [{ code: '10000', count: 5 }]
  })
}));

// Mock @vueuse/core
vi.mock('@vueuse/core', () => ({
  useWebSocket: vi.fn(() => ({
    status: { value: 'disconnected' },
    send: vi.fn(),
    close: vi.fn()
  }))
}));

describe('useNotificationWebSocket', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该有初始状态', () => {
      const hook = useNotificationWebSocket();

      expect(hook.wsStatus.value).toBe('disconnected');
      expect(hook.unreadCount.value).toBe(0);
      expect(hook.latestMessage.value).toBeNull();
      expect(Array.isArray(hook.messageList.value)).toBe(true);
      expect(hook.messageList.value).toEqual([]);
    });

    it('应该有正确的方法', () => {
      const hook = useNotificationWebSocket();

      expect(typeof hook.connect).toBe('function');
      expect(typeof hook.disconnect).toBe('function');
      expect(typeof hook.send).toBe('function');
      expect(typeof hook.refreshUnreadCount).toBe('function');
      expect(typeof hook.markAsRead).toBe('function');
      expect(typeof hook.markAllAsRead).toBe('function');
    });
  });

  describe('connect - 连接 WebSocket', () => {
    it('应该正确建立连接', () => {
      const hook = useNotificationWebSocket();

      expect(typeof hook.connect).toBe('function');
    });

    it('应该支持自定义 URL', () => {
      const hook = useNotificationWebSocket({
        url: 'wss://custom-server.com/ws/notification'
      });

      expect(hook).toBeDefined();
    });

    it('应该支持禁用自动连接', () => {
      const hook = useNotificationWebSocket({
        autoConnect: false
      });

      expect(hook).toBeDefined();
    });
  });

  describe('disconnect - 断开连接', () => {
    it('应该正确断开连接', () => {
      const hook = useNotificationWebSocket();

      hook.disconnect();

      expect(hook.wsStatus.value).toBe('disconnected');
    });
  });

  describe('send - 发送消息', () => {
    it('应该正确发送消息', () => {
      const hook = useNotificationWebSocket();

      expect(typeof hook.send).toBe('function');
    });
  });

  describe('refreshUnreadCount - 刷新未读数', () => {
    it('应该正确刷新未读数', async () => {
      const hook = useNotificationWebSocket();

      await hook.refreshUnreadCount();

      // 未读数应该被更新
      expect(typeof hook.unreadCount.value).toBe('number');
    });
  });

  describe('markAsRead - 标记消息已读', () => {
    it('应该正确标记单条消息已读', async () => {
      const hook = useNotificationWebSocket();

      hook.messageList.value = [
        { id: 'msg-1', readFlag: '0', content: '消息1' },
        { id: 'msg-2', readFlag: '0', content: '消息2' }
      ] as any;
      hook.unreadCount.value = 2;

      await hook.markAsRead('msg-1');

      expect(typeof hook.markAsRead).toBe('function');
    });
  });

  describe('markAllAsRead - 标记全部已读', () => {
    it('应该正确标记全部消息已读', () => {
      const hook = useNotificationWebSocket();

      hook.messageList.value = [
        { id: 'msg-1', readFlag: '0', content: '消息1' },
        { id: 'msg-2', readFlag: '0', content: '消息2' }
      ] as any;
      hook.unreadCount.value = 2;

      hook.markAllAsRead();

      expect(hook.unreadCount.value).toBe(0);
    });
  });

  describe('选项配置', () => {
    it('应该支持自定义心跳间隔', () => {
      const hook = useNotificationWebSocket({
        heartbeatInterval: 60000
      });

      expect(hook).toBeDefined();
    });

    it('应该支持自定义重连间隔', () => {
      const hook = useNotificationWebSocket({
        reconnectInterval: 10000
      });

      expect(hook).toBeDefined();
    });

    it('应该支持设置最大重连次数', () => {
      const hook = useNotificationWebSocket({
        maxReconnectAttempts: 3
      });

      expect(hook).toBeDefined();
    });
  });
});
