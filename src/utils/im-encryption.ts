/**
 * FlowEngine IM 端到端加密服务
 * 基于 ECDH 密钥交换 + AES-GCM 对称加密
 * @author chenweihua
 * @version 1.0.0
 */

import { localStg } from '@/utils/storage';

/** 加密配置 */
const E2EE_CONFIG = {
  /** 密钥算法 */
  KEY_ALGORITHM: 'ECDH',
  /** 曲线 */
  NAMED_CURVE: 'P-256',
  /** 对称加密算法 */
  SYMMETRIC_ALGORITHM: 'AES-GCM',
  /** 密钥长度 */
  KEY_LENGTH: 256,
  /** IV 长度 */
  IV_LENGTH: 12,
  /** 标签长度 */
  TAG_LENGTH: 128,
} as const;

/** 加密密钥信息 */
export interface encryptionKeyInfo {
  /** 用户ID */
  userId: string;
  /** 公钥 (Base64) */
  publicKey: string;
  /** 私钥 (Base64) */
  privateKey: string;
  /** 创建时间 */
  createdAt: number;
}

/** 会话密钥信息 */
export interface SessionKeyInfo {
  /** 会话ID (对方用户ID或群ID) */
  sessionId: string;
  /** 会话类型 */
  sessionType: 'friend' | 'group';
  /** 共享密钥 (Base64) */
  sharedKey: string;
  /** 最后更新时间*/
  updatedAt: number;
}

/** 加密消息 */
export interface EncryptedMessage {
  /** 消息ID */
  msgId: string;
  /** 加密数据 (Base64) */
  encryptedData: string;
  /** IV (Base64) */
  iv: string;
  /** 发送者公钥 (Base64) */
  senderPublicKey: string;
  /** 加密类型 */
  type: 'E2EE' | 'NORMAL';
}

/**
 * IM 端到端加密服务 */
class ImEncryptionService {
  /** 当前用户密钥对*/
  private keyPair: CryptoKeyPair | null = null;

  /** 会话密钥缓存 */
  private sessionKeys: Map<string, CryptoKey> = new Map();

  /** 私钥存储键*/
  private readonly PRIVATE_KEY_STORAGE = 'im_e2ee_private_key';

  /** 公钥存储键*/
  private readonly PUBLIC_KEY_STORAGE = 'im_e2ee_public_key';

  /**
   * 初始化加密服务
   */
  async initialize(userId: string): Promise<encryptionKeyInfo | null> {
    try {
      // 检查是否已有密钥对
      const existingKeys = this.loadKeyPair();
      if (existingKeys) {
        await this.restoreKeyPair(existingKeys);
        return existingKeys;
      }

      // 生成新的密钥对
      const keyInfo = await this.generateKeyPair(userId);
      return keyInfo;
    } catch (error) {
      console.error('[E2EE] Initialize failed:', error);
      return null;
    }
  }

  /**
   * 生成密钥对(ECDH P-256)
   */
  async generateKeyPair(userId: string): Promise<encryptionKeyInfo> {
    // 生成 ECDH 密钥对
    this.keyPair = await crypto.subtle.generateKey(
      {
        name: E2EE_CONFIG.KEY_ALGORITHM,
        namedCurve: E2EE_CONFIG.NAMED_CURVE,
      },
      true, // 可导出
      ['deriveBits', 'deriveKey']
    );

    // 导出公钥和私钥
    const publicKeyBuffer = await crypto.subtle.exportKey('spki', this.keyPair.publicKey);
    const privateKeyBuffer = await crypto.subtle.exportKey('pkcs8', this.keyPair.privateKey);

    const publicKey = this.arrayBufferToBase64(publicKeyBuffer);
    const privateKey = this.arrayBufferToBase64(privateKeyBuffer);

    // 存储到本地
    const keyInfo: encryptionKeyInfo = {
      userId,
      publicKey,
      privateKey,
      createdAt: Date.now(),
    };

    this.saveKeyPair(keyInfo);

    return keyInfo;
  }

