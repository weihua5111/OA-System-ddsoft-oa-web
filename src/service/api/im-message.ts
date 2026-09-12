/**
 * IM 消息/会话轻量 API（/fe/im/message|session）
 * @author chenweihua
 */
import { request } from '@/service/request';

/**
 * 发送消息
 * V2：POST /fe/im/message/send
 * 参数修复：V2 是 @RequestBody SendMessageCommand（JSON），不再支持 multipart 直传文件；
 * 文件需先上传拿到 fileUrl，再以 fileName/fileSize/fileUrl 字段随消息提交。
 */
export function sendMsg(data: {
  content: string;
  contentType?: string;
  toUserId?: string;
  type?: string;
  msgId?: string;
  file?: File;
  fileName?: string;
  fileSize?: number;
  fileUrl?: string;
}) {
  return request<any>({
    url: '/fe/im/message/send',
    method: 'post',
    data: {
      toUserId: data.toUserId,
      content: data.content,
      contentType: data.contentType || 'TEXT',
      type: data.type || 'friend',
      cid: data.msgId,
      msgId: data.msgId,
      fileName: data.fileName,
      fileSize: data.fileSize,
      fileUrl: data.fileUrl
    }
  });
}

/**
 * 撤回消息
 * V2：POST /fe/im/message/withdraw {msgId}
 */
export function recallMessage(params: { msgId: string }) {
  return request<any>({
    url: '/fe/im/message/withdraw',
    method: 'post',
    data: { msgId: params.msgId }
  });
}

/**
 * 标记消息已读
 * V2：POST /fe/im/message/read {fromUserId, type}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'fromUserId' is not present。
 */
export function markAsRead(params: { fromUserId: string; type?: string }) {
  return request<any>({
    url: '/fe/im/message/read',
    method: 'post',
    params: { fromUserId: params.fromUserId, type: params.type || 'friend' }
  });
}

/**
 * 删除会话
 * V2：DELETE /fe/im/session/delete?toUserId&type
 */
export function deleteSession(params: { toUserId: string; type?: string }) {
  return request<any>({
    url: '/fe/im/session/delete',
    method: 'delete',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/**
 * 置顶/取消置顶会话
 * V2：置顶 POST /fe/im/session/pin；取消 DELETE /fe/im/session/unpin
 */
export function setSessionTop(params: { toUserId: string; isTop: boolean; type?: string }) {
  const type = params.type || 'friend';
  if (params.isTop) {
    return request<any>({
      url: '/fe/im/session/pin',
      method: 'post',
      data: { toUserId: params.toUserId, type }
    });
  }
  return request<any>({
    url: '/fe/im/session/unpin',
    method: 'delete',
    params: { toUserId: params.toUserId, type }
  });
}

/**
 * 转发消息（标准实现：向目标会话重发，带 msgSourceType=2）
 * V2 无独立 forward 端点，语义等同 send + 转发来源标记。
 */
export function forwardMessage(data: {
  toUserId: string;
  msgId: string;
  content?: string;
  contentType?: string;
  type?: string;
}) {
  return request<any>({
    url: '/fe/im/message/send',
    method: 'post',
    data: {
      toUserId: data.toUserId,
      content: data.content || '',
      contentType: data.contentType || 'TEXT',
      type: data.type || 'friend',
      msgSourceType: 2
    }
  });
}

/**
 * P0-1: 消息状态ACK
 * POST /im/message/ack
 */
export function messageAck(data: {
  msgId: string;
  userId: string;
  status: string;
  timestamp: number;
  traceId?: string;
}) {
  return request<any>({
    url: '/im/message/ack',
    method: 'post',
    data
  });
}

/**
 * P0-1: 撤回消息（新版）
 * POST /im/message/withdraw
 */
export function withdrawMessage(data: { msgId: string; userId: number; reason?: string }) {
  return request<any>({
    url: '/im/message/withdraw',
    method: 'post',
    data
  });
}

/**
 * P0-1: 检查消息是否可以撤回
 * GET /im/message/withdraw/check
 */
export function checkWithdraw(params: { msgId: string; userId: number }) {
  return request<boolean>({
    url: '/im/message/withdraw/check',
    method: 'get',
    params
  });
}

/**
 * P0-1: 检查消息是否已被撤回
 * GET /im/message/withdraw/status
 */
export function isWithdrawn(params: { msgId: string }) {
  return request<boolean>({
    url: '/im/message/withdraw/status',
    method: 'get',
    params
  });
}

/**
 * P0-1: 标记消息为已读（新版）
 * POST /im/message/read
 */
export function markMessageAsRead(data: { msgId: string; userId: number; deviceId?: string }) {
  return request<any>({
    url: '/im/message/read',
    method: 'post',
    data
  });
}

/**
 * P0-1: 批量标记消息为已读
 * POST /im/message/read/batch
 */
export function batchMarkAsRead(
  data: Array<{
    msgId: string;
    userId: number;
    deviceId?: string;
  }>
) {
  return request<number>({
    url: '/im/message/read/batch',
    method: 'post',
    data
  });
}

/**
 * P0-1: 获取消息的已读用户列表
 * GET /im/message/read/users
 */
export function getReadUserIds(params: { msgId: string }) {
  return request<number[]>({
    url: '/im/message/read/users',
    method: 'get',
    params
  });
}

/**
 * P0-1: 获取消息的已读数量
 * GET /im/message/read/count
 */
export function getReadCount(params: { msgId: string }) {
  return request<number>({
    url: '/im/message/read/count',
    method: 'get',
    params
  });
}

/**
 * P0-1: 检查用户是否已读消息
 * GET /im/message/read/check
 */
export function isReadByUser(params: { msgId: string; userId: number }) {
  return request<boolean>({
    url: '/im/message/read/check',
    method: 'get',
    params
  });
}

/**
 * P0-1: 获取会话的已读统计信息
 * GET /im/message/read/statistics
 */
export function getSessionReadStatistics(params: { sessionId: string }) {
  return request<Record<string, number>>({
    url: '/im/message/read/statistics',
    method: 'get',
    params
  });
}

/**
 * P0-2: 获取离线消息
 * GET /fe/im/message/offline
 */
export function getOfflineMessages() {
  return request<Array<Record<string, string>>>({
    url: '/fe/im/message/offline',
    method: 'get'
  });
}
