/**
 * FlowEngine IM 消息云同步服务
 * 基于 IndexedDB 本地存储 + 增量同步
 * @author chenweihua
 * @version 1.0.0
 */

import type { Message } from '@/views/_business/im/im/types/im';

/** 同步状态*/
export type SyncStatus = 'idle' | 'syncing' | 'error' | 'success';

/** 同步配置 */
const SYNC_CONFIG = {
  /** 数据库名称*/
  DB_NAME: 'flowengine_im_sync',
  /** 数据库版本*/
  DB_VERSION: 1,
  /** 消息存储名称 */
  MESSAGES_STORE: 'messages',
  /** 会话同步状态存储名称*/
  SESSION_SYNC_STORE: 'session_sync',
  /** 每次同步消息数量 */
  SYNC_BATCH_SIZE: 100,
  /** 同步间隔 (毫秒) */
  SYNC_INTERVAL: 30000,
  /** 本地留存消息天数 */
  LOCAL_RETENTION_DAYS: 30,
} as const;

/** 同步元数据*/
export interface SyncMetadata {
  /** 用户ID */
  userId: string;
  /** 最后同步时间*/
  lastSyncTime: number;
  /** 同步状态*/
  syncStatus: SyncStatus;
  /** 同步错误信息 */
  errorMessage?: string;
}

/** 会话同步状态*/
export interface SessionSyncState {
  /** 会话ID */
  sessionId: string;
  /** 会话类型 */
  sessionType: 'friend' | 'group';
  /** 最后同步的本地消息ID */
  lastLocalMsgId?: string;
  /** 最后同步的服务器消息ID */
  lastServerMsgId?: string;
  /** 最后同步时间*/
  lastSyncTime: number;
  /** 待同步消息数 */
  pendingCount: number;
}

/** 同步消息记录 */
export interface SyncMessageRecord {
  /** 消息ID */
  msgId: string;
  /** 会话ID */
  sessionId: string;
  /** 同步状态: pending | synced | failed */
  syncState: 'pending' | 'synced' | 'failed';
  /** 创建时间 */
  createdAt: number;
  /** 同步时间 */
  syncedAt?: number;
  /** 错误信息 */
  errorMessage?: string;
}

/** 同步结果 */
export interface SyncResult {
  /** 是否成功 */
  success: boolean;
  /** 上传消息数*/
  uploadedCount: number;
  /** 下载消息数*/
  downloadedCount: number;
  /** 错误信息 */
  errorMessage?: string;
  /** 同步时间 */
  syncTime: number;
}

/**
 * IM 消息云同步服务 */
class ImCloudSyncService {
  /** IndexedDB 数据库*/
  private db: IDBDatabase | null = null;

  /** 同步定时器*/
  private syncTimer: ReturnType<typeof setInterval> | null = null;

  /** 是否正在同步 */
  private isSyncing: boolean = false;

  /** 同步回调 */
  private onSyncCallback: ((result: SyncResult) => void) | null = null;

  /** 上传消息回调 */
  private onUploadCallback: ((messages: Message[]) => Promise<void>) | null = null;

  /** 下载消息回调 */
  private onDownloadCallback: ((sessionId: string, lastMsgId?: string, limit?: number) => Promise<Message[]>) | null = null;

  /**
   * 初始化同步服务
   */
  async initialize(): Promise<boolean> {
    try {
      // 打开 IndexedDB
      this.db = await this.openDatabase();
      // 创建存储
      await this.createStores();
      // 清理过期消息
      await this.cleanExpiredMessages();
      console.log('[CloudSync] Initialized successfully');
      return true;
    } catch (error) {
      console.error('[CloudSync] Initialize failed:', error);
      return false;
    }
  }

  /**
   * 打开 IndexedDB
   */
  private openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(SYNC_CONFIG.DB_NAME, SYNC_CONFIG.DB_VERSION);

      request.onerror = () => reject(request.error);