  /**
   * 恢复密钥对
   */
  private async restoreKeyPair(keyInfo: encryptionKeyInfo): Promise<void> {
    // 导入公钥
    const publicKeyBuffer = this.base64ToArrayBuffer(keyInfo.publicKey);
    const publicKey = await crypto.subtle.importKey(
      'spki',
      publicKeyBuffer,
      {
        name: E2EE_CONFIG.KEY_ALGORITHM,
        namedCurve: E2EE_CONFIG.NAMED_CURVE,
      },
      true,
      []
    );

    // 导入私钥
    const privateKeyBuffer = this.base64ToArrayBuffer(keyInfo.privateKey);
    const privateKey = await crypto.subtle.importKey(
      'pkcs8',
      privateKeyBuffer,
      {
        name: E2EE_CONFIG.KEY_ALGORITHM,
        namedCurve: E2EE_CONFIG.NAMED_CURVE,
      },
      true,
      ['deriveBits', 'deriveKey']
    );

    this.keyPair = { publicKey, privateKey };
  }

  /**
   * 保存密钥对到本地存储
   */
  private saveKeyPair(keyInfo: encryptionKeyInfo): void {
    localStg.set(this.PRIVATE_KEY_STORAGE, keyInfo.privateKey);
    localStg.set(this.PUBLIC_KEY_STORAGE, keyInfo.publicKey);
  }

  /**
   * 加载本地存储的密钥对
   */
  private loadKeyPair(): encryptionKeyInfo | null {
    const publicKey = localStg.get<string>(this.PUBLIC_KEY_STORAGE);
    const privateKey = localStg.get<string>(this.PRIVATE_KEY_STORAGE);
    const userId = localStg.get<string>('user_id') || '';

    if (!publicKey || !privateKey) {
      return null;
    }

    return {
      userId,
      publicKey,
      privateKey,
      createdAt: Date.now(),
    };
  }

  /**
   * 获取公钥
   */
  async getPublicKey(): Promise<string | null> {
    if (!this.keyPair) {
      const existing = this.loadKeyPair();
      if (existing) {
        await this.restoreKeyPair(existing);
      } else {
        return null;
      }
    }

    const publicKeyBuffer = await crypto.subtle.exportKey('spki', this.keyPair.publicKey);
    return this.arrayBufferToBase64(publicKeyBuffer);
  }

  /**
   * 导入对方的公钥并生成共享密钥
   */
  async deriveSharedKey(peerPublicKeyBase64: string, sessionId: string): Promise<string | null> {
    if (!this.keyPair) {
      console.error('[E2EE] No key pair available');
      return null;
    }

    try {
      // 导入对方公钥
      const peerPublicKeyBuffer = this.base64ToArrayBuffer(peerPublicKeyBase64);
      const peerPublicKey = await crypto.subtle.importKey(
        'spki',
        peerPublicKeyBuffer,
        {
          name: E2EE_CONFIG.KEY_ALGORITHM,
          namedCurve: E2EE_CONFIG.NAMED_CURVE,
        },
        false,
        []
      );

      // 使用 ECDH 生成共享密钥
      const sharedBits = await crypto.subtle.deriveBits(
        {
          name: E2EE_CONFIG.KEY_ALGORITHM,
          public: peerPublicKey,
        },
        this.keyPair.privateKey,
        256
      );

      // 生成 AES-GCM 密钥
      const sharedKey = await crypto.subtle.importKey(
        'raw',
        sharedBits,
        {
          name: E2EE_CONFIG.SYMMETRIC_ALGORITHM,
          length: E2EE_CONFIG.KEY_LENGTH,
        },
        true,
        ['encrypt', 'decrypt']
      );

      // 缓存会话密钥
      this.sessionKeys.set(sessionId, sharedKey);

      return this.arrayBufferToBase64(sharedBits);
    } catch (error) {
      console.error('[E2EE] Derive shared key failed:', error);
      return null;
    }
  }

