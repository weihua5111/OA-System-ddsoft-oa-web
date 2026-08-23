/**
 * IM 消息发送 API
 * 20260807-IM V2 迁移：全部由 /admin/mmLayIMData/* 迁移到 /fe/im/message/* 与 /fe/im/session/*。
 * @author chenweihua
 */
import { request } from '@/service/request';

/**
 * 发送消息
 * 20260807-迁移到 V2：/admin/mmLayIMData/message/send → POST /fe/im/message/send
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
      fileUrl: data.fileUrl,
    },
  });
}

/**
 * 撤回消息
 * 20260807-迁移到 V2：/admin/mmLayIMData/withdrawData(GET) → POST /fe/im/message/withdraw {msgId}
 */
export function recallMessage(params: { msgId: string }) {
  return request<any>({
    url: '/fe/im/message/withdraw',
    method: 'post',
    data: { msgId: params.msgId },
  });
}

/**
 * 标记消息已读
 * 20260807-迁移到 V2：/admin/mmLayIMData/setRead(PUT) → POST /fe/im/message/read {fromUserId, type}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'fromUserId' is not present。
 */
export function markAsRead(params: { fromUserId: string; type?: string }) {
  return request<any>({
    url: '/fe/im/message/read',
    method: 'post',
    params: { fromUserId: params.fromUserId, type: params.type || 'friend' },
  });
}

/**
 * 删除会话
 * 20260807-迁移到 V2：/admin/mmLayIMData/deleteLayimUser(GET) → DELETE /fe/im/session/delete?toUserId&type
 */
export function deleteSession(params: { toUserId: string; type?: string }) {
  return request<any>({
    url: '/fe/im/session/delete',
    method: 'delete',
    params: { toUserId: params.toUserId, type: params.type || 'friend' },
  });
}

/**
 * 置顶/取消置顶会话
 * 20260807-迁移到 V2：/admin/mmLayIMData/addTopping(GET) →
 * 置顶 POST /fe/im/session/pin {toUserId,type}；取消置顶 DELETE /fe/im/session/unpin?toUserId&type。
 * 参数修复：旧接口只有"置顶"一个入口靠 isTop 区分，V2 拆成 pin/unpin 两个端点。
 */
export function setSessionTop(params: { toUserId: string; isTop: boolean; type?: string }) {
  const type = params.type || 'friend';
  if (params.isTop) {
    return request<any>({
      url: '/fe/im/session/pin',
      method: 'post',
      data: { toUserId: params.toUserId, type },
    });
  }
  return request<any>({
    url: '/fe/im/session/unpin',
    method: 'delete',
    params: { toUserId: params.toUserId, type },
  });
}

/**
 * 转发消息
 * TODO(后端待补)：V2 /fe/im/message/* 无 forward 接口，原 /admin/mmLayIMData/forwardMessage 也从未实现。
 * 20260807-不伪造后端接口：这里改为按"转发即向目标会话重新发送一条消息"实现，
 * 调用方需自行带上被转发消息的 content/contentType 等内容。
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
      msgSourceType: 2,
    },
  });
}
