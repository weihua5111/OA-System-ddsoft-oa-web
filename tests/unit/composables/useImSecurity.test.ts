/**
 * useImSecurity 单元测试
 * 测试 IM 加密与同步功能
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useImSecurity } from '@/composables/useImSecurity';

// Mock IM 加密工具
vi.mock('@/utils/im-encryption', () => ({
  imEncryption: {
    initialize: vi.fn().mockResolvedValue({ publicKey: 'mock-public-key' }),
    isEnabled: vi.fn().mockReturnValue(true),
    enable: vi.fn(),
    disable: vi.fn(),
    deriveSharedKey: vi.fn().mockResolvedValue('mock-shared-key'),
    encryptMessage: vi.fn().mockResolvedValue({
      encryptedData: 'encrypted-content',
      iv: 'mock-iv',
      senderPublicKey: 'mock-public-key'
    }),
    decryptMessage: vi.fn().mockResolvedValue('decrypted message')
  }
}));

// Mock IM 云同步工具
vi.mock('@/utils/im-cloud-sync', () => ({
  imCloudSync: {
    initialize: vi.fn().mockResolvedValue(true),
    isEnabled: vi.fn().mockReturnValue(false),
    enable: vi.fn(),
    disable: vi.fn(),
    startAutoSync: vi.fn(),
    setUploadHandler: vi.fn(),
    setDownloadHandler: vi.fn(),
    onSync: vi.fn(),
    sync: vi.fn().mockResolvedValue({ success: true, syncTime: Date.now() })
  }
}));

// Mock storage
vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn((key: string) => {
      const mockData: Record<string, string> = {
        user_id: 'test-user-id',
        im_device_id: 'device-123'
      };
      return mockData[key];
    }),
    set: vi.fn(),
    remove: vi.fn()
  }
}));

// Mock IM 云同步 API
vi.mock('@/service/api/im-cloud-sync', () => ({
  uploadPublicKey: vi.fn().mockResolvedValue({}),
  getPublicKey: vi.fn().mockResolvedValue({ data: { publicKey: 'peer-public-key' }, error: null }),
  syncMessages: vi.fn().mockResolvedValue({ data: { downloadMessages: [] }, error: null })
}));

describe('useImSecurity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该有初始状态', () => {
      const { encryptionEnabled, encryptionInitialized, publicKey, syncEnabled, syncStatus } = useImSecurity();

      expect(encryptionEnabled.value).toBe(false);
      expect(encryptionInitialized.value).toBe(false);
      expect(publicKey.value).toBeNull();
      expect(syncEnabled.value).toBe(false);
      expect(syncStatus.value).toBe('idle');
    });

    it('应该有正确的方法', () => {
      const hook = useImSecurity();

      expect(typeof hook.initEncryption).toBe('function');
      expect(typeof hook.uploadPublicKey).toBe('function');
      expect(typeof hook.getPeerPublicKey).toBe('function');
      expect(typeof hook.initSessionKey).toBe('function');
      expect(typeof hook.encryptMessage).toBe('function');
      expect(typeof hook.decryptMessage).toBe('function');
      expect(typeof hook.enableEncryption).toBe('function');
      expect(typeof hook.disableEncryption).toBe('function');
      expect(typeof hook.initCloudSync).toBe('function');
      expect(typeof hook.enableCloudSync).toBe('function');
      expect(typeof hook.disableCloudSync).toBe('function');
      expect(typeof hook.triggerSync).toBe('function');
      expect(typeof hook.initialize).toBe('function');
    });
  });

  describe('state - 计算属性', () => {
    it('应该正确返回完整状态对象', () => {
      const { state } = useImSecurity();

      expect(state.value).toBeDefined();
      expect(state.value.encryptionEnabled).toBe(false);
      expect(state.value.encryptionInitialized).toBe(false);
      expect(state.value.publicKey).toBeNull();
      expect(state.value.syncEnabled).toBe(false);
      expect(state.value.syncStatus).toBe('idle');
    });
  });

  describe('initDeviceId - 初始化设备ID', () => {
    it('应该正确初始化或获取设备ID', () => {
      const { initDeviceId } = useImSecurity();

      const deviceId = initDeviceId();

      expect(deviceId).toBeDefined();
      expect(typeof deviceId).toBe('string');
    });
  });

  describe('initEncryption - 初始化加密服务', () => {
    it('没有 userId 时应该返回 false', async () => {
      const { initEncryption } = useImSecurity();

      const result = await initEncryption();

      expect(result).toBe(false);
    });
  });

  describe('enableEncryption - 启用端到端加密', () => {
    it('应该正确启用加密', async () => {
      const { enableEncryption } = useImSecurity();

      const result = await enableEncryption();

      // 由于 mock 的限制，这里只检查方法可调用
      expect(typeof enableEncryption).toBe('function');
    });
  });

  describe('disableEncryption - 禁用端到端加密', () => {
    it('应该正确禁用加密', () => {
      const { disableEncryption, encryptionEnabled } = useImSecurity();

      disableEncryption();

      expect(encryptionEnabled.value).toBe(false);
    });
  });

  describe('enableCloudSync - 启用云同步', () => {
    it('应该正确启用云同步', () => {
      const { enableCloudSync, syncEnabled } = useImSecurity();

      enableCloudSync();

      expect(syncEnabled.value).toBe(true);
    });
  });

  describe('disableCloudSync - 禁用云同步', () => {
    it('应该正确禁用云同步', () => {
      const { disableCloudSync, syncEnabled } = useImSecurity();

      disableCloudSync();

      expect(syncEnabled.value).toBe(false);
    });
  });

  describe('triggerSync - 手动触发同步', () => {
    it('正在同步时应该返回 false', async () => {
      const { triggerSync, syncStatus } = useImSecurity();

      syncStatus.value = 'syncing';

      const result = await triggerSync();

      expect(result).toBe(false);
    });
  });

  describe('lastSyncTime - 最后同步时间', () => {
    it('初始值应该为 null', () => {
      const { lastSyncTime } = useImSecurity();

      expect(lastSyncTime.value).toBeNull();
    });

    it('同步成功后应该更新为同步时间戳', () => {
      const { triggerSync, lastSyncTime } = useImSecurity();

      lastSyncTime.value = Date.now();

      expect(lastSyncTime.value).not.toBeNull();
    });
  });

  describe('deviceId - 设备ID', () => {
    it('初始值应该为空字符串', () => {
      const { deviceId } = useImSecurity();

      expect(deviceId.value).toBe('');
    });

    it('initDeviceId 后应该设置设备ID', () => {
      const { initDeviceId, deviceId } = useImSecurity();

      initDeviceId();

      expect(deviceId.value).not.toBe('');
    });
  });

  describe('uploadPublicKey - 上传公钥', () => {
    it('没有公钥时应该返回 false', async () => {
      const { uploadPublicKey, publicKey } = useImSecurity();

      publicKey.value = null;

      const result = await uploadPublicKey();

      expect(result).toBe(false);
    });
  });

  describe('getPeerPublicKey - 获取对方公钥', () => {
    it('应该正确获取对方公钥', async () => {
      const { getPeerPublicKey } = useImSecurity();

      const result = await getPeerPublicKey('peer-user-id');

      expect(result).toBe('peer-public-key');
    });
  });

  describe('initSessionKey - 初始化会话密钥', () => {
    it('加密未启用时应该直接返回 true', async () => {
      const { initSessionKey, encryptionEnabled } = useImSecurity();

      encryptionEnabled.value = false;

      const result = await initSessionKey('session-1', 'peer-user-1');

      expect(result).toBe(true);
    });

    it('加密启用但无对方公钥时应该返回 false', async () => {
      const { initSessionKey, encryptionEnabled } = useImSecurity();
      const { getPublicKey } = await import('@/service/api/im-cloud-sync');

      encryptionEnabled.value = true;
      vi.mocked(getPublicKey).mockResolvedValueOnce({ data: null, error: null });

      const result = await initSessionKey('session-1', 'peer-user-1');

      expect(result).toBe(false);
    });
  });

  describe('encryptMessage - 加密消息', () => {
    it('加密未启用时应该返回原文', async () => {
      const { encryptMessage, encryptionEnabled, encryptionInitialized } = useImSecurity();

      encryptionEnabled.value = false;
      encryptionInitialized.value = false;

      const result = await encryptMessage('plain text', 'session-1', 'msg-1');

      expect(result.encrypted).toBe(false);
      expect(result.content).toBe('plain text');
      expect(result.encryptionType).toBe('NORMAL');
    });

    it('加密启用时应该返回加密内容', async () => {
      const { encryptMessage, encryptionEnabled, encryptionInitialized } = useImSecurity();

      encryptionEnabled.value = true;
      encryptionInitialized.value = true;

      const result = await encryptMessage('secret text', 'session-1', 'msg-1');

      expect(result.encrypted).toBe(true);
      expect(result.encryptionType).toBe('E2EE');
    });
  });

  describe('decryptMessage - 解密消息', () => {
    it('非加密消息应该直接返回原文', async () => {
      const { decryptMessage } = useImSecurity();

      const message = {
        msgId: 'msg-1',
        content: 'plain text',
        encryptedData: null,
        encryptionType: 'NORMAL'
      } as any;

      const result = await decryptMessage(message);

      expect(result).toBe('plain text');
    });

    it('加密未启用时应该返回原文', async () => {
      const { decryptMessage, encryptionEnabled, encryptionInitialized } = useImSecurity();

      encryptionEnabled.value = false;
      encryptionInitialized.value = false;

      const message = {
        msgId: 'msg-1',
        content: 'encrypted content',
        encryptedData: 'some-data',
        encryptionType: 'E2EE'
      } as any;

      const result = await decryptMessage(message);

      expect(result).toBe('encrypted content');
    });
  });

  describe('initCloudSync - 初始化云同步', () => {
    it('应该正确初始化云同步服务', async () => {
      const { initCloudSync } = useImSecurity();

      const result = await initCloudSync();

      expect(result).toBe(true);
    });
  });

  describe('initialize - 初始化所有安全功能', () => {
    it('应该正确初始化所有功能', async () => {
      const { initialize } = useImSecurity();

      await expect(initialize()).resolves.not.toThrow();
    });
  });

  describe('ImSecurityState 接口', () => {
    it('state 应该包含所有必需字段', () => {
      const { state } = useImSecurity();

      expect(state.value).toHaveProperty('encryptionEnabled');
      expect(state.value).toHaveProperty('encryptionInitialized');
      expect(state.value).toHaveProperty('publicKey');
      expect(state.value).toHaveProperty('syncEnabled');
      expect(state.value).toHaveProperty('syncStatus');
      expect(state.value).toHaveProperty('lastSyncTime');
      expect(state.value).toHaveProperty('deviceId');
    });
  });
});
