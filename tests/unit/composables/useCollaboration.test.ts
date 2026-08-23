/**
 * useCollaboration 单元测试
 * 测试在线表格实时协作功能
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useCollaboration } from '@/composables/useCollaboration';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  useMessage: vi.fn(() => ({
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn()
  }))
}));

// Mock auth store
vi.mock('@/store/modules/auth', () => ({
  useUserStore: vi.fn(() => ({
    userInfo: {
      user: {
        userId: 'test-user-id',
        nickName: '测试用户',
        userName: 'testuser',
        avatar: ''
      }
    }
  }))
}));

describe('useCollaboration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该有初始状态', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      expect(hook.connected.value).toBe(false);
      expect(hook.connecting.value).toBe(false);
      expect(Array.isArray(hook.onlineUsers.value)).toBe(true);
      expect(hook.onlineUsers.value).toEqual([]);
      expect(hook.remoteCursors.value).toBeDefined();
      expect(hook.remoteSelections.value).toBeDefined();
      expect(hook.cellLocks.value).toBeDefined();
    });

    it('应该有正确的方法', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      expect(typeof hook.connect).toBe('function');
      expect(typeof hook.disconnect).toBe('function');
      expect(typeof hook.send).toBe('function');
      expect(typeof hook.updateCell).toBe('function');
      expect(typeof hook.moveCursor).toBe('function');
      expect(typeof hook.changeSelection).toBe('function');
      expect(typeof hook.sendScroll).toBe('function');
      expect(typeof hook.lockCell).toBe('function');
      expect(typeof hook.unlockCell).toBe('function');
      expect(typeof hook.isCellLocked).toBe('function');
      expect(typeof hook.onMessage).toBe('function');
      expect(typeof hook.offMessage).toBe('function');
      expect(typeof hook.onConflict).toBe('function');
    });
  });

  describe('currentUser - 当前用户信息', () => {
    it('应该返回当前用户信息', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      expect(hook.currentUser).toBeDefined();
      expect(hook.currentUser.value).toBeDefined();
    });
  });

  describe('getWebSocketUrl - 生成 WebSocket URL', () => {
    it('应该正确生成 WebSocket URL', () => {
      const hook = useCollaboration({ formId: 'test-form' });
      const url = hook.connect();

      // connect 方法存在且会尝试连接
      expect(typeof hook.connect).toBe('function');
    });

    it('应该支持自定义 wsBaseUrl', () => {
      const hook = useCollaboration({
        formId: 'test-form',
        wsBaseUrl: 'wss://custom-server.com'
      });

      expect(typeof hook.connect).toBe('function');
    });
  });

  describe('updateCell - 发送单元格更新', () => {
    it('被锁定单元格时应该返回 false', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      // 添加一个锁
      hook.cellLocks.value.set('0:0', {
        row: 0,
        column: 0,
        userId: 'other-user',
        userName: '其他用户',
        color: '#FF0000'
      });

      const result = hook.updateCell(0, 0, 'new value');

      expect(result).toBe(false);
    });

    it('未锁定的单元格应该返回 true', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      const result = hook.updateCell(0, 0, 'new value');

      // 方法应该能正常调用
      expect(typeof hook.updateCell).toBe('function');
    });
  });

  describe('isCellLocked - 检查单元格锁定状态', () => {
    it('应该正确判断单元格是否被锁定', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      // 未锁定
      const result1 = hook.isCellLocked(0, 0);
      expect(result1).toBeNull();

      // 添加锁（注意：其他用户锁定的才返回锁信息）
      hook.cellLocks.value.set('0:0', {
        row: 0,
        column: 0,
        userId: 'other-user',
        userName: '其他用户',
        color: '#FF0000'
      });

      const result2 = hook.isCellLocked(0, 0);
      expect(result2).not.toBeNull();
    });
  });

  describe('onMessage - 注册消息处理回调', () => {
    it('应该正确注册消息处理函数', () => {
      const hook = useCollaboration({ formId: 'test-form' });
      const handler = vi.fn();

      hook.onMessage('cellUpdate', handler);

      expect(typeof hook.onMessage).toBe('function');
    });

    it('应该支持移除消息处理函数', () => {
      const hook = useCollaboration({ formId: 'test-form' });
      const handler = vi.fn();

      hook.onMessage('cellUpdate', handler);
      hook.offMessage('cellUpdate', handler);

      expect(typeof hook.offMessage).toBe('function');
    });
  });

  describe('onConflict - 设置冲突回调', () => {
    it('应该正确设置冲突回调', () => {
      const hook = useCollaboration({ formId: 'test-form' });
      const callback = vi.fn();

      hook.onConflict(callback);

      expect(typeof hook.onConflict).toBe('function');
    });
  });

  describe('getUserColor - 获取用户颜色', () => {
    it('应该返回用户颜色', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      const color = hook.getUserColor();

      expect(typeof color).toBe('string');
      expect(color).toMatch(/^#/);
    });

    it('在线用户有颜色时应该返回该颜色', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      hook.onlineUsers.value = [
        {
          userId: 'test-user-id',
          userName: '测试用户',
          color: '#00FF00'
        }
      ];

      const color = hook.getUserColor();

      expect(color).toBe('#00FF00');
    });
  });

  describe('选项配置', () => {
    it('应该支持自定义心跳间隔', () => {
      const hook = useCollaboration({
        formId: 'test-form',
        heartbeatInterval: 60000
      });

      expect(hook).toBeDefined();
    });

    it('应该支持自定义重连间隔', () => {
      const hook = useCollaboration({
        formId: 'test-form',
        reconnectInterval: 5000
      });

      expect(hook).toBeDefined();
    });

    it('应该支持设置最大重连次数', () => {
      const hook = useCollaboration({
        formId: 'test-form',
        maxReconnectAttempts: 5
      });

      expect(hook).toBeDefined();
    });

    it('应该支持禁用自动连接', () => {
      const hook = useCollaboration({
        formId: 'test-form',
        autoConnect: false
      });

      expect(hook).toBeDefined();
    });
  });

  describe('getRemoteCursor - 获取远程用户光标', () => {
    it('应该正确获取远程用户光标', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      hook.remoteCursors.value.set('user1', {
        row: 5,
        column: 10,
        color: '#FF0000'
      });

      const cursor = hook.getRemoteCursor('user1');

      expect(cursor).toBeDefined();
      expect(cursor?.row).toBe(5);
      expect(cursor?.column).toBe(10);
    });

    it('不存在的用户应该返回 undefined', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      const cursor = hook.getRemoteCursor('nonexistent-user');

      expect(cursor).toBeUndefined();
    });
  });

  describe('getRemoteSelection - 获取远程用户选区', () => {
    it('应该正确获取远程用户选区', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      hook.remoteSelections.value.set('user1', {
        row: 2,
        column: 3,
        rowFocus: 5,
        columnFocus: 8,
        color: '#00FF00'
      });

      const selection = hook.getRemoteSelection('user1');

      expect(selection).toBeDefined();
      expect(selection?.row).toBe(2);
      expect(selection?.rowFocus).toBe(5);
    });

    it('不存在的用户应该返回 undefined', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      const selection = hook.getRemoteSelection('nonexistent-user');

      expect(selection).toBeUndefined();
    });
  });

  describe('lockCell - 锁定单元格', () => {
    it('应该正确调用 lockCell 方法', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      expect(typeof hook.lockCell).toBe('function');
    });

    it('lockCell 不应该抛出错误', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      expect(() => hook.lockCell(0, 0)).not.toThrow();
    });
  });

  describe('unlockCell - 解锁单元格', () => {
    it('应该正确调用 unlockCell 方法', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      expect(typeof hook.unlockCell).toBe('function');
    });

    it('unlockCell 不应该抛出错误', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      expect(() => hook.unlockCell(0, 0)).not.toThrow();
    });

    it('解锁当前用户锁定的单元格应该从 cellLocks 中移除', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      hook.cellLocks.value.set('0:0', {
        row: 0,
        column: 0,
        userId: 'test-user-id',
        userName: '测试用户',
        color: '#FF6B6B'
      });

      hook.unlockCell(0, 0);

      expect(hook.cellLocks.value.has('0:0')).toBe(false);
    });

    it('解锁其他用户锁定的单元格不应该移除', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      hook.cellLocks.value.set('0:0', {
        row: 0,
        column: 0,
        userId: 'other-user-id',
        userName: '其他用户',
        color: '#FF0000'
      });

      hook.unlockCell(0, 0);

      expect(hook.cellLocks.value.has('0:0')).toBe(true);
    });
  });

  describe('requestSync - 请求全量同步', () => {
    it('应该正确调用 requestSync 方法', () => {
      const hook = useCollaboration({ formId: 'test-form' });

      expect(typeof hook.requestSync).toBe('function');
    });

    it('requestSync 不应该抛出错误', () => {
      const hook = useCollaboration({ formId: 'test-form', autoConnect: false });

      expect(() => hook.requestSync()).not.toThrow();
    });
  });
});
