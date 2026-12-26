/**
 * FlowEngine IM 端到端加密服务
 * 基于 ECDH 密钥交换 + AES-GCM 对称加密
 *
 * 依赖：dexie（IndexedDB 封装，仓内既有依赖）
 * 被依赖：composables/useImSecurity.ts
 * 约束：私钥以 extractable=false 的 CryptoKey 存 IndexedDB——XSS 只能调用解密
 *       oracle，拿不走密钥材料；公钥可公开。禁止把私钥导出成 base64 落 localStorage。
 *
 * 20261112-chenweihua：原实现把 pkcs8 私钥 base64 存 localStorage（审计 M2），
 * 任何 XSS 可提取私钥解密全部 E2EE 消息。改为不可导出 CryptoKey + IndexedDB；
 * 存量 localStorage 密钥一次性迁移后删除，保证旧消息仍可解密。
 */

import Dexie from 'dexie';
import type { Table } from 'dexie';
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
  TAG_LENGTH: 128
} as const;

/** 加密密钥信息（对外只暴露公钥） */
export interface encryptionKeyInfo {
  /** 用户ID */
  userId: string;
  /** 公钥 (Base64) */
  publicKey: string;
  /** @deprecated 仅兼容旧调用方签名，新实现不再返回私钥材料 */
  privateKey?: string;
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
  /** 最后更新时间 */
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

/** IndexedDB 持久化记录：CryptoKey 可结构化克隆，私钥句柄不可导出 */
interface StoredKeyRecord {
  userId: string;
  publicKey: string;
  privateKey: CryptoKey;
  createdAt: number;
}

class ImE2eeDb extends Dexie {
  keys!: Table<StoredKeyRecord, string>;

  constructor() {
    super('im-e2ee-keys');
    this.version(1).stores({ keys: 'userId' });
  }
}

/**
 * ArrayBuffer / Uint8Array 转 Base64（纯函数，不依赖实例状态，故置于类外）
 */
function arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * IM 端到端加密服务 */
class ImEncryptionService {
  /** 当前用户密钥对 */
  private keyPair: CryptoKeyPair | null = null;

  /** 会话密钥缓存 */
  private sessionKeys: Map<string, CryptoKey> = new Map();

  /** 旧版 localStorage 私钥键（仅迁移与清理用） */
  private readonly LEGACY_PRIVATE_KEY_STORAGE = 'im_e2ee_private_key';

  /** 旧版 localStorage 公钥键（仅迁移与清理用） */
  private readonly LEGACY_PUBLIC_KEY_STORAGE = 'im_e2ee_public_key';

  private db = new ImE2eeDb();

  /**
   * 初始化加密服务
   */
  async initialize(userId: string): Promise<encryptionKeyInfo | null> {
    try {
      const record = await this.db.keys.get(userId);
      if (record) {
        this.keyPair = {
          publicKey: await this.importPublicKey(record.publicKey),
          privateKey: record.privateKey
        };
        return { userId, publicKey: record.publicKey, createdAt: record.createdAt };
      }

      // 存量迁移：旧版本把私钥 base64 落 localStorage，导入为不可导出句柄后删除明文副本
      const legacy = this.loadLegacyKeyPair();
      if (legacy) {
        const privateKey = await this.importLegacyPrivateKey(legacy.privateKey);
        const createdAt = Date.now();
        await this.db.keys.put({ userId, publicKey: legacy.publicKey, privateKey, createdAt });
        localStg.remove(this.LEGACY_PRIVATE_KEY_STORAGE);
        localStg.remove(this.LEGACY_PUBLIC_KEY_STORAGE);
        this.keyPair = { publicKey: await this.importPublicKey(legacy.publicKey), privateKey };
        return { userId, publicKey: legacy.publicKey, createdAt };
      }

      // 生成新的密钥对
      const keyInfo = await this.generateKeyPair(userId);
      return keyInfo;
    } catch (error) {
      console.error('[E2EE] Initialize failed:', error instanceof Error ? error.message : error);
      return null;
    }
  }

  /**
   * 生成密钥对(ECDH P-256)
   */
  async generateKeyPair(userId: string): Promise<encryptionKeyInfo> {
    // generateKey 的 extractable 同时作用于公私钥；公钥需要导出分发，
    // 故先生成可导出对，导出后立即把私钥重导入为不可导出句柄，明文副本不落盘
    const generated = await crypto.subtle.generateKey(
      {
        name: E2EE_CONFIG.KEY_ALGORITHM,
        namedCurve: E2EE_CONFIG.NAMED_CURVE
      },
      true,
      ['deriveBits', 'deriveKey']
    );

    const publicKeyBuffer = await crypto.subtle.exportKey('spki', generated.publicKey);
    const publicKey = arrayBufferToBase64(publicKeyBuffer);

    const privateKeyBuffer = await crypto.subtle.exportKey('pkcs8', generated.privateKey);
    const privateKey = await crypto.subtle.importKey(
      'pkcs8',
      privateKeyBuffer,
      { name: E2EE_CONFIG.KEY_ALGORITHM, namedCurve: E2EE_CONFIG.NAMED_CURVE },
      false,
      ['deriveBits', 'deriveKey']
    );

    const createdAt = Date.now();
    await this.db.keys.put({ userId, publicKey, privateKey, createdAt });
    this.keyPair = { publicKey: generated.publicKey, privateKey };

    return { userId, publicKey, createdAt };
  }

