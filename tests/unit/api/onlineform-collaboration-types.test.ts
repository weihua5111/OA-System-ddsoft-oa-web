/**
 * 在线表格协作类型测试
 * @description 测试 collaboration-types.ts 中的类型定义
 */
import { describe, it, expect } from 'vitest';
import type {
  CollaborationMessageType,
  ChangeType,
  OnlineUser,
  CellUpdateData,
  CursorPosition,
  CollaborationMessage,
  LockInfo,
  ChangeHistory,
  CollaborationOptions,
  CollaborationStats,
  RemoteCursor,
} from '@/service/api/onlineform/collaboration-types';

describe('CollaborationMessageType 类型定义', () => {
  it('应该包含所有消息类型', () => {
    const types: CollaborationMessageType[] = [
      'join',
      'leave',
      'ping',
      'pong',
      'cellUpdate',
      'cursorMove',
      'selectionChange',
      'scroll',
      'insertRow',
      'insertColumn',
      'deleteRow',
      'deleteColumn',
      'lock',
      'unlock',
      'lockDenied',
      'sync',
      'onlineUsers',
      'userJoined',
      'userLeft',
      'error',
    ];
    expect(types).toContain('join');
    expect(types).toContain('cellUpdate');
    expect(types).toContain('lock');
  });
});

describe('ChangeType 类型定义', () => {
  it('应该包含所有变更类型', () => {
    const types: ChangeType[] = [
      'cellUpdate',
      'insertRow',
      'deleteRow',
      'insertColumn',
      'deleteColumn',
      'conflict',
    ];
    expect(types).toContain('cellUpdate');
    expect(types).toContain('insertRow');
  });
});

describe('OnlineUser 类型定义', () => {
  it('应该包含在线用户必要属性', () => {
    const user: OnlineUser = {
      userId: 'user-1',
      userName: '张三',
      color: '#FF5722',
    };
    expect(user.userId).toBe('user-1');
    expect(user.userName).toBe('张三');
    expect(user.color).toBe('#FF5722');
  });

  it('应该支持可选属性', () => {
    const user: OnlineUser = {
      userId: 'user-2',
      userName: '李四',
      userAvatar: 'https://avatar.com/1.jpg',
      color: '#2196F3',
      cursorRow: 5,
      cursorCol: 10,
      lastActiveTime: '2024-01-01 10:00:00',
      status: 'online',
      formId: 'form-1',
      clientIp: '192.168.1.100',
    };
    expect(user.userAvatar).toBeDefined();
    expect(user.status).toBe('online');
  });
});

describe('CellUpdateData 类型定义', () => {
  it('应该包含单元格更新信息', () => {
    const update: CellUpdateData = {
      row: 0,
      column: 1,
      oldValue: '旧值',
      newValue: '新值',
      color: '#4CAF50',
    };
    expect(update.row).toBe(0);
    expect(update.column).toBe(1);
    expect(update.oldValue).toBe('旧值');
    expect(update.newValue).toBe('新值');
  });

  it('应该支持工作表信息', () => {
    const update: CellUpdateData = {
      row: 0,
      column: 0,
      newValue: 'test',
      sheetName: 'Sheet1',
      userId: 'user-1',
      userName: '张三',
    };
    expect(update.sheetName).toBe('Sheet1');
  });
});

describe('CursorPosition 类型定义', () => {
  it('应该包含光标位置信息', () => {
    const cursor: CursorPosition = {
      row: 5,
      column: 3,
      rowFocus: 5,
      columnFocus: 5,
      color: '#9C27B0',
    };
    expect(cursor.row).toBe(5);
    expect(cursor.column).toBe(3);
  });

  it('应该支持选区范围标识', () => {
    const cursor: CursorPosition = {
      row: 0,
      column: 0,
      selectionRange: 'A1:C5',
      sheetName: '数据表',
    };
    expect(cursor.selectionRange).toBe('A1:C5');
  });
});

