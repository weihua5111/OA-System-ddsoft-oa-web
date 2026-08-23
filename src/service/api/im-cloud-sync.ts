/**
 * FlowEngine IM 云同步与加密 API
 * @author chenweihua
 * @version 1.0.0
 */

import { request } from '@/service/request';
// 20260807-死代码清理：原 `import type { Message } from '../views/im/types/im'` 路径不存在（src/service/views/... 无此目录）
// 且本文件未使用该类型，属于迁移过程中的残留引用，予以移除。

/** 公钥信息 */
export interface PublicKeyInfo {
  userId: string;
  publicKey: string;
  status: number;
  isActive: boolean;
}

/** 同步请求 */
export interface SyncRequest {
  userId: string;
  deviceId: string;
  sessionId?: string;
  sessionType?: 'friend' | 'group';
  lastMsgId?: string;
  uploadMessages?: SyncMessage[];
}

/** 同步消息 */
export interface SyncMessage {
  msgId: string;
  fromId: string;
  toUserId: string;
  msgSourceId: string;
  type: 'friend' | 'group';
  content: string;
  contentType: string;
  timestamp: number;
  readState: number;
  msgReceiveType: number;
  msgSourceType: number;
  isWithdraw: string;
  encryptionType?: 'NORMAL' | 'E2EE';
  encryptedData?: string;
  iv?: string;
  senderPublicKey?: string;
}

/** 同步响应 */
export interface SyncResponse {
  syncStatus: 'success' | 'failed';
  downloadMessages: SyncMessage[];
  uploadedCount: number;
  downloadedCount: number;
  lastMsgId: string;
  syncTime: number;
  errorMessage?: string;
}

/** 同步会话信息 */
export interface SyncSession {
  sessionId: string;
  sessionType: 'friend' | 'group';
  lastSyncTime: number;
  syncStatus: string;
  uploadedCount: number;
  downloadedCount: number;
}

/**
 * 上传用户公钥
 * 20260807-迁移到 V2：/im/cloud-sync/public-key → POST /fe/im/cloudSync/publicKey
 */
export async function uploadPublicKey(publicKey: string, userId: string) {
  // 20260807-修复调用方式：本项目的 request 是 createFlatRequest 生成的「只接收配置对象」的函数，
  // 没有 .post/.get/.delete 方法，原写法 request.post(...) 运行时必然抛 TypeError。
  return request<PublicKeyInfo>({
    url: '/fe/im/cloudSync/publicKey',
    method: 'post',
    data: { userId, publicKey, status: 1, isActive: true },
  });
}

/**
 * 获取用户公钥
 * 20260807-迁移到 V2：/im/cloud-sync/public-key/{userId} → GET /fe/im/cloudSync/publicKey?userId
 * 参数修复：V2 用 query 传 userId，不再是路径变量。
 */
export async function getPublicKey(userId: string) {
  try {
    return await request<PublicKeyInfo>({
      url: '/fe/im/cloudSync/publicKey',
      method: 'get',
      params: { userId },
    });
  } catch {
    return null;
  }
}

/**
 * 批量获取用户公钥
 * 20260807-迁移到 V2：/im/cloud-sync/public-keys → POST /fe/im/cloudSync/publicKeys
 */
export async function getPublicKeys(userIds: string[]) {
  try {
    return await request<PublicKeyInfo[]>({
      url: '/fe/im/cloudSync/publicKeys',
      method: 'post',
      data: userIds,
    });
  } catch {
    return [];
  }
}

/**
 * 执行云同步
 * 20260807-迁移到 V2：/im/cloud-sync/sync → POST /fe/im/cloudSync/sync
 * 20260807-修复变量遮蔽：原参数名 request 覆盖了模块内的 request 实例，导致 request.post 实际调用到入参上，
 * 这里把参数改名为 data。
 */
export async function syncMessages(data: SyncRequest) {
  return request<SyncResponse>({
    url: '/fe/im/cloudSync/sync',
    method: 'post',
    data,
  });
}

/**
 * 获取同步会话列表
 * 20260807-迁移到 V2：/im/cloud-sync/sessions/{userId} → GET /fe/im/cloudSync/sessions
 * 参数修复：V2 按当前登录用户返回，userId 改为 query 传递以兼容原调用方签名。
 */
export async function getSyncSessions(userId: string) {
  try {
    return await request<SyncSession[]>({
      url: '/fe/im/cloudSync/sessions',
      method: 'get',
      params: { userId },
    });
  } catch {
    return [];
  }
}

/**
 * 删除同步设备
 * 20260807-新增对接 V2：DELETE /fe/im/cloudSync/delete?deviceId
 */
export async function deleteSyncDevice(deviceId: string) {
  return request<void>({
    url: '/fe/im/cloudSync/delete',
    method: 'delete',
    params: { deviceId },
  });
}
