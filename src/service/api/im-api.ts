/**
 * IM 会话/消息/群等 V2 API（/fe/im/*）
 * @author chenweihua
 */
import { request } from '@/service/request';

/**
 * 获取会话列表
 * V2：GET /fe/im/session/list
 * V2 接口不接收 type 参数（后端按当前登录用户返回全部会话），保留入参仅为兼容旧调用方。
 */
export function getMsgList(_params?: { type?: string }) {
  return request({
    url: '/fe/im/session/list',
    method: 'get'
  });
}

/**
 * 获取会话列表（新接口 - 持久化版本）
 * 20260515-陈伟华-新增：从后端加载持久化的会话列表
 */
export function getSessionList() {
  return request({
    url: '/fe/im/session/list',
    method: 'get'
  });
}

// 历史消息统一走 fetchChatHistoryCompat（已迁移到 GET /fe/im/message/history），故删除该重复包装函数。

/** 发送消息载荷（后端 SendMessageCommand 的 camelCase 镜像） */
export interface SendMsgPayload {
  content: string;
  contentType?: string;
  toUserId?: string;
  type?: string;
  msgId?: string;
  file?: File;
  replyInfo?: any;
  replyMsgId?: string;
  replyContent?: string;
  fromId?: string;
  clientMsgId?: string;
  cid?: string;
  fileName?: string;
  fileSize?: number;
  fileUrl?: string;
  /** 语音/视频时长（秒） */
  duration?: number;
  /** 被@的用户 ID 列表（仅群聊有效，后端会过滤非群成员） */
  atUserIds?: string[];
  /** @所有人（仅群主/管理员可用，否则后端返回业务失败） */
  atAll?: boolean;
}

/**
 * 附件 / 时长 / 提及这类可选字段「有值才发」。
 * 尤其 atUserIds：空数组发出去会让后端把「没有提及」当成一次提及解析。
 */
function appendOptionalSendFields(body: Record<string, any>, data: SendMsgPayload) {
  if (data.fileName) body.fileName = data.fileName;
  if (data.fileSize !== undefined) body.fileSize = data.fileSize;
  if (data.fileUrl) body.fileUrl = data.fileUrl;
  if (Number(data.duration) > 0) body.duration = Number(data.duration);
  if (data.atUserIds?.length) body.atUserIds = data.atUserIds;
  if (data.atAll === true) body.atAll = true;
}

/**
 * 发送消息
 * V2：POST /fe/im/message/send
 * 字段：{fromId,toUserId,content,contentType,type,clientMsgId|cid,msgId,replyMsgId,replyContent,replyInfo,fileName,fileSize,fileUrl}
 */
export function sendMsg(data: SendMsgPayload) {
  const replyMsgId = data.replyMsgId || data.replyInfo?.msgId || data.replyInfo?.cid || undefined;
  const replyContent = data.replyContent || data.replyInfo?.content || undefined;
  const body: Record<string, any> = {
    fromId: data.fromId,
    toUserId: data.toUserId,
    content: data.content,
    contentType: data.contentType || 'TEXT',
    type: data.type || 'friend',
    clientMsgId: data.clientMsgId || data.cid || data.msgId,
    msgId: data.msgId,
    replyMsgId,
    replyContent,
    replyInfo: data.replyInfo
  };
  appendOptionalSendFields(body, data);

  return request({
    url: '/fe/im/message/send',
    method: 'post',
    data: body
  });
}

/**
 * 删除会话
 * V2：DELETE /fe/im/session/delete?toUserId&type
 * 参数修复：V2 新增 type（friend/group），后端默认 friend。
 */