describe('CollaborationMessage 类型定义', () => {
  it('应该包含消息完整信息', () => {
    const message: CollaborationMessage = {
      type: 'cellUpdate',
      formId: 'form-1',
      userId: 'user-1',
      userName: '张三',
      userAvatar: 'avatar.png',
      timestamp: Date.now(),
    };
    expect(message.type).toBe('cellUpdate');
    expect(message.formId).toBe('form-1');
  });

  it('应该支持单元格更新数据', () => {
    const message: CollaborationMessage = {
      type: 'cellUpdate',
      cellUpdate: {
        row: 0,
        column: 0,
        oldValue: 'a',
        newValue: 'b',
      },
    };
    expect(message.cellUpdate?.newValue).toBe('b');
  });

  it('应该支持在线用户列表', () => {
    const message: CollaborationMessage = {
      type: 'onlineUsers',
      onlineUsers: [
        { userId: '1', userName: '用户1', color: '#F00' },
        { userId: '2', userName: '用户2', color: '#0F0' },
      ],
    };
    expect(message.onlineUsers).toHaveLength(2);
  });
});

describe('LockInfo 类型定义', () => {
  it('应该包含锁信息', () => {
    const lock: LockInfo = {
      row: 0,
      column: 1,
      userId: 'user-1',
      userName: '张三',
      color: '#FF9800',
    };
    expect(lock.row).toBe(0);
    expect(lock.column).toBe(1);
    expect(lock.userId).toBe('user-1');
  });
});

describe('ChangeHistory 类型定义', () => {
  it('应该包含变更历史记录', () => {
    const history: ChangeHistory = {
      id: 'history-1',
      formId: 'form-1',
      userId: 'user-1',
      userName: '张三',
      changeType: 'cellUpdate',
      changeData: '{"row":0,"column":1,"oldValue":"a","newValue":"b"}',
      rowIndex: 0,
      columnIndex: 1,
      oldValue: 'a',
      newValue: 'b',
      changeTime: '2024-01-01 10:00:00',
    };
    expect(history.changeType).toBe('cellUpdate');
    expect(history.changeData).toBeDefined();
  });

  it('应该支持冲突标记', () => {
    const history: ChangeHistory = {
      id: 'conflict-1',
      formId: 'form-1',
      userId: 'user-1',
      userName: '张三',
      changeType: 'conflict',
      changeData: '{}',
      changeTime: '2024-01-01 10:00:00',
      isConflict: true,
      conflictDesc: '与用户李四的变更冲突',
    };
    expect(history.isConflict).toBe(true);
  });
});

describe('CollaborationOptions 类型定义', () => {
  it('应该包含协作配置必要属性', () => {
    const options: CollaborationOptions = {
      formId: 'form-1',
    };
    expect(options.formId).toBe('form-1');
  });

  it('应该支持可选配置', () => {
    const options: CollaborationOptions = {
      formId: 'form-1',
      wsBaseUrl: 'wss://example.com/ws',
      heartbeatInterval: 5000,
      reconnectInterval: 3000,
      maxReconnectAttempts: 5,
      autoConnect: true,
    };
    expect(options.wsBaseUrl).toBeDefined();
    expect(options.heartbeatInterval).toBe(5000);
    expect(options.autoConnect).toBe(true);
  });
});

describe('CollaborationStats 类型定义', () => {
  it('应该包含统计信息', () => {
    const stats: CollaborationStats = {
      onlineCount: 5,
      activeUserCount: 3,
      recentChangeCount: 100,
    };
    expect(stats.onlineCount).toBe(5);
    expect(stats.activeUserCount).toBe(3);
  });
});

describe('RemoteCursor 类型定义', () => {
  it('应该包含远程光标信息', () => {
    const cursor: RemoteCursor = {
      row: 10,
      column: 5,
      userId: 'user-remote',
      userName: '远程用户',
    };
    expect(cursor.userId).toBe('user-remote');
    expect(cursor.row).toBe(10);
  });
});