      request.onsuccess = () => resolve(request.result);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // 创建消息存储
        if (!db.objectStoreNames.contains(SYNC_CONFIG.MESSAGES_STORE)) {
          const messageStore = db.createObjectStore(SYNC_CONFIG.MESSAGES_STORE, { keyPath: 'msgId' });
          messageStore.createIndex('sessionId', 'sessionId', { unique: false });
          messageStore.createIndex('syncState', 'syncState', { unique: false });
          messageStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // 创建会话同步状态存储
        if (!db.objectStoreNames.contains(SYNC_CONFIG.SESSION_SYNC_STORE)) {
          const syncStore = db.createObjectStore(SYNC_CONFIG.SESSION_SYNC_STORE, { keyPath: 'sessionId' });
          syncStore.createIndex('lastSyncTime', 'lastSyncTime', { unique: false });
        }
      };
    });
  }

  /**
   * 创建存储（兼容已打开的数据库）
   */
  private async createStores(): Promise<void> {
    if (!this.db) return;

    const transaction = this.db.transaction(
      [SYNC_CONFIG.MESSAGES_STORE, SYNC_CONFIG.SESSION_SYNC_STORE],
      'readwrite'
    );

    // 确保消息存储存在
    if (!this.db.objectStoreNames.contains(SYNC_CONFIG.MESSAGES_STORE)) {
      const messageStore = this.db.createObjectStore(SYNC_CONFIG.MESSAGES_STORE, { keyPath: 'msgId' });
      messageStore.createIndex('sessionId', 'sessionId', { unique: false });
      messageStore.createIndex('syncState', 'syncState', { unique: false });
      messageStore.createIndex('createdAt', 'createdAt', { unique: false });
    }

    // 确保会话同步状态存储存在
    if (!this.db.objectStoreNames.contains(SYNC_CONFIG.SESSION_SYNC_STORE)) {
      const syncStore = this.db.createObjectStore(SYNC_CONFIG.SESSION_SYNC_STORE, { keyPath: 'sessionId' });
      syncStore.createIndex('lastSyncTime', 'lastSyncTime', { unique: false });
    }
  }

  /**
   * 保存消息到本地存储
   */
  async saveMessage(message: Message): Promise<void> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(SYNC_CONFIG.MESSAGES_STORE, 'readwrite');
      const store = transaction.objectStore(SYNC_CONFIG.MESSAGES_STORE);

      const record: SyncMessageRecord = {
        msgId: message.msgId,
        sessionId: message.msgSourceId || message.toUserId,
        syncState: 'pending',
        createdAt: message.timestamp || Date.now(),
      };

      // 保存消息
      const messageData = { ...message, ...record };
      const request = store.put(messageData);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 批量保存消息
   */
  async saveMessages(messages: Message[]): Promise<void> {
    if (!this.db) await this.initialize();
    if (messages.length === 0) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(SYNC_CONFIG.MESSAGES_STORE, 'readwrite');
      const store = transaction.objectStore(SYNC_CONFIG.MESSAGES_STORE);

      let completed = 0;
      let hasError = false;

      for (const message of messages) {
        const record: SyncMessageRecord = {
          msgId: message.msgId,
          sessionId: message.msgSourceId || message.toUserId,
          syncState: 'pending',
          createdAt: message.timestamp || Date.now(),
        };

        const messageData = { ...message, ...record };
        const request = store.put(messageData);

        request.onsuccess = () => {
          completed++;
          if (completed === messages.length && !hasError) {
            resolve();
          }
        };

        request.onerror = () => {
          hasError = true;
          reject(request.error);
        };
      }
    });
  }

  /**
   * 获取本地消息
   */
  async getLocalMessages(sessionId: string, limit?: number): Promise<Message[]> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(SYNC_CONFIG.MESSAGES_STORE, 'readonly');
      const store = transaction.objectStore(SYNC_CONFIG.MESSAGES_STORE);
      const index = store.index('sessionId');

      const messages: Message[] = [];
      const request = index.openCursor(IDBKeyRange.only(sessionId), 'prev');

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor) {
          messages.push(cursor.value as Message);
          if (!limit || messages.length < limit) {
            cursor.continue();
          } else {
            resolve(messages);
          }
        } else {
          resolve(messages);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 获取待同步消息
   */
  async getPendingMessages(sessionId?: string, limit?: number): Promise<Message[]> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(SYNC_CONFIG.MESSAGES_STORE, 'readonly');
      const store = transaction.objectStore(SYNC_CONFIG.MESSAGES_STORE);
      const index = store.index('syncState');

      const messages: Message[] = [];
      const request = index.openCursor(IDBKeyRange.only('pending'), 'next');

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor) {
          const msg = cursor.value as Message;
          if (!sessionId || msg.sessionId === sessionId) {
            messages.push(msg);
          }
          if (!limit || messages.length < limit) {
            cursor.continue();
          } else {
            resolve(messages);
          }
        } else {
          resolve(messages);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 更新消息同步状态
   */
  async updateMessageSyncState(msgId: string, syncState: 'synced' | 'failed', errorMessage?: string): Promise<void> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(SYNC_CONFIG.MESSAGES_STORE, 'readwrite');
      const store = transaction.objectStore(SYNC_CONFIG.MESSAGES_STORE);
      const request = store.get(msgId);

      request.onsuccess = () => {
        const message = request.result;
        if (message) {
          message.syncState = syncState;
          message.syncedAt = Date.now();
          if (errorMessage) {
            message.errorMessage = errorMessage;
          }
          store.put(message);
        }
        resolve();
      };

      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 获取会话同步状态
   */
  async getSessionSyncState(sessionId: string): Promise<SessionSyncState | null> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(SYNC_CONFIG.SESSION_SYNC_STORE, 'readonly');
      const store = transaction.objectStore(SYNC_CONFIG.SESSION_SYNC_STORE);
      const request = store.get(sessionId);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 更新会话同步状态
   */
  async updateSessionSyncState(state: SessionSyncState): Promise<void> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(SYNC_CONFIG.SESSION_SYNC_STORE, 'readwrite');
      const store = transaction.objectStore(SYNC_CONFIG.SESSION_SYNC_STORE);
      const request = store.put(state);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 执行同步
   */
  async sync(sessionId?: string): Promise<SyncResult> {
    if (this.isSyncing) {
      return {
        success: false,
        uploadedCount: 0,
        downloadedCount: 0,
        errorMessage: 'Sync already in progress',
        syncTime: Date.now(),
      };
    }

    this.isSyncing = true;
    const startTime = Date.now();
    let uploadedCount = 0;
    let downloadedCount = 0;
    let errorMessage: string | undefined;

    try {
      // 1. 上传本地待同步消息
      const pendingMessages = await this.getPendingMessages(sessionId, SYNC_CONFIG.SYNC_BATCH_SIZE);
      if (pendingMessages.length > 0 && this.onUploadCallback) {
        await this.onUploadCallback(pendingMessages);
        for (const msg of pendingMessages) {
          await this.updateMessageSyncState(msg.msgId, 'synced');
          uploadedCount++;
        }
      }

      // 2. 下载服务器新消息
      if (this.onDownloadCallback) {
        const sessions = sessionId ? [sessionId] : await this.getAllSessionIds();
        for (const sid of sessions) {
          const syncState = await this.getSessionSyncState(sid);
          const newMessages = await this.onDownloadCallback(
            sid,
            syncState?.lastServerMsgId,
            SYNC_CONFIG.SYNC_BATCH_SIZE
          );

          if (newMessages.length > 0) {
            // 保存新消息到本地
            await this.saveMessages(newMessages);
            downloadedCount += newMessages.length;

            // 更新会话同步状态
            await this.updateSessionSyncState({
              sessionId: sid,
              sessionType: newMessages[0].type as 'friend' | 'group',
              lastServerMsgId: newMessages[newMessages.length - 1].msgId,
              lastSyncTime: Date.now(),
              pendingCount: 0,
            });
          }
        }
      }

      // 3. 清理过期消息
      await this.cleanExpiredMessages();

    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[CloudSync] Sync failed:', error);
    } finally {
      this.isSyncing = false;
    }

    const result: SyncResult = {
      success: !errorMessage,
      uploadedCount,
      downloadedCount,
      errorMessage,
      syncTime: Date.now(),
    };

    // 触发回调
    if (this.onSyncCallback) {
      this.onSyncCallback(result);
    }

    console.log(
      `[CloudSync] Sync completed: uploaded=${uploadedCount}, downloaded=${downloadedCount}, time=${Date.now() - startTime}ms`
    );

    return result;
  }

  /**
   * 获取所有会话ID
   */
  private async getAllSessionIds(): Promise<string[]> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(SYNC_CONFIG.SESSION_SYNC_STORE, 'readonly');
      const store = transaction.objectStore(SYNC_CONFIG.SESSION_SYNC_STORE);
      const request = store.getAllKeys();

      request.onsuccess = () => resolve(request.result as string[]);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 清理过期消息
   */
  private async cleanExpiredMessages(): Promise<void> {
    if (!this.db) return;

    const expirationTime = Date.now() - SYNC_CONFIG.LOCAL_RETENTION_DAYS * 24 * 60 * 60 * 1000;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(SYNC_CONFIG.MESSAGES_STORE, 'readwrite');
      const store = transaction.objectStore(SYNC_CONFIG.MESSAGES_STORE);
      const index = store.index('createdAt');
      const range = IDBKeyRange.upperBound(expirationTime);

      const request = index.openCursor(range);

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor) {
          // 只删除已同步的消息
          if (cursor.value.syncState === 'synced') {
            cursor.delete();
          }
          cursor.continue();
        } else {
          resolve();
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 启动定时同步
   */
  startAutoSync(interval?: number): void {
    this.stopAutoSync();
    const syncInterval = interval || SYNC_CONFIG.SYNC_INTERVAL;

    this.syncTimer = setInterval(() => {
      this.sync();
    }, syncInterval);

    console.log(`[CloudSync] Auto sync started with interval: ${syncInterval}ms`);
  }

  /**
   * 停止定时同步
   */
  stopAutoSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
      console.log('[CloudSync] Auto sync stopped');
    }
  }

  /**
   * 设置同步回调
   */
  onSync(callback: (result: SyncResult) => void): void {
    this.onSyncCallback = callback;
  }

  /**
   * 设置上传回调
   */
  setUploadHandler(callback: (messages: Message[]) => Promise<void>): void {
    this.onUploadCallback = callback;
  }

  /**
   * 设置下载回调
   */
  setDownloadHandler(callback: (sessionId: string, lastMsgId?: string, limit?: number) => Promise<Message[]>): void {
    this.onDownloadCallback = callback;
  }

  /**
   * 获取同步状态
   */
  getSyncStatus(): { isSyncing: boolean; isInitialized: boolean } {
    return {
      isSyncing: this.isSyncing,
      isInitialized: this.db !== null,
    };
  }

  /**
   * 检查是否启用云同步
   */
  isEnabled(): boolean {
    return localStorage.getItem('im_cloud_sync_enabled') === 'true';
  }

  /**
   * 启用云同步
   */
  enable(): void {
    localStorage.setItem('im_cloud_sync_enabled', 'true');
    this.initialize();
    this.startAutoSync();
  }

  /**
   * 禁用云同步
   */
  disable(): void {
    localStorage.setItem('im_cloud_sync_enabled', 'false');
    this.stopAutoSync();
  }

  /**
   * 清除所有本地数据
   */
  async clearLocalData(): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(
        [SYNC_CONFIG.MESSAGES_STORE, SYNC_CONFIG.SESSION_SYNC_STORE],
        'readwrite'
      );

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);

      transaction.objectStore(SYNC_CONFIG.MESSAGES_STORE).clear();
      transaction.objectStore(SYNC_CONFIG.SESSION_SYNC_STORE).clear();
    });
  }
}

// 导出单例
export const imCloudSync = new ImCloudSyncService();

// 导出类型
export type { SyncMetadata, SessionSyncState, SyncMessageRecord, SyncResult };
