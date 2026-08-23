/**
 * FlowEngine IM 加密与同步 Composable
 * 端到端加密 + 云同步集合
 * @author chenweihua
 * @version 1.0.0
 */

import { ref, computed } from 'vue';
import { imEncryption } from '@/utils/im-encryption';
import { imCloudSync } from '@/utils/im-cloud-sync';
import { localStg } from '@/utils/storage';
import * as imCloudSyncApi from '@/service/api/im-cloud-sync';
import type { Message } from '@/views/_business/im/im/types/im';

/** IM 安全服务状态 */
export interface ImSecurityState {
  /** 加密是否启用 */
  encryptionEnabled: boolean;
  /** 加密是否已初始化 */
  encryptionInitialized: boolean;
  /** 公钥 */
  publicKey: string | null;
  /** 同步是否启用 */
  syncEnabled: boolean;
  /** 同步状态 */
  syncStatus: 'idle' | 'syncing' | 'error' | 'success';
  /** 最后同步时间 */
  lastSyncTime: number | null;
  /** 设备ID */
  deviceId: string;
}

/**
 * IM 加密与同步 Composable
 */
export function useImSecurity() {
  // 状态
  const encryptionEnabled = ref(false);
  const encryptionInitialized = ref(false);
  const publicKey = ref<string | null>(null);
  const syncEnabled = ref(false);
  const syncStatus = ref<'idle' | 'syncing' | 'error' | 'success'>('idle');
  const lastSyncTime = ref<number | null>(null);
  const deviceId = ref('');

  // 计算属性
  const state = computed<ImSecurityState>(() => ({
    encryptionEnabled: encryptionEnabled.value,
    encryptionInitialized: encryptionInitialized.value,
    publicKey: publicKey.value,
    syncEnabled: syncEnabled.value,
    syncStatus: syncStatus.value,
    lastSyncTime: lastSyncTime.value,
    deviceId: deviceId.value,
  }));

  /**
   * 初始化设备ID
   */
  function initDeviceId(): string {
    let device = localStg.get<string>('im_device_id');
    if (!device) {
      device = `device_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      localStg.set('im_device_id', device);
    }
    deviceId.value = device;
    return device;
  }

  /**
   * 初始化加密服务
   */
  async function initEncryption(): Promise<boolean> {
    try {
      const userId = localStg.get<string>('user_id') || '';
      if (!userId) {
        console.warn('[IM Security] No userId found');
        return false;
      }

      // 初始化加密服务
      const keyInfo = await imEncryption.initialize(userId);
      if (!keyInfo) {
        console.warn('[IM Security] Failed to initialize encryption');
        return false;
      }

      // 获取公钥
      publicKey.value = keyInfo.publicKey;
      encryptionInitialized.value = true;

      // 检查是否启用
      encryptionEnabled.value = imEncryption.isEnabled();

      // 如果启用，上传公钥到服务端
      if (encryptionEnabled.value) {
        await uploadPublicKey();
      }

      console.log('[IM Security] Encryption initialized');
      return true;
    } catch (error) {
      console.error('[IM Security] Initialize encryption failed:', error);
      return false;
    }
  }

  /**
   * 上传公钥到服务器
   */
  async function uploadPublicKey(): Promise<boolean> {
    if (!publicKey.value) {
      console.warn('[IM Security] No public key to upload');
      return false;
    }

    try {
      const userId = localStg.get<string>('user_id') || '';
      await imCloudSyncApi.uploadPublicKey(publicKey.value, userId);
      console.log('[IM Security] Public key uploaded');
      return true;
    } catch (error) {
      console.error('[IM Security] Upload public key failed:', error);
      return false;
    }
  }

  /**
   * 获取对方公钥
   */
  async function getPeerPublicKey(userId: string): Promise<string | null> {
    try {
      const keyInfo = await imCloudSyncApi.getPublicKey(userId);
      return keyInfo?.publicKey || null;
    } catch (error) {
      console.error('[IM Security] Get peer public key failed:', error);
      return null;
    }
  }

  /**
   * 初始化会话密钥
   */
  async function initSessionKey(sessionId: string, peerUserId: string): Promise<boolean> {
    if (!encryptionEnabled.value) {
      return true;
    }

    try {
      // 获取对方公钥
      const peerPublicKey = await getPeerPublicKey(peerUserId);
      if (!peerPublicKey) {
        console.warn('[IM Security] No peer public key found');
        return false;
      }

      // 生成共享密钥
      const sharedKey = await imEncryption.deriveSharedKey(peerPublicKey, sessionId);
      if (!sharedKey) {
        console.warn('[IM Security] Failed to derive shared key');
        return false;
      }

      console.log('[IM Security] Session key initialized for:', sessionId);
      return true;
    } catch (error) {
      console.error('[IM Security] Init session key failed:', error);
      return false;
    }
  }

  /**
   * 加密消息
   */
  async function encryptMessage(
    plaintext: string,
    sessionId: string,
    msgId: string
  ): Promise<{ encrypted: boolean; content: string; encryptionType: string }> {
    if (!encryptionEnabled.value || !encryptionInitialized.value) {
      return { encrypted: false, content: plaintext, encryptionType: 'NORMAL' };
    }

    try {
      const result = await imEncryption.encryptMessage(plaintext, sessionId, msgId);
      if (result) {
        // 将加密数据以JSON格式存储在content中
        const encryptedContent = JSON.stringify({
          type: 'E2EE',
          data: result.encryptedData,
          iv: result.iv,
          pk: result.senderPublicKey,
        });
        return { encrypted: true, content: encryptedContent, encryptionType: 'E2EE' };
      }
    } catch (error) {
      console.error('[IM Security] Encrypt message failed:', error);
    }

    return { encrypted: false, content: plaintext, encryptionType: 'NORMAL' };
  }

  /**
   * 解密消息
   */
  async function decryptMessage(message: Message): Promise<string> {
    if (!message.encryptedData && message.encryptionType !== 'E2EE') {
      return message.content;
    }

    if (!encryptionEnabled.value || !encryptionInitialized.value) {
      return message.content;
    }

    try {
      // 解析加密内容
      let encryptedData = message.encryptedData;
      let iv = message.iv;
      let senderPublicKey = message.senderPublicKey;

      if (!encryptedData && message.content) {
        try {
          const parsed = JSON.parse(message.content);
          if (parsed.type === 'E2EE') {
            encryptedData = parsed.data;
            iv = parsed.iv;
            senderPublicKey = parsed.pk;
          }
        } catch {
          // 不是加密格式，直接返回原文
          return message.content;
        }
      }

      if (!encryptedData || !iv || !senderPublicKey) {
        return message.content;
      }

      const sessionId = message.msgSourceId || message.toUserId;
      const decrypted = await imEncryption.decryptMessage(
        encryptedData,
        iv,
        senderPublicKey,
        sessionId,
        message.msgId
      );

      return decrypted || message.content;
    } catch (error) {
      console.error('[IM Security] Decrypt message failed:', error);
      return message.content;
    }
  }

  /**
   * 启用端到端加密
   */
  async function enableEncryption(): Promise<boolean> {
    try {
      // 初始化加密
      const success = await initEncryption();
      if (!success) {
        return false;
      }

      // 上传公钥
      await uploadPublicKey();

      // 启用加密
      imEncryption.enable();
      encryptionEnabled.value = true;

      console.log('[IM Security] Encryption enabled');
      return true;
    } catch (error) {
      console.error('[IM Security] Enable encryption failed:', error);
      return false;
    }
  }

  /**
   * 禁用端到端加密
   */
  function disableEncryption(): void {
    imEncryption.disable();
    encryptionEnabled.value = false;
    console.log('[IM Security] Encryption disabled');
  }

  /**
   * 初始化云同步服务
   */
  async function initCloudSync(): Promise<boolean> {
    try {
      // 初始化设备ID
      initDeviceId();

      // 初始化云同步
      const success = await imCloudSync.initialize();
      if (!success) {
        console.warn('[IM Security] Failed to initialize cloud sync');
        return false;
      }

      // 设置上传处理器
      imCloudSync.setUploadHandler(async (messages: Message[]) => {
        const userId = localStg.get<string>('user_id') || '';
        const device = deviceId.value;

        // 转换为API格式
        const syncMessages = messages.map((msg) => ({
          msgId: msg.msgId,
          fromId: msg.fromId,
          toUserId: msg.toUserId,
          msgSourceId: msg.msgSourceId,
          type: msg.type,
          content: msg.content,
          contentType: msg.contentType,
          timestamp: msg.timestamp,
          readState: msg.readState,
          msgReceiveType: msg.msgReceiveType,
          msgSourceType: msg.msgSourceType,
          isWithdraw: msg.isWithdraw,
        }));

        // 调用API
        await imCloudSyncApi.syncMessages({
          userId,
          deviceId: device,
          uploadMessages: syncMessages,
        });
      });

      // 设置下载处理器
      imCloudSync.setDownloadHandler(async (sessionId: string, lastMsgId?: string) => {
        const userId = localStg.get<string>('user_id') || '';
        const device = deviceId.value;

        const response = await imCloudSyncApi.syncMessages({
          userId,
          deviceId: device,
          sessionId,
          lastMsgId,
        });

        // 转换为Message格式
        return response.downloadMessages.map((msg) => ({
          msgId: msg.msgId,
          fromId: msg.fromId,
          fromName: '',
          fromAvatar: '',
          toUserId: msg.toUserId,
          msgSourceId: msg.msgSourceId || sessionId,
          type: msg.type as 'friend' | 'group',
          content: msg.content,
          contentType: msg.contentType as any,
          timestamp: msg.timestamp,
          readState: msg.readState as 0 | 1,
          msgReceiveType: msg.msgReceiveType,
          msgSourceType: msg.msgSourceType as 1 | 2 | 3,
          isWithdraw: msg.isWithdraw,
          mine: msg.fromId === userId,
          status: 'ok' as const,
        }));
      });

      // 设置同步回调
      imCloudSync.onSync((result) => {
        syncStatus.value = result.success ? 'success' : 'error';
        if (result.success) {
          lastSyncTime.value = result.syncTime;
        }
      });

      // 检查是否启用
      syncEnabled.value = imCloudSync.isEnabled();

      console.log('[IM Security] Cloud sync initialized');
      return true;
    } catch (error) {
      console.error('[IM Security] Initialize cloud sync failed:', error);
      return false;
    }
  }

  /**
   * 启用云同步
   */
  function enableCloudSync(): void {
    imCloudSync.enable();
    syncEnabled.value = true;
    imCloudSync.startAutoSync();
    console.log('[IM Security] Cloud sync enabled');
  }

  /**
   * 禁用云同步
   */
  function disableCloudSync(): void {
    imCloudSync.disable();
    syncEnabled.value = false;
    console.log('[IM Security] Cloud sync disabled');
  }

  /**
   * 手动触发同步
   */
  async function triggerSync(sessionId?: string): Promise<boolean> {
    if (syncStatus.value === 'syncing') {
      return false;
    }

    syncStatus.value = 'syncing';

    try {
      const result = await imCloudSync.sync(sessionId);
      syncStatus.value = result.success ? 'success' : 'error';
      if (result.success) {
        lastSyncTime.value = result.syncTime;
      }
      return result.success;
    } catch (error) {
      syncStatus.value = 'error';
      console.error('[IM Security] Sync failed:', error);
      return false;
    }
  }

  /**
   * 初始化所有安全功能
   */
  async function initialize(): Promise<void> {
    await Promise.all([
      initEncryption(),
      initCloudSync(),
    ]);
  }

  // 导出
  return {
    // 状态
    state,
    encryptionEnabled,
    encryptionInitialized,
    publicKey,
    syncEnabled,
    syncStatus,
    lastSyncTime,
    deviceId,

    // 加密方法
    initEncryption,
    uploadPublicKey,
    getPeerPublicKey,
    initSessionKey,
    encryptMessage,
    decryptMessage,
    enableEncryption,
    disableEncryption,

    // 同步方法
    initCloudSync,
    enableCloudSync,
    disableCloudSync,
    triggerSync,

    // 初始化
    initialize,
  };
}
