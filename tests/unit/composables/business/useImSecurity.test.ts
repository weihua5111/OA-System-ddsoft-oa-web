/**
 * useImSecurity Hook 测试
 * 测试 IM 加密与云同步功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('useImSecurity Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useImSecurity hook', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity).toBeDefined();
      expect(imSecurity.state).toBeDefined();
      expect(imSecurity.encryptionEnabled).toBeDefined();
      expect(imSecurity.encryptionInitialized).toBeDefined();
      expect(imSecurity.publicKey).toBeDefined();
      expect(imSecurity.syncEnabled).toBeDefined();
      expect(imSecurity.syncStatus).toBeDefined();
      expect(imSecurity.lastSyncTime).toBeDefined();
      expect(imSecurity.deviceId).toBeDefined();
    });

    it('初始状态应该正确', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.encryptionEnabled.value).toBe(false);
      expect(imSecurity.encryptionInitialized.value).toBe(false);
      expect(imSecurity.publicKey.value).toBeNull();
      expect(imSecurity.syncEnabled.value).toBe(false);
      expect(imSecurity.syncStatus.value).toBe('idle');
      expect(imSecurity.lastSyncTime.value).toBeNull();
      expect(imSecurity.deviceId.value).toBe('');
    });

    it('state 计算属性应该返回完整状态对象', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      const state = imSecurity.state.value;

      expect(state).toHaveProperty('encryptionEnabled');
      expect(state).toHaveProperty('encryptionInitialized');
      expect(state).toHaveProperty('publicKey');
      expect(state).toHaveProperty('syncEnabled');
      expect(state).toHaveProperty('syncStatus');
      expect(state).toHaveProperty('lastSyncTime');
      expect(state).toHaveProperty('deviceId');
    });
  });

  describe('加密方法', () => {
    it('应该包含 initEncryption 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.initEncryption).toBeInstanceOf(Function);
    });

    it('应该包含 uploadPublicKey 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.uploadPublicKey).toBeInstanceOf(Function);
    });

    it('应该包含 getPeerPublicKey 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.getPeerPublicKey).toBeInstanceOf(Function);
    });

    it('应该包含 initSessionKey 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.initSessionKey).toBeInstanceOf(Function);
    });

    it('应该包含 encryptMessage 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.encryptMessage).toBeInstanceOf(Function);
    });

    it('应该包含 decryptMessage 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.decryptMessage).toBeInstanceOf(Function);
    });

    it('应该包含 enableEncryption 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.enableEncryption).toBeInstanceOf(Function);
    });

    it('应该包含 disableEncryption 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.disableEncryption).toBeInstanceOf(Function);
    });
  });

  describe('同步方法', () => {
    it('应该包含 initCloudSync 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.initCloudSync).toBeInstanceOf(Function);
    });

    it('应该包含 enableCloudSync 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.enableCloudSync).toBeInstanceOf(Function);
    });

    it('应该包含 disableCloudSync 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.disableCloudSync).toBeInstanceOf(Function);
    });

    it('应该包含 triggerSync 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.triggerSync).toBeInstanceOf(Function);
    });
  });

  describe('初始化方法', () => {
    it('应该包含 initialize 方法', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      expect(imSecurity.initialize).toBeInstanceOf(Function);
    });
  });

  describe('状态变更', () => {
    it('disableEncryption 应该设置 encryptionEnabled 为 false', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      imSecurity.encryptionEnabled.value = true;
      imSecurity.disableEncryption();

      expect(imSecurity.encryptionEnabled.value).toBe(false);
    });

    it('disableCloudSync 应该设置 syncEnabled 为 false', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      imSecurity.syncEnabled.value = true;
      imSecurity.disableCloudSync();

      expect(imSecurity.syncEnabled.value).toBe(false);
    });

    it('triggerSync 在 syncing 状态时应该返回 false', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      imSecurity.syncStatus.value = 'syncing';

      const result = await imSecurity.triggerSync();

      expect(result).toBe(false);
    });
  });

  describe('加密消息', () => {
    it('加密未启用时应该返回原文', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      imSecurity.encryptionEnabled.value = false;

      const result = await imSecurity.encryptMessage('test message', 'session1', 'msg1');

      expect(result.encrypted).toBe(false);
      expect(result.content).toBe('test message');
      expect(result.encryptionType).toBe('NORMAL');
    });

    it('加密未初始化时应该返回原文', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      imSecurity.encryptionEnabled.value = true;
      imSecurity.encryptionInitialized.value = false;

      const result = await imSecurity.encryptMessage('test message', 'session1', 'msg1');

      expect(result.encrypted).toBe(false);
      expect(result.content).toBe('test message');
      expect(result.encryptionType).toBe('NORMAL');
    });
  });

  describe('解密消息', () => {
    it('非加密消息应该直接返回原文', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      const message = {
        msgId: 'msg1',
        content: 'plain text message',
        encryptedData: null,
        encryptionType: 'NORMAL',
        fromId: 'user1',
        toUserId: 'user2',
        msgSourceId: 'session1',
      } as any;

      const result = await imSecurity.decryptMessage(message);

      expect(result).toBe('plain text message');
    });

    it('加密未启用时应该返回原文', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      imSecurity.encryptionEnabled.value = false;

      const message = {
        msgId: 'msg1',
        content: 'encrypted content',
        encryptedData: 'some encrypted data',
        encryptionType: 'E2EE',
        fromId: 'user1',
        toUserId: 'user2',
        msgSourceId: 'session1',
      } as any;

      const result = await imSecurity.decryptMessage(message);

      expect(result).toBe('encrypted content');
    });
  });

  describe('ImSecurityState 接口', () => {
    it('state 应该包含正确的属性', async () => {
      const { useImSecurity } = await import('@/composables/useImSecurity');
      const imSecurity = useImSecurity();

      const state = imSecurity.state.value;

      expect(typeof state.encryptionEnabled).toBe('boolean');
      expect(typeof state.encryptionInitialized).toBe('boolean');
      expect(typeof state.publicKey).toBe(typeof null || typeof '');
      expect(typeof state.syncEnabled).toBe('boolean');
      expect(['idle', 'syncing', 'error', 'success']).toContain(state.syncStatus);
      expect(typeof state.lastSyncTime).toBe(typeof null || typeof 0);
      expect(typeof state.deviceId).toBe('string');
    });
  });
});
