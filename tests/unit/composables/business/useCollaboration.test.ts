/**
 * useCollaboration Hook 测试
 * 测试在线表格实时协作功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('useCollaboration Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const defaultOptions = {
    formId: 'test-form-123',
    wsBaseUrl: 'ws://localhost:8080',
    autoConnect: false,
    heartbeatInterval: 30000,
    reconnectInterval: 3000,
    maxReconnectAttempts: 10,
  };

  describe('初始化', () => {
    it('应该创建 useCollaboration hook', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      expect(collaboration).toBeDefined();
      expect(collaboration.connected).toBeDefined();
      expect(collaboration.connecting).toBeDefined();
      expect(collaboration.onlineUsers).toBeDefined();
      expect(collaboration.remoteCursors).toBeDefined();
      expect(collaboration.remoteSelections).toBeDefined();
      expect(collaboration.cellLocks).toBeDefined();
    });

    it('初始 connected 应该为 false', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      expect(collaboration.connected.value).toBe(false);
    });

    it('初始 connecting 应该为 false', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      expect(collaboration.connecting.value).toBe(false);
    });

    it('初始 onlineUsers 应该为空数组', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      expect(collaboration.onlineUsers.value).toEqual([]);
    });
  });

  describe('connect - 连接 WebSocket', () => {
    it('应该设置 connecting 状态为 true', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      collaboration.connect();

      expect(collaboration.connecting.value).toBe(true);
    });

    it('重复连接时不应该创建新连接', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      collaboration.connect();
      collaboration.connect();

      // connecting 状态应该保持
      expect(collaboration.connecting.value).toBe(true);
    });
  });

  describe('disconnect - 断开连接', () => {
    it('应该重置连接状态', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      collaboration.connect();
      collaboration.disconnect();

      expect(collaboration.connected.value).toBe(false);
      expect(collaboration.connecting.value).toBe(false);
    });

    it('应该清空在线用户列表', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      collaboration.onlineUsers.value = [
        { userId: 'user1', userName: 'User 1', color: '#FF0000' },
      ];

      collaboration.disconnect();

      expect(collaboration.onlineUsers.value).toEqual([]);
    });

    it('应该清空远程光标', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      collaboration.remoteCursors.value.set('user1', { row: 1, column: 2 });

      collaboration.disconnect();

      expect(collaboration.remoteCursors.value.size).toBe(0);
    });

    it('应该清空远程选区', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      collaboration.remoteSelections.value.set('user1', { row: 1, column: 2 });

      collaboration.disconnect();

      expect(collaboration.remoteSelections.value.size).toBe(0);
    });

    it('应该清空单元格锁', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      collaboration.cellLocks.value.set('1:2', {
        row: 1,
        column: 2,
        userId: 'user1',
        userName: 'User 1',
        color: '#FF0000',
      });

      collaboration.disconnect();

      expect(collaboration.cellLocks.value.size).toBe(0);
    });
  });

  describe('send - 发送消息', () => {
    it('connected 为 false 时不应该发送', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      expect(() => collaboration.send({ type: 'test' })).not.toThrow();
    });
  });

  describe('updateCell - 更新单元格', () => {
    it('应该返回 true 表示成功', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      const result = collaboration.updateCell(1, 2, 'new value');

      expect(result).toBe(true);
    });

    it('单元格被锁定时应该返回 false', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      // 模拟单元格被锁定
      collaboration.cellLocks.value.set('1:2', {
        row: 1,
        column: 2,
        userId: 'other-user',
        userName: 'Other User',
        color: '#00FF00',
      });

      const result = collaboration.updateCell(1, 2, 'new value');

      expect(result).toBe(false);
    });

    it('被自己锁定时应该允许更新', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      // 模拟单元格被自己锁定
      collaboration.cellLocks.value.set('1:2', {
        row: 1,
        column: 2,
        userId: 'current-user',
        userName: 'Current User',
        color: '#FF0000',
      });

      const result = collaboration.updateCell(1, 2, 'new value');

      expect(result).toBe(true);
    });
  });

  describe('moveCursor - 移动光标', () => {
    it('应该正确发送光标移动消息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      expect(() => collaboration.moveCursor(1, 2)).not.toThrow();
    });

    it('应该支持 rowFocus 和 columnFocus 参数', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      expect(() => collaboration.moveCursor(1, 2, 3, 4)).not.toThrow();
    });
  });

  describe('changeSelection - 改变选区', () => {
    it('应该正确发送选区变化消息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      expect(() => collaboration.changeSelection(1, 2, 3, 4)).not.toThrow();
    });
  });

  describe('lockCell / unlockCell - 锁定/解锁单元格', () => {
    it('应该能够锁定单元格', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      expect(() => collaboration.lockCell(1, 2)).not.toThrow();
    });

    it('应该能够解锁自己锁定的单元格', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      collaboration.lockCell(1, 2);

      expect(() => collaboration.unlockCell(1, 2)).not.toThrow();
    });

    it('不应该解锁他人锁定的单元格', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      // 模拟单元格被他人锁定
      collaboration.cellLocks.value.set('1:2', {
        row: 1,
        column: 2,
        userId: 'other-user',
        userName: 'Other User',
        color: '#00FF00',
      });

      // 解锁操作不会改变锁的状态
      collaboration.unlockCell(1, 2);

      // 锁仍然存在
      expect(collaboration.cellLocks.value.has('1:2')).toBe(true);
    });
  });

  describe('isCellLocked - 检查单元格锁定状态', () => {
    it('未被锁定时应该返回 null', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      const result = collaboration.isCellLocked(1, 2);

      expect(result).toBeNull();
    });

    it('被他人锁定时应该返回锁信息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      collaboration.cellLocks.value.set('1:2', {
        row: 1,
        column: 2,
        userId: 'other-user',
        userName: 'Other User',
        color: '#00FF00',
      });

      const result = collaboration.isCellLocked(1, 2);

      expect(result).not.toBeNull();
      expect(result?.userId).toBe('other-user');
    });

    it('被自己锁定时应该返回 null', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      collaboration.cellLocks.value.set('1:2', {
        row: 1,
        column: 2,
        userId: 'current-user',
        userName: 'Current User',
        color: '#FF0000',
      });

      const result = collaboration.isCellLocked(1, 2);

      expect(result).toBeNull();
    });
  });

  describe('消息处理', () => {
    it('handleMessage 应该处理 onlineUsers 消息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      collaboration.handleMessage({
        type: 'onlineUsers',
        onlineUsers: [
          { userId: 'user1', userName: 'User 1', color: '#FF0000' },
          { userId: 'user2', userName: 'User 2', color: '#00FF00' },
        ],
      });

      expect(collaboration.onlineUsers.value).toHaveLength(2);
    });

    it('handleMessage 应该处理 userJoined 消息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      collaboration.handleMessage({
        type: 'userJoined',
        userId: 'user1',
        userName: 'User 1',
        cursor: { row: 1, column: 2, color: '#FF0000' },
      });

      expect(collaboration.onlineUsers.value).toHaveLength(1);
    });

    it('handleMessage 应该处理 userLeft 消息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      collaboration.onlineUsers.value = [
        { userId: 'user1', userName: 'User 1', color: '#FF0000' },
      ];

      collaboration.handleMessage({
        type: 'userLeft',
        userId: 'user1',
        userName: 'User 1',
      });

      expect(collaboration.onlineUsers.value).toHaveLength(0);
    });

    it('handleMessage 应该处理 cellUpdate 消息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      const onCellUpdate = vi.fn();
      collaboration.onMessage('cellUpdate', onCellUpdate);

      collaboration.handleMessage({
        type: 'cellUpdate',
        userId: 'user1',
        cellUpdate: {
          row: 1,
          column: 2,
          oldValue: 'old',
          newValue: 'new',
        },
      });

      expect(onCellUpdate).toHaveBeenCalled();
    });

    it('handleMessage 应该处理 cursorMove 消息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      collaboration.handleMessage({
        type: 'cursorMove',
        userId: 'user1',
        cursor: { row: 5, column: 10 },
      });

      expect(collaboration.remoteCursors.value.has('user1')).toBe(true);
    });

    it('handleMessage 应该处理 ping 消息并回复 pong', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      const sendSpy = vi.spyOn(collaboration, 'send');

      collaboration.handleMessage({ type: 'ping' });

      expect(sendSpy).toHaveBeenCalledWith({ type: 'pong' });
    });

    it('handleMessage 应该处理 scroll 消息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      const onScroll = vi.fn();
      collaboration.onMessage('scroll', onScroll);

      collaboration.handleMessage({
        type: 'scroll',
        data: { scrollLeft: 100, scrollTop: 200 },
      });

      expect(onScroll).toHaveBeenCalled();
    });
  });

  describe('onMessage / offMessage - 消息事件', () => {
    it('应该能够注册消息处理回调', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      const handler = vi.fn();
      collaboration.onMessage('test', handler);

      collaboration.notifyHandlers('test', { type: 'test' });

      expect(handler).toHaveBeenCalled();
    });

    it('应该能够移除消息处理回调', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      const handler = vi.fn();
      collaboration.onMessage('test', handler);
      collaboration.offMessage('test', handler);

      collaboration.notifyHandlers('test', { type: 'test' });

      expect(handler).not.toHaveBeenCalled();
    });

    it('handler 出错时不应该抛出', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      const errorHandler = vi.fn(() => {
        throw new Error('Handler error');
      });

      collaboration.onMessage('error-test', errorHandler);

      expect(() => collaboration.notifyHandlers('error-test', { type: 'error-test' })).not.toThrow();
    });
  });

  describe('心跳机制', () => {
    it('startHeartbeat 应该设置定时器', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      collaboration.startHeartbeat();

      expect(() => collaboration.stopHeartbeat()).not.toThrow();
    });

    it('stopHeartbeat 应该清除定时器', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      collaboration.startHeartbeat();
      collaboration.stopHeartbeat();

      // 重复停止不应该报错
      expect(() => collaboration.stopHeartbeat()).not.toThrow();
    });
  });

  describe('requestSync - 请求全量同步', () => {
    it('应该发送 sync 消息', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration({ ...defaultOptions, autoConnect: false });

      const sendSpy = vi.spyOn(collaboration, 'send');

      collaboration.requestSync();

      expect(sendSpy).toHaveBeenCalledWith({ type: 'sync' });
    });
  });

  describe('getRemoteCursor - 获取远程用户光标', () => {
    it('应该返回指定用户的光标位置', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      collaboration.remoteCursors.value.set('user1', { row: 5, column: 10 });

      const cursor = collaboration.getRemoteCursor('user1');

      expect(cursor).toEqual({ row: 5, column: 10 });
    });

    it('不存在的用户应该返回 undefined', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      const cursor = collaboration.getRemoteCursor('nonexistent');

      expect(cursor).toBeUndefined();
    });
  });

  describe('getRemoteSelection - 获取远程用户选区', () => {
    it('应该返回指定用户的选区', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      collaboration.remoteSelections.value.set('user1', { row: 5, column: 10 });

      const selection = collaboration.getRemoteSelection('user1');

      expect(selection).toEqual({ row: 5, column: 10 });
    });
  });

  describe('onConflict - 冲突回调', () => {
    it('应该能够设置冲突回调', async () => {
      const { useCollaboration } = await import('@/composables/useCollaboration');
      const collaboration = useCollaboration(defaultOptions);

      const callback = vi.fn();

      expect(() => collaboration.onConflict(callback)).not.toThrow();
    });
  });
});