export function delMsg(params: { toUserId: string; type?: string }) {
  return request({
    url: '/fe/im/session/delete',
    method: 'delete',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/**
 * 添加会话（点击联系人发起聊天时获取对方资料）
 * 20260807-迁移到 V2：后端 V2 无 /fe/im/session/add 之类的建会话接口，
 * 会话由首次发送消息时后端自动创建，因此这里改为 GET /fe/im/session/userInfo?userId
 * 拉取对方资料（toUserName/toUserPhoto/toUserSex），由前端先在本地构造会话占位。
 * 不伪造后端不存在的建会话接口。
 */
export function addMsg(data: { toUserId: string; type?: string }) {
  return request({
    url: '/fe/im/session/userInfo',
    method: 'get',
    params: { userId: data.toUserId }
  });
}

/**
 * 消息置顶
 * V2：POST /fe/im/session/pin {toUserId, type}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'toUserId' is not present。
 */
export function setMsgTop(params: { toUserId: string; type?: string }) {
  return request({
    url: '/fe/im/session/pin',
    method: 'post',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/**
 * 取消置顶
 * V2：DELETE /fe/im/session/unpin?toUserId&type
 */
export function cancelMsgTop(params: { toUserId: string; type?: string }) {
  return request({
    url: '/fe/im/session/unpin',
    method: 'delete',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/**
 * 设置免打扰
 * V2：POST /fe/im/session/notDisturb
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 参数修复：V2 的 notDisturb 是字符串 '1'/'0'（不是 boolean），这里统一把入参 isDisturb 转成字符串。
 */
export function setNotDisturb(params: { toUserId: string; isDisturb?: boolean; type?: string }) {
  return request({
    url: '/fe/im/session/notDisturb',
    method: 'post',
    params: {
      toUserId: params.toUserId,
      notDisturb: params.isDisturb ? '1' : '0',
      type: params.type || 'friend'
    }
  });
}

/**
 * 设置已读（清除未读）
 * V2：POST /fe/im/session/clearUnread {toUserId, type}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'toUserId' is not present。
 * 参数修复：V2 语义为"清除未读"（badge = 0），与前端【标记已读】对应，故 badge 入参仅保留兼容不再下发。
 */
export function setUnread(params: { toUserId: string; badge?: number; type?: string }) {
  return request({
    url: '/fe/im/session/clearUnread',
    method: 'post',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/**
 * 标记消息已读（触发已读回执）
 * 20260902-新增：/fe/im/session/clearUnread 只清会话未读数，不会把 im_message.is_read 置 1，
 * 也不会向对方推送已读回执。这里单独对接 /fe/im/message/read，由后端 markAsRead
 * 落库 is_read + 主动 push msg_state 给发送方，打通「已读回执」链路。
 * 后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 *
 * 20261204-chenweihua：新增 msgIds。带上它表示「可视即已读」——只把真正出现在聊天可视区域
 * 的消息标为已读，后端按 msgId 精确置读并返回会话剩余未读数；不带则是会话级全标已读。
 */
export function markMessageRead(params: { fromUserId: string; type?: string; msgIds?: string[] }) {
  const msgIds = params.msgIds?.filter(Boolean) || [];
  return request({
    url: '/fe/im/message/read',
    method: 'post',
    params: {
      fromUserId: params.fromUserId,
      type: params.type || 'friend',
      ...(msgIds.length ? { msgIds: msgIds.join(',') } : {})
    }
  });
}

/**
 * 将会话标记为未读
 * 20260808-新增：用于"右键【标为未读】"持久化场景。
 * 原 setUnread 仅清除未读，无法满足该需求；后端新增 POST /fe/im/session/markUnread 接口，
 * 通过 unread_count 字段持久化状态，刷新后 /fe/im/session/list 重新返回即可保持红点。
 */
export function markSessionUnread(params: { toUserId: string; badge?: number; type?: string }) {
  return request({
    url: '/fe/im/session/markUnread',
    method: 'post',
    params: {
      toUserId: params.toUserId,
      type: params.type || 'friend',
      // 防御性下限：未读数 <= 0 失去"标为未读"语义，后端也会兜底为 1
      badge: params.badge && params.badge > 0 ? params.badge : 1
    }
  });
}

/**
 * 批量获取用户资料（合并转发预热发送者名称）
 * V2：GET /fe/im/session/usersInfo?ids=1,2,3
 */
export function fetchUsersInfo(ids: Array<string | number>) {
  const cleaned = (ids || [])
    .map(String)
    .map(s => s.trim())
    .filter(Boolean);
  if (!cleaned.length) {
    return Promise.resolve({ data: {} as Record<string, any>, error: null });
  }
  return request<Record<string, any>>({
    url: '/fe/im/session/usersInfo',
    method: 'get',
    params: { ids: cleaned.join(',') }
  });
}

/**
 * 清空会话聊天记录
 * V2：DELETE /fe/im/session/delete?toUserId&type
 * 20260901-修复：session/delete 实际删除的是会话本身（连同会话一并清空），不是用户要的"只清空消息、保留会话"。
 * 改为对接后端新增的 /fe/im/message/clear?toUserId&type，对标微信/企微的"清空聊天记录"语义。
 */
export function clearChatHistory(params: { toUserId: string; type?: string }) {
  return request({
    url: '/fe/im/message/clear',
    method: 'post',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/** IM 模块标识（对应 FileStorageUtils.MODULE_IM，存储 {basePath}/im/{yyyy-MM}/） */
export const IM_UPLOAD_MODULE = 'im';

/**
 * 20260901-上传 IM 文件（图片/文件/视频/语音），返回 {url,name,size}。
 *
 * <p><b>统一上传约定</b>（见《docs/20260812-统一附件上传使用指南.md》）：
 * 全系统上传统一走 {@code POST /admin/file_upload/direct}，复用
 * {@code uploadFile(file, module)}（src/service/api/system/personal-setting.ts）。
 * 这里不再各自拼 FormData 调后端 /fe/im/message/upload，而是委托统一上传入口、
 * 指定模块标识 {@code im}，并把统一返回的 {@code fileHref}（相对路径，如 /im/2026-09/xxx.png）
 * 映射成 IM 消息所需的 {@code url}。</p>
 */
export async function uploadImFile(file: File) {
  const { uploadFile } = await import('@/service/api/system/personal-setting');
  const uploaded = await uploadFile(file, IM_UPLOAD_MODULE);
  const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  // uploadFile 已把 {data:[...]} 归一到 FileInfo（{fileName,fileSize,fileType,fileHref}）；
  // 保持与旧 {url,name,size} 契约一致，方便 store 无感复用。
  if (fileInfo && (fileInfo as any).fileHref) {
    return {
      url: (fileInfo as any).fileHref as string,
      name: (fileInfo as any).fileName ?? file.name,
      size: Number((fileInfo as any).fileSize) || 0
    };
  }
  // 兼容旧通道返回（极端兜底，正常走统一上传不会到这里）
  const raw = (uploaded as any)?.data ?? uploaded;
  if (raw?.url || raw?.fileHref) {
    return { url: raw.url || raw.fileHref, name: raw.name || file.name, size: Number(raw.size) || 0 };
  }
  throw new Error('上传失败：未返回有效文件地址');
}

/**
 * 撤回消息
 * V2：POST /fe/im/message/withdraw {msgId}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'msgId' is not present。
 */
export function recallMessage(params: { msgId: string }) {
  return request({
    url: '/fe/im/message/withdraw',
    method: 'post',
    params: { msgId: params.msgId }
  });
}

// 全局无调用方，且 V2 无对应接口，故删除。

/**
 * 获取群聊列表
 * V2：GET /fe/im/group/list
 * V2 不接收 type 参数，保留入参仅为兼容旧调用方。
 */
export function getGroupChatList(_params?: { type?: string }) {
  return request({
    url: '/fe/im/group/list',
    method: 'get'
  });
}

// 群相关旧包装已删除；统一走 /fe/im/group/* 与 userselector。

/**
 * 解散群聊
 * 已对接 V2 接口，保持不变
 */
export function disbandGroup(params: { groupId: string }) {
  return request({
    url: '/fe/im/group/disband',
    method: 'delete',
    params: { groupId: params.groupId }
  });
}

/**
 * 获取 IM 用户详情（不受数据权限限制）
 */
export function getIMUserInfo(userId: string) {
  return request<any>({
    url: '/fe/im/session/userInfo',
    method: 'get',
    params: { userId }
  });
}

/**
 * 搜索消息
 */
export interface MessageSearchRequest {
  keyword: string;
  sessionId?: string;
  sessionType?: string;
  contentTypes?: string[];
  searchType?: 'all' | 'session';
  startTime?: number;
  endTime?: number;
  pageNum?: number;
  pageSize?: number;
}

export interface MessageSearchResult {
  msgId: string;
  sessionId: string;
  sessionType: string;
  fromId: string;
  fromName: string;
  toUserId: string;
  toUserName: string;
  groupId: string;
  groupName: string;
  content: string;
  contentType: string;
  timestamp: number;
  highlightedContent: string;
  attachmentUrl: string;
  attachmentName: string;
}

export interface MessageSearchResponse {
  keyword: string;
  searchType: string;
  totalCount: number;
  currentCount: number;
  totalPages: number;
  pageNum: number;
  pageSize: number;
  results: MessageSearchResult[];
  searchDuration: number;
  suggestions: string[];
}

export function searchMessages(data: MessageSearchRequest) {
  return request<MessageSearchResponse>({
    url: '/fe/im/search/message',
    method: 'post',
    data
  });
}

/**
 * 获取搜索历史
 */
export function getSearchHistory(limit: number = 20) {
  return request({
    url: '/fe/im/search/history',
    method: 'get',
    params: { limit }
  });
}

/**
 * 获取热门搜索
 */
export function getHotSearches(limit: number = 10) {
  return request({
    url: '/fe/im/search/hot',
    method: 'get',
    params: { limit }
  });
}

// 前端持久化配置 API

/**
 * 获取IM前端持久化配置
 * V2 刻意省略：暂无服务端持久化配置接口，返回空由调用方兜底。
 */
export function getPersistConfig() {
  return Promise.resolve({ data: null as unknown as any, error: null });
}

/**
 * 获取持久化调试信息
 * V2 刻意省略：同上，V2 暂无对应接口，返回空。
 */
export function getPersistDebugInfo() {
  return Promise.resolve({ data: null as unknown as any, error: null });
}

// 消息收藏相关 API（P1-6：/fe/im/favorite）

/** 添加消息收藏 */
export function addFavorite(params: { msgId: string }) {
  return request({
    url: '/fe/im/favorite/add',
    method: 'post',
    data: params
  });
}

/** 取消消息收藏（id 或 msgId，query） */
export function removeFavorite(params: { id?: string; msgId?: string }) {
  return request({
    url: '/fe/im/favorite/remove',
    method: 'post',
    params: {
      ...(params.id ? { id: params.id } : {}),
      ...(params.msgId ? { msgId: params.msgId } : {})
    }
  });
}

/** 获取收藏列表 */
export function getFavoriteList(params?: { page?: number; pageSize?: number }) {
  return request({
    url: '/fe/im/favorite/list',
    method: 'get',
    params
  });
}

/** 检查是否已收藏 */
export function checkFavorite(msgId: string) {
  return request<boolean>({
    url: '/fe/im/favorite/check',
    method: 'get',
    params: { msgId }
  });
}

/**
 * IM 推送/连接全量统计（监控产品化）
 * GET /fe/im/push/stats/all
 */
export function fetchImPushStatsAll() {
  return request<Record<string, any>>({
    url: '/fe/im/push/stats/all',
    method: 'get'
  });
}
