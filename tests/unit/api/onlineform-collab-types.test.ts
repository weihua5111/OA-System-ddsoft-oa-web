/**
 * 在线表格实时协作类型测试
 * @description 测试 onlineform/collaboration-types.ts 中的类型定义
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

describe('CollaborationMessageType - 协作消息类型', () => {
  it('should include join type', () => {
    const type: CollaborationMessageType = 'join';
    expect(type).toBe('join');
  });

  it('should include leave type', () => {
    const type: CollaborationMessageType = 'leave';
    expect(type).toBe('leave');
  });

  it('should include ping type', () => {
    const type: CollaborationMessageType = 'ping';
    expect(type).toBe('ping');
  });

  it('should include cellUpdate type', () => {
    const type: CollaborationMessageType = 'cellUpdate';
    expect(type).toBe('cellUpdate');
  });

  it('should include cursorMove type', () => {
    const type: CollaborationMessageType = 'cursorMove';
    expect(type).toBe('cursorMove');
  });

  it('should include lock type', () => {
    const type: CollaborationMessageType = 'lock';
    expect(type).toBe('lock');
  });

  it('should include sync type', () => {
    const type: CollaborationMessageType = 'sync';
    expect(type).toBe('sync');
  });

  it('should include onlineUsers type', () => {
    const type: CollaborationMessageType = 'onlineUsers';
    expect(type).toBe('onlineUsers');
  });
});

describe('ChangeType - 变更类型', () => {
  it('should include cellUpdate', () => {
    const type: ChangeType = 'cellUpdate';
    expect(type).toBe('cellUpdate');
  });

  it('should include insertRow', () => {
    const type: ChangeType = 'insertRow';
    expect(type).toBe('insertRow');
  });

  it('should include deleteColumn', () => {
    const type: ChangeType = 'deleteColumn';
    expect(type).toBe('deleteColumn');
  });

  it('should include conflict', () => {
    const type: ChangeType = 'conflict';
    expect(type).toBe('conflict');
  });
});

describe('OnlineUser - 在线用户信息', () => {
  it('should create valid online user', () => {
    const user: OnlineUser = {
      userId: 'user-1',
      userName: '张三',
      userAvatar: '/avatar.png',
      color: '#FF0000',
      cursorRow: 5,
      cursorCol: 10,
      lastActiveTime: '2024-01-01 10:00:00',
      status: 'online',
      formId: 'form-1',
      clientIp: '192.168.1.1',
    };

    expect(user.userId).toBe('user-1');
    expect(user.userName).toBe('张三');
    expect(user.status).toBe('online');
  });

  it('should work without optional fields', () => {
    const user: OnlineUser = {
      userId: 'user-1',
      userName: '李四',
      color: '#00FF00',
    };

    expect(user.userId).toBe('user-1');
    expect(user.cursorRow).toBeUndefined();
  });
});

describe('CellUpdateData - 单元格更新数据', () => {
  it('should create valid cell update data', () => {
    const data: CellUpdateData = {
      row: 1,
      column: 2,
      oldValue: '旧值',
      newValue: '新值',
      color: '#FFFF00',
      sheetName: 'Sheet1',
      userId: 'user-1',
      userName: '张三',
    };

    expect(data.row).toBe(1);
    expect(data.newValue).toBe('新值');
  });

  it('should work with minimal data', () => {
    const data: CellUpdateData = {
      row: 0,
      column: 0,
    };

    expect(data.row).toBe(0);
    expect(data.oldValue).toBeUndefined();
  });
});

describe('CursorPosition - 光标位置', () => {
  it('should create valid cursor position', () => {
    const position: CursorPosition = {
      row: 5,
      column: 10,
      rowFocus: 5,
      columnFocus: 15,
      color: '#FF0000',
      sheetName: 'Sheet1',
      selectionRange: 'A1:C5',
    };

    expect(position.row).toBe(5);
    expect(position.selectionRange).toBe('A1:C5');
  });
});

describe('CollaborationMessage - 协作消息', () => {
  it('should create valid message', () => {
    const message: CollaborationMessage = {
      type: 'join',
      formId: 'form-1',
      userId: 'user-1',
      userName: '张三',
      timestamp: Date.now(),
      data: { test: 'data' },
    };

    expect(message.type).toBe('join');
    expect(message.formId).toBe('form-1');
  });

  it('should include cell update data', () => {
    const message: CollaborationMessage = {
      type: 'cellUpdate',
      cellUpdate: {
        row: 1,
        column: 1,
        newValue: 'test',
      },
    };

    expect(message.cellUpdate?.row).toBe(1);
  });

  it('should include cursor data', () => {
    const message: CollaborationMessage = {
      type: 'cursorMove',
      cursor: {
        row: 5,
        column: 10,
      },
    };

    expect(message.cursor?.row).toBe(5);
  });

  it('should include online users', () => {
    const message: CollaborationMessage = {
      type: 'onlineUsers',
      onlineUsers: [
        { userId: '1', userName: '张三', color: '#FF0000' },
        { userId: '2', userName: '李四', color: '#00FF00' },
      ],
    };

    expect(message.onlineUsers).toHaveLength(2);
  });

  it('should handle error message', () => {
    const message: CollaborationMessage = {
      type: 'error',
      error: 'Permission denied',
      success: false,
    };

    expect(message.error).toBe('Permission denied');
    expect(message.success).toBe(false);
  });
});

describe('LockInfo - 单元格锁信息', () => {
  it('should create valid lock info', () => {
    const lock: LockInfo = {
      row: 5,
      column: 10,
      userId: 'user-1',
      userName: '张三',
      color: '#FF0000',
    };

    expect(lock.row).toBe(5);
    expect(lock.userName).toBe('张三');
  });
});

describe('ChangeHistory - 变更历史记录', () => {
  it('should create valid change history', () => {
    const history: ChangeHistory = {
      id: 'h-1',
      formId: 'form-1',
      userId: 'user-1',
      userName: '张三',
      changeType: 'cellUpdate',
      changeData: '{"row":1,"column":1,"newValue":"test"}',
      rowIndex: 1,
      columnIndex: 1,
      oldValue: '旧值',
      newValue: '新值',
      changeTime: '2024-01-01 10:00:00',
      isConflict: false,
    };

    expect(history.changeType).toBe('cellUpdate');
    expect(history.isConflict).toBe(false);
  });

  it('should handle conflict', () => {
    const history: ChangeHistory = {
      id: 'h-2',
      formId: 'form-1',
      userId: 'user-1',
      userName: '李四',
      changeType: 'conflict',
      changeData: '{}',
      changeTime: '2024-01-01 10:00:00',
      isConflict: true,
      conflictDesc: '数据已被其他人修改',
    };

    expect(history.isConflict).toBe(true);
    expect(history.conflictDesc).toBe('数据已被其他人修改');
  });
});

describe('CollaborationOptions - 协作配置选项', () => {
  it('should create valid options', () => {
    const options: CollaborationOptions = {
      formId: 'form-1',
      wsBaseUrl: 'ws://localhost:8080/ws',
      heartbeatInterval: 30000,
      reconnectInterval: 5000,
      maxReconnectAttempts: 5,
      autoConnect: true,
    };

    expect(options.formId).toBe('form-1');
    expect(options.maxReconnectAttempts).toBe(5);
    expect(options.autoConnect).toBe(true);
  });

  it('should work with minimal options', () => {
    const options: CollaborationOptions = {
      formId: 'form-1',
    };

    expect(options.formId).toBe('form-1');
    expect(options.heartbeatInterval).toBeUndefined();
  });
});

describe('CollaborationStats - 协作统计信息', () => {
  it('should create valid stats', () => {
    const stats: CollaborationStats = {
      onlineCount: 10,
      activeUserCount: 5,
      recentChangeCount: 50,
    };

    expect(stats.onlineCount).toBe(10);
    expect(stats.activeUserCount).toBe(5);
  });
});

describe('RemoteCursor - 远程用户光标信息', () => {
  it('should create valid remote cursor', () => {
    const cursor: RemoteCursor = {
      userId: 'user-1',
      userName: '张三',
      row: 5,
      column: 10,
      rowFocus: 5,
      columnFocus: 15,
      color: '#FF0000',
      sheetName: 'Sheet1',
    };

    expect(cursor.userId).toBe('user-1');
    expect(cursor.row).toBe(5);
  });
});
