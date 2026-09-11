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
