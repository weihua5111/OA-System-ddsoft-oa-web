/**
 * IM 消息/会话轻量 API（/fe/im/message|session）
 * @author chenweihua
 */
import { request } from '@/service/request';
import { uploadFile } from '@/service/api/system/personal-setting';

/**
 * 发送消息请走 `@/service/api/im-api` 的 sendMsg；原样透传载荷用下面的 sendMessageBody。
 * （本文件曾有一份重复的 sendMsg：两份字段集不同、只有 im-api 版被 store 引用，
 * 结果「在另一侧加字段」会静默不生效，故删除其中一份。）
 */

/** 透传发送载荷（views / flush 队列等原样提交） */
export function sendMessageBody(data: Record<string, unknown>) {
  return request<any>({
    url: '/fe/im/message/send',
    method: 'post',
    data
  });
}

/**
 * 撤回消息
 * V2：POST /fe/im/message/withdraw?msgId=
 */
export function recallMessage(params: { msgId: string }) {
  return request<any>({
    url: '/fe/im/message/withdraw',
    method: 'post',
    params: { msgId: params.msgId }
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
 * 「提及我的消息」分页
 * V2：GET /fe/im/message/mention/list?onlyUnread&page&pageSize
 * 返回 MessageMentionPageDTO：{ totalCount, page, pageSize, onlyUnread,
 *   results:[{mentionId, mentionType, readState, mentionTime, sessionId, groupId, chatType, message}] }
 * sessionId/groupId/chatType 是会话定位三件套：群消息的 message.toUserId 恒为空（群 ID 落不进 bigint 列），
 * 点一条「@我」要跳回它所在的会话只能靠这三个字段。
 */
export function getMentionList(params: { onlyUnread?: boolean; page?: number; pageSize?: number } = {}) {
  return request<any>({
    url: '/fe/im/message/mention/list',
    method: 'get',
    params: {
      onlyUnread: params.onlyUnread === true,
      page: params.page || 1,
      pageSize: params.pageSize || 20
    }
  });
}

/**
 * 清零某会话的「有人@我」未读
 * V2：POST /fe/im/message/mention/read?toUserId&type（后端 @RequestParam，幂等）
 */
export function readMention(params: { toUserId: string; type?: string }) {
  return request<any>({
    url: '/fe/im/message/mention/read',
    method: 'post',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/**
 * 删除单条消息
 * V2：DELETE /fe/im/message/delete?msgId
 *
 * 语义（20261106 按后端实现核实，前端文案必须与此一致）：
 * im_message 是「一条消息一行」，后端 deleteById 走 MyBatis-Plus 的 del_flag 逻辑删除，
 * 因此删除对收发双方同时生效且没有恢复接口 —— 不是"只从我这边隐藏"。
 * 权限：发送者、接收者、群成员可删（Controller 注释写的"仅发送者"与实现不符）。
 */
export function deleteImMessage(msgId: string) {
  return request<any>({
    url: '/fe/im/message/delete',
    method: 'delete',
    params: { msgId }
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
 * 检查消息是否可以撤回（与撤回执行同源 /fe）
 * GET /fe/im/message/withdraw/check
 */
export function checkWithdraw(params: { msgId: string; userId?: number | string }) {
  return request<boolean>({
    url: '/fe/im/message/withdraw/check',
    method: 'get',
    params: { msgId: params.msgId }
  });
}

/**
 * P0-2: 获取离线消息
 * GET /fe/im/message/offline
 *
 * 20261121-chenweihua：补 30s 超时 + 静默失败。
 * 与同文件 getChatHistory / getMsgReadInfo 同理 —— 全局默认 10s 是硬编码
 * （packages/axios/src/options.ts 的 TEN_SECONDS，无环境变量入口），而离线消息
 * 走后端 drainQueue（扫队列 + 逐条出队），冷启动或后端抖动时 10s 内回不来就被
 * axios abort，控制台刷「timeout of 10000ms exceeded」。这里只放宽这一个请求，
 * 不动全局 timeout，其余接口的判定时长保持原样。
 * skipGlobalError：这是连接建立后的后台补拉，失败由调用方 fetchOfflineMessages
 * 记进 IM 日志即可，不该弹全局红 toast —— 尤其被限流(429)时弹窗会跟着重连风暴一起刷。
 */
export function getOfflineMessages() {
  return request<Array<Record<string, string>>>({
    url: '/fe/im/message/offline',
    method: 'get',
    timeout: 30000,
    skipGlobalError: true
  });
}

/**
 * 历史消息（游标分页）
 * GET /fe/im/message/history
 */
export function getChatHistory(params: {
  toUserId: string;
  type?: string;
  msgId?: string;
  limit?: number;
  direction?: 'before' | 'after';
}) {
  return request<any[]>({
    url: '/fe/im/message/history',
    method: 'get',
    // 20261022-单独放宽超时到 30s：全局默认是硬编码的 10s
    // （packages/axios/src/options.ts 的 TEN_SECONDS，没有环境变量入口），
    // 而历史消息要按会话做游标翻页、首屏还会并发多个会话，
    // 冷启动时后端 10s 内回不来就被 axios abort，页面上刷一片「请求超时（10s）」。
    // 写法沿用本仓既有惯例（见 service/api/database.ts 的导入接口），只覆盖这一个请求，
    // 不动全局 timeout，其余接口的判定时长保持原样。
    // 20261128-chenweihua：补 skipGlobalError。历史消息是后台补拉/翻页，
    // 失败由调用方 catch 记 imWarn 即可（systemDesign 的 catchUpAfterReconnect
    // 与 getUserChatlog 都已 catch）；若不加，后端不可用窗口内它一次超时就会
    // 弹全局「后台 30s 内未返回响应」（sys_slow_log 中 history 累计 3990 条
    // CLIENT_TIMEOUT 是最大单项），与离线补拉同源同属连接建立后的后台行为。
    timeout: 30000,
    skipGlobalError: true,
    params: {
      toUserId: params.toUserId,
      type: params.type || 'friend',
      msgId: params.msgId,
      limit: params.limit || 20,
      direction: params.direction || 'before'
    }
  });
}

/** 未读消息条数（或未读消息列表，依后端返回） */
export function getUnreadCount() {
  return request<number>({
    url: '/fe/im/message/unread',
    method: 'get'
  });
}

/** 未读消息列表（与 unread count 同路径，视图侧按 Message[] 消费） */
export function getUnreadMessages() {
  return request<any[]>({
    url: '/fe/im/message/unread',
    method: 'get'
  });
}

/**
 * 消息已读详情（批量）
 *
 * 20261022-入参由单条 msgId 改为 msgIds 数组，原因：
 * 后端 GET /fe/im/message/readInfo 的 ids 参数本来就是「逗号分隔的消息 ID 列表」
 * （ImMessageController.getMsgReadInfo，单次上限 MAX_READ_INFO_BATCH = 200，
 * 且返回的是带 msgId 的扁平 ReadRecord[]），前端此前却每条消息各发一次，
 * 一屏 25~30 条自己发的消息就是 25~30 个并发请求，把同域 6 条连接全占满，
 * 反过来把 history 等请求挤到 10s 超时。这里只做「数组 → ids」的拼接，
 * 归位分发由 utils/read-receipt-batch.ts 负责，展示语义与逐条请求时完全一致。
 */
export function getMsgReadInfo(params: { msgIds: string[] }) {
  return request<any[]>({
    url: '/fe/im/message/readInfo',
    method: 'get',
    // 同上：合批后单个请求要覆盖多条消息，后端可能扫多张已读记录表，放宽到 30s
    timeout: 30000,
    params: { ids: params.msgIds.join(',') }
  });
}

/** 未读会话列表 */
export function getUnreadSessions() {
  return request<any[]>({
    url: '/fe/im/session/unread',
    method: 'get'
  });
}

/** P1-5：关键词搜索消息（返回 { results, totalCount, page, pageSize }） */
export function searchMessages(params: {
  keyword: string;
  toUserId?: string;
  type?: string;
  fromUserId?: string;
  startTime?: number;
  endTime?: number;
  page?: number;
  pageSize?: number;
}) {
  return request<{
    keyword?: string;
    totalCount?: number;
    page?: number;
    pageSize?: number;
    results?: any[];
  }>({
    url: '/fe/im/message/search',
    method: 'get',
    params: {
      keyword: params.keyword,
      ...(params.toUserId ? { toUserId: params.toUserId } : {}),
      type: params.type || 'friend',
      ...(params.fromUserId ? { fromUserId: params.fromUserId } : {}),
      ...(params.startTime != null ? { startTime: params.startTime } : {}),
      ...(params.endTime != null ? { endTime: params.endTime } : {}),
      page: params.page || 1,
      pageSize: params.pageSize || 50
    }
  });
}

/** 解包搜索分页（兼容旧数组响应） */
export function unwrapMessageSearchPage(data: any): { list: any[]; total: number } {
  if (Array.isArray(data)) {
    return { list: data, total: data.length };
  }
  if (data && Array.isArray(data.results)) {
    const total = data.totalCount != null && data.totalCount !== '' ? Number(data.totalCount) : data.results.length;
    return { list: data.results, total: Number.isFinite(total) ? total : data.results.length };
  }
  if (data && Array.isArray(data.data)) {
    const raw = data.totalCount ?? data.total;
    const total = raw != null && raw !== '' ? Number(raw) : data.data.length;
    return { list: data.data, total: Number.isFinite(total) ? total : data.data.length };
  }
  return { list: [], total: 0 };
}

/** P1-5：搜索历史关键词 */
export function getMessageSearchHistory(limit = 20) {
  return request<string[]>({
    url: '/fe/im/message/search/history',
    method: 'get',
    params: { limit }
  });
}

/** P1-5：搜索建议 */
export function suggestMessageSearch(keyword?: string, limit = 10) {
  return request<string[]>({
    url: '/fe/im/message/search/suggest',
    method: 'get',
    params: {
      ...(keyword ? { keyword } : {}),
      limit
    }
  });
}

/** P1-5：清空搜索历史 */
export function clearMessageSearchHistory() {
  return request<void>({
    url: '/fe/im/message/search/history',
    method: 'delete'
  });
}

/** 开始输入（HTTP 备用通道） */
export function startTyping(params: { toUserId: string; sessionType?: string }) {
  return request<any>({
    url: '/fe/im/typing/start',
    method: 'post',
    params: {
      toUserId: params.toUserId,
      sessionType: params.sessionType || 'friend'
    }
  });
}

/** 停止输入（HTTP 备用通道） */
export function stopTyping(params: { toUserId: string; sessionType?: string }) {
  return request<any>({
    url: '/fe/im/typing/stop',
    method: 'post',
    params: {
      toUserId: params.toUserId,
      sessionType: params.sessionType || 'friend'
    }
  });
}

/** 查询会话正在输入用户 */
export function queryTypingUsers(params: { sessionId: string; sessionType?: string }) {
  return request<any>({
    url: '/fe/im/typing/query',
    method: 'get',
    params: {
      sessionId: params.sessionId,
      sessionType: params.sessionType || 'friend'
    }
  });
}

/** P1-2：上传语音文件 → {url,name,size}（20261123-chenweihua：统一走 /admin/file_upload/direct，模块 im） */
export async function uploadVoiceFile(file: File) {
  const info: any = await uploadFile(file, 'im');
  return {
    url: info?.fileHref,
    name: info?.fileName || file.name,
    size: Number(info?.fileSize) || file.size
  };
}

/** P1-3：上传视频文件 → {url,name,size}（20261123-chenweihua：统一走 /admin/file_upload/direct，模块 im） */
export async function uploadVideoFile(file: File) {
  const info: any = await uploadFile(file, 'im');
  return {
    url: info?.fileHref,
    name: info?.fileName || file.name,
    size: Number(info?.fileSize) || file.size
  };
}

/** P1-2：按消息 ID 取语音 URL */
export function getVoiceUrl(msgId: string) {
  return request<any>({
    url: `/fe/im/voice/url/${encodeURIComponent(msgId)}`,
    method: 'get'
  });
}

/** P1-3：按消息 ID 取视频 URL */
export function getVideoUrl(msgId: string) {
  return request<any>({
    url: `/fe/im/video/url/${encodeURIComponent(msgId)}`,
    method: 'get'
  });
}