  /**
   * 加密消息
   */
  async encryptMessage(
    plaintext: string,
    sessionId: string,
    msgId: string
  ): Promise<EncryptedMessage | null> {
    if (!this.keyPair) {
      console.error('[E2EE] No key pair available');
      return null;
    }

    let sharedKey = this.sessionKeys.get(sessionId);
    if (!sharedKey) {
      console.error('[E2EE] No shared key for session:', sessionId);
      return null;
    }

    try {
      // 生成随机 IV
      const iv = crypto.getRandomValues(new Uint8Array(E2EE_CONFIG.IV_LENGTH));

      // 编码消息
      const encoder = new TextEncoder();
      const data = encoder.encode(plaintext);

      // 加密
      const encryptedBuffer = await crypto.subtle.encrypt(
        {
          name: E2EE_CONFIG.SYMMETRIC_ALGORITHM,
          iv,
          tagLength: E2EE_CONFIG.TAG_LENGTH,
        },
        sharedKey,
        data
      );

      // 导出公钥
      const publicKeyBuffer = await crypto.subtle.exportKey('spki', this.keyPair.publicKey);
      const publicKeyBase64 = this.arrayBufferToBase64(publicKeyBuffer);

      return {
        msgId,
        encryptedData: this.arrayBufferToBase64(encryptedBuffer),
        iv: this.arrayBufferToBase64(iv),
        senderPublicKey: publicKeyBase64,
        type: 'E2EE',
      };
    } catch (error) {
      console.error('[E2EE] Encrypt message failed:', error);
      return null;
    }
  }

  /**
   * 解密消息
   */
  async decryptMessage(
    encryptedData: string,
    iv: string,
    senderPublicKeyBase64: string,
    sessionId: string,
    msgId: string
  ): Promise<string | null> {
    // 尝试使用已缓存的会话密钥
    let sharedKey = this.sessionKeys.get(sessionId);

    // 如果没有缓存的密钥，尝试生成
    if (!sharedKey && senderPublicKeyBase64) {
      await this.deriveSharedKey(senderPublicKeyBase64, sessionId);
      sharedKey = this.sessionKeys.get(sessionId);
    }

    if (!sharedKey) {
      console.error('[E2EE] No shared key available for decryption');
      return null;
    }

    try {
      // 解码加密数据
      const encryptedBuffer = this.base64ToArrayBuffer(encryptedData);
      const ivBuffer = this.base64ToArrayBuffer(iv);

      // 解密
      const decryptedBuffer = await crypto.subtle.decrypt(
        {
          name: E2EE_CONFIG.SYMMETRIC_ALGORITHM,
          iv: ivBuffer,
          tagLength: E2EE_CONFIG.TAG_LENGTH,
        },
        sharedKey,
        encryptedBuffer
      );

      // 解码消息
      const decoder = new TextDecoder();
      return decoder.decode(decryptedBuffer);
    } catch (error) {
      console.error('[E2EE] Decrypt message failed:', error);
      return null;
    }
  }

  /**
   * 检查是否启用加密
   */
  isEnabled(): boolean {
    return localStg.get<boolean>('im_e2ee_enabled') ?? false;
  }

  /**
   * 启用加密
   */
  enable(): void {
    localStg.set('im_e2ee_enabled', true);
  }

  /**
   * 禁用加密
   */
  disable(): void {
    localStg.set('im_e2ee_enabled', false);
    this.sessionKeys.clear();
  }

  /**
   * 清除所有密钥数据
   */
  clearKeys(): void {
    this.keyPair = null;
    this.sessionKeys.clear();
    localStg.remove(this.PRIVATE_KEY_STORAGE);
    localStg.remove(this.PUBLIC_KEY_STORAGE);
    localStg.remove('im_e2ee_enabled');
  }

  /**
   * ArrayBuffer 转Base64
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * Base64 转ArrayBuffer
   */
  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
}

// 导出单例
export const imEncryption = new ImEncryptionService();

// 导出类型
export type { EncryptedMessage, encryptionKeyInfo, SessionKeyInfo };
