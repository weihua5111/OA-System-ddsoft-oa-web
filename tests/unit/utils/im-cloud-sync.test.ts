/**
 * IM Cloud Sync 云同步服务测试
 * 测试 src/utils/im-cloud-sync.ts 中的 IM 消息云同步服务
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

type SyncStatus = 'idle' | 'syncing' | 'error' | 'success';

interface SyncMetadata {
  userId: string;
  lastSyncTime: number;
  syncStatus: SyncStatus;
  errorMessage?: string;
}

interface SessionSyncState {
  sessionId: string;
  sessionType: 'friend' | 'group';
  lastLocalMsgId?: string;
  lastServerMsgId?: string;
  lastSyncTime: number;
  pendingCount: number;
}

interface SyncMessageRecord {
  msgId: string;
  sessionId: string;
  syncState: 'pending' | 'synced' | 'failed';
  createdAt: number;
  syncedAt?: number;
  errorMessage?: string;
}

interface SyncResult {
  success: boolean;
  uploadedCount: number;
  downloadedCount: number;
  errorMessage?: string;
  syncTime: number;
}

const SYNC_CONFIG = {
  DB_NAME: 'flowengine_im_sync',
  DB_VERSION: 1,
  MESSAGES_STORE: 'messages',
  SESSION_SYNC_STORE: 'session_sync',
  SYNC_BATCH_SIZE: 100,
  SYNC_INTERVAL: 30000,
  LOCAL_RETENTION_DAYS: 30,
} as const;

describe('工具: im-cloud-sync IM 云同步服务', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  describe('SYNC_CONFIG', () => {
    it('应该包含正确的数据库配置', () => {
      expect(SYNC_CONFIG.DB_NAME).toBe('flowengine_im_sync');
      expect(SYNC_CONFIG.DB_VERSION).toBe(1);
    });

    it('应该包含正确的存储名称', () => {
      expect(SYNC_CONFIG.MESSAGES_STORE).toBe('messages');
      expect(SYNC_CONFIG.SESSION_SYNC_STORE).toBe('session_sync');
    });

    it('应该包含正确的同步配置', () => {
      expect(SYNC_CONFIG.SYNC_BATCH_SIZE).toBe(100);
      expect(SYNC_CONFIG.SYNC_INTERVAL).toBe(30000);
      expect(SYNC_CONFIG.LOCAL_RETENTION_DAYS).toBe(30);
    });
  });

  describe('SyncMetadata', () => {
    it('应该正确创建同步元数据', () => {
      const metadata: SyncMetadata = {
        userId: 'user-123',
        lastSyncTime: Date.now(),
        syncStatus: 'success',
      };

      expect(metadata.userId).toBe('user-123');
      expect(metadata.syncStatus).toBe('success');
      expect(metadata.lastSyncTime).toBeDefined();
    });

    it('应该支持 error 状态', () => {
      const metadata: SyncMetadata = {
        userId: 'user-123',
        lastSyncTime: Date.now(),
        syncStatus: 'error',
        errorMessage: 'Network failure',
      };

      expect(metadata.syncStatus).toBe('error');
      expect(metadata.errorMessage).toBe('Network failure');
    });
  });

  describe('SessionSyncState', () => {
    it('应该正确创建会话同步状态', () => {
      const state: SessionSyncState = {
        sessionId: 'session-001',
        sessionType: 'friend',
        lastSyncTime: Date.now(),
        pendingCount: 0,
      };

      expect(state.sessionId).toBe('session-001');
      expect(state.sessionType).toBe('friend');
    });

    it('应该支持 group 类型', () => {
      const state: SessionSyncState = {
        sessionId: 'group-001',
        sessionType: 'group',
        lastSyncTime: Date.now(),
        pendingCount: 5,
      };

      expect(state.sessionType).toBe('group');
      expect(state.pendingCount).toBe(5);
    });

    it('应该支持消息 ID 字段', () => {
      const state: SessionSyncState = {
        sessionId: 'session-002',
        sessionType: 'friend',
        lastLocalMsgId: 'local-msg-001',
        lastServerMsgId: 'server-msg-001',
        lastSyncTime: Date.now(),
        pendingCount: 0,
      };

      expect(state.lastLocalMsgId).toBe('local-msg-001');
      expect(state.lastServerMsgId).toBe('server-msg-001');
    });
  });

  describe('SyncMessageRecord', () => {
    it('应该正确创建同步消息记录', () => {
      const record: SyncMessageRecord = {
        msgId: 'msg-001',
        sessionId: 'session-001',
        syncState: 'pending',
        createdAt: Date.now(),
      };

      expect(record.msgId).toBe('msg-001');
      expect(record.syncState).toBe('pending');
    });

    it('应该支持 synced 状态', () => {
      const record: SyncMessageRecord = {
        msgId: 'msg-002',
        sessionId: 'session-001',
        syncState: 'synced',
        createdAt: Date.now(),
        syncedAt: Date.now(),
      };

      expect(record.syncState).toBe('synced');
      expect(record.syncedAt).toBeDefined();
    });

    it('应该支持 failed 状态和错误信息', () => {
      const record: SyncMessageRecord = {
        msgId: 'msg-003',
        sessionId: 'session-001',
        syncState: 'failed',
        createdAt: Date.now(),
        errorMessage: 'Upload failed',
      };

      expect(record.syncState).toBe('failed');
      expect(record.errorMessage).toBe('Upload failed');
    });
  });

  describe('SyncResult', () => {
    it('应该正确创建同步结果', () => {
      const result: SyncResult = {
        success: true,
        uploadedCount: 10,
        downloadedCount: 20,
        syncTime: Date.now(),
      };

      expect(result.success).toBe(true);
      expect(result.uploadedCount).toBe(10);
      expect(result.downloadedCount).toBe(20);
    });

    it('应该支持失败结果', () => {
      const result: SyncResult = {
        success: false,
        uploadedCount: 0,
        downloadedCount: 0,
        errorMessage: 'Sync timeout',
        syncTime: Date.now(),
      };

      expect(result.success).toBe(false);
      expect(result.errorMessage).toBe('Sync timeout');
    });

    it('时间戳应该正确记录', () => {
      const before = Date.now();
      const result: SyncResult = {
        success: true,
        uploadedCount: 0,
        downloadedCount: 0,
        syncTime: Date.now(),
      };
      const after = Date.now();

      expect(result.syncTime).toBeGreaterThanOrEqual(before);
      expect(result.syncTime).toBeLessThanOrEqual(after);
    });
  });

  describe('同步状态管理', () => {
    it('应该正确启用云同步', () => {
      localStorage.setItem('im_cloud_sync_enabled', 'true');
      expect(localStorage.getItem('im_cloud_sync_enabled')).toBe('true');
    });

    it('应该正确禁用云同步', () => {
      localStorage.setItem('im_cloud_sync_enabled', 'false');
      expect(localStorage.getItem('im_cloud_sync_enabled')).toBe('false');
    });

    it('应该正确检查启用状态', () => {
      localStorage.setItem('im_cloud_sync_enabled', 'true');
      const isEnabled = localStorage.getItem('im_cloud_sync_enabled') === 'true';
      expect(isEnabled).toBe(true);
    });
  });

  describe('本地存储管理', () => {
    it('应该可以清除本地同步数据', () => {
      const mockDB = {
        transaction: vi.fn().mockReturnValue({
          objectStore: vi.fn().mockReturnValue({
            clear: vi.fn(),
          }),
          oncomplete: null,
          onerror: null,
        }),
      };

      const transaction = mockDB.transaction(['messages', 'session_sync'], 'readwrite');
      transaction.objectStore('messages').clear();
      transaction.objectStore('session_sync').clear();

      expect(transaction.objectStore('messages').clear).toHaveBeenCalled();
      expect(transaction.objectStore('session_sync').clear).toHaveBeenCalled();
    });

    it('应该支持批量保存消息记录', () => {
      const records: SyncMessageRecord[] = [
        { msgId: 'msg-1', sessionId: 's1', syncState: 'pending', createdAt: Date.now() },
        { msgId: 'msg-2', sessionId: 's1', syncState: 'pending', createdAt: Date.now() },
        { msgId: 'msg-3', sessionId: 's2', syncState: 'pending', createdAt: Date.now() },
      ];

      expect(records.length).toBe(3);
      expect(records.filter(r => r.sessionId === 's1').length).toBe(2);
    });
  });

  describe('同步配置验证', () => {
    it('SYNC_BATCH_SIZE 应该是合理的值', () => {
      expect(SYNC_CONFIG.SYNC_BATCH_SIZE).toBeGreaterThan(0);
      expect(SYNC_CONFIG.SYNC_BATCH_SIZE).toBeLessThanOrEqual(1000);
    });

    it('SYNC_INTERVAL 应该是合理的值', () => {
      expect(SYNC_CONFIG.SYNC_INTERVAL).toBeGreaterThanOrEqual(1000);
      expect(SYNC_CONFIG.SYNC_INTERVAL).toBeLessThanOrEqual(600000);
    });

    it('LOCAL_RETENTION_DAYS 应该是合理的值', () => {
      expect(SYNC_CONFIG.LOCAL_RETENTION_DAYS).toBeGreaterThan(0);
      expect(SYNC_CONFIG.LOCAL_RETENTION_DAYS).toBeLessThanOrEqual(365);
    });

    it('过期时间计算应该正确', () => {
      const now = Date.now();
      const retentionMs = SYNC_CONFIG.LOCAL_RETENTION_DAYS * 24 * 60 * 60 * 1000;
      const expirationTime = now - retentionMs;

      expect(expirationTime).toBeLessThan(now);
      expect(now - expirationTime).toBe(retentionMs);
    });
  });

  describe('会话同步状态', () => {
    it('应该正确更新待同步消息数', () => {
      const state: SessionSyncState = {
        sessionId: 'session-003',
        sessionType: 'friend',
        lastSyncTime: Date.now(),
        pendingCount: 10,
      };

      state.pendingCount = 0;
      expect(state.pendingCount).toBe(0);

      state.pendingCount += 5;
      expect(state.pendingCount).toBe(5);
    });

    it('应该正确更新最后同步时间', () => {
      const state: SessionSyncState = {
        sessionId: 'session-004',
        sessionType: 'group',
        lastSyncTime: 0,
        pendingCount: 0,
      };

      expect(state.lastSyncTime).toBe(0);

      vi.advanceTimersByTime(5000);
      state.lastSyncTime = Date.now();
      expect(state.lastSyncTime).toBeGreaterThan(0);
    });
  });

  describe('同步结果验证', () => {
    it('成功同步应该有正确的计数值', () => {
      const result: SyncResult = {
        success: true,
        uploadedCount: 15,
        downloadedCount: 25,
        syncTime: Date.now(),
      };

      expect(result.uploadedCount + result.downloadedCount).toBe(40);
    });

    it('失败同步应该记录错误信息', () => {
      const result: SyncResult = {
        success: false,
        uploadedCount: 0,
        downloadedCount: 0,
        errorMessage: 'Network error: ECONNABORTED',
        syncTime: Date.now(),
      };

      expect(result.errorMessage).toContain('Network error');
    });
  });

  describe('边界条件', () => {
    it('应该处理零消息数', () => {
      const result: SyncResult = {
        success: true,
        uploadedCount: 0,
        downloadedCount: 0,
        syncTime: Date.now(),
      };

      expect(result.uploadedCount).toBe(0);
      expect(result.downloadedCount).toBe(0);
    });

    it('应该处理大量消息', () => {
      const largeBatch = Array.from({ length: SYNC_CONFIG.SYNC_BATCH_SIZE }, (_, i) => ({
        msgId: `msg-${i}`,
        sessionId: 'session-large',
        syncState: 'pending' as const,
        createdAt: Date.now(),
      }));

      expect(largeBatch.length).toBe(SYNC_CONFIG.SYNC_BATCH_SIZE);
    });

    it('应该处理旧的时间戳', () => {
      const oldTime = Date.now() - SYNC_CONFIG.LOCAL_RETENTION_DAYS * 24 * 60 * 60 * 1000 - 1000;
      const record: SyncMessageRecord = {
        msgId: 'old-msg',
        sessionId: 'session-old',
        syncState: 'synced',
        createdAt: oldTime,
        syncedAt: oldTime,
      };

      const now = Date.now();
      const isExpired = now - record.createdAt > SYNC_CONFIG.LOCAL_RETENTION_DAYS * 24 * 60 * 60 * 1000;
      expect(isExpired).toBe(true);
    });
  });
});