  /** 导入公钥（spki base64 → CryptoKey） */
  private async importPublicKey(publicKeyBase64: string): Promise<CryptoKey> {
    return crypto.subtle.importKey(
      'spki',
      this.base64ToArrayBuffer(publicKeyBase64),
      { name: E2EE_CONFIG.KEY_ALGORITHM, namedCurve: E2EE_CONFIG.NAMED_CURVE },
      true,
      []
    );
  }

  /** 旧版 base64 私钥 → 不可导出句柄（仅迁移路径） */
  private async importLegacyPrivateKey(privateKeyBase64: string): Promise<CryptoKey> {
    return crypto.subtle.importKey(
      'pkcs8',
      this.base64ToArrayBuffer(privateKeyBase64),
      { name: E2EE_CONFIG.KEY_ALGORITHM, namedCurve: E2EE_CONFIG.NAMED_CURVE },
      false,
      ['deriveBits', 'deriveKey']
    );
  }

  /** 读取旧版 localStorage 密钥（仅迁移用） */
  private loadLegacyKeyPair(): { publicKey: string; privateKey: string } | null {
    const publicKey = localStg.get(this.LEGACY_PUBLIC_KEY_STORAGE);
    const privateKey = localStg.get(this.LEGACY_PRIVATE_KEY_STORAGE);
    if (!publicKey || !privateKey) return null;
    return { publicKey, privateKey };
  }

  /**
   * 获取公钥
   */
  async getPublicKey(): Promise<string | null> {
    if (!this.keyPair) {
      const userId = localStg.get('user_id') || '';
      const record = userId ? await this.db.keys.get(userId) : undefined;
      if (!record) return null;
      this.keyPair = { publicKey: await this.importPublicKey(record.publicKey), privateKey: record.privateKey };
    }

    const publicKeyBuffer = await crypto.subtle.exportKey('spki', this.keyPair.publicKey);
    return arrayBufferToBase64(publicKeyBuffer);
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
          namedCurve: E2EE_CONFIG.NAMED_CURVE
        },
        false,
        []
      );

      // 使用 ECDH 生成共享密钥
      const sharedBits = await crypto.subtle.deriveBits(
        {
          name: E2EE_CONFIG.KEY_ALGORITHM,
          public: peerPublicKey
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
          length: E2EE_CONFIG.KEY_LENGTH
        },
        true,
        ['encrypt', 'decrypt']
      );

      // 缓存会话密钥
      this.sessionKeys.set(sessionId, sharedKey);

      return arrayBufferToBase64(sharedBits);
    } catch (error) {
      console.error('[E2EE] Derive shared key failed:', error);
      return null;
    }
  }

  /**
   * 加密消息
   */
  async encryptMessage(plaintext: string, sessionId: string, msgId: string): Promise<EncryptedMessage | null> {
    if (!this.keyPair) {
      console.error('[E2EE] No key pair available');
      return null;
    }

    const sharedKey = this.sessionKeys.get(sessionId);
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
          tagLength: E2EE_CONFIG.TAG_LENGTH
        },
        sharedKey,
        data
      );

      // 导出公钥
      const publicKeyBuffer = await crypto.subtle.exportKey('spki', this.keyPair.publicKey);
      const publicKeyBase64 = arrayBufferToBase64(publicKeyBuffer);

      return {
        msgId,
        encryptedData: arrayBufferToBase64(encryptedBuffer),
        iv: arrayBufferToBase64(iv),
        senderPublicKey: publicKeyBase64,
        type: 'E2EE'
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
          tagLength: E2EE_CONFIG.TAG_LENGTH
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
    return localStg.get('im_e2ee_enabled') ?? false;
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
  async clearKeys(): Promise<void> {
    this.keyPair = null;
    this.sessionKeys.clear();
    await this.db.keys.clear();
    localStg.remove(this.LEGACY_PRIVATE_KEY_STORAGE);
    localStg.remove(this.LEGACY_PUBLIC_KEY_STORAGE);
    localStg.remove('im_e2ee_enabled');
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

// EncryptedMessage / encryptionKeyInfo / SessionKeyInfo 已在声明处直接 export，
// 此处再 export type 会触发 TS2484 重复导出冲突，故不再重复导出。
