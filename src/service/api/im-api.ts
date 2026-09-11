/**
 * IM 消息相关 API
 * 20260807-IM V2 迁移：原对接旧jees-系统 /admin/mmLayIMData/* 接口，
 * 现统一迁移到后端已存在的 V2 接口 /fe/im/*（会话 session、消息 message、群 group）。
 * 迁移原因：旧 mmLayIMData 控制器已下线，且旧接口参数命名（id/num/groupid/addIds）与 V2 不一致。
 * 为避免其它文件引用报错，本文件只调整 url 与请求参数结构，保留原有导出函数签名。
 * @author chenweihua
 */
import { request } from '@/service/request';

/**
 * 获取会话列表
 * 20260807-迁移到 V2：/admin/mmLayIMData/findListLayimUser → GET /fe/im/session/list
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

// 20260807-死代码清理：原 getMoreMsg（/admin/mmLayIMData/getUserChatlogLimitNum）全局无调用方，
// 历史消息统一走 fetchChatHistoryCompat（已迁移到 GET /fe/im/message/history），故删除该重复包装函数。

/**
 * 发送消息
 * 20260807-迁移到 V2：/admin/mmLayIMData/message/send → POST /fe/im/message/send
 * 参数修复：V2 使用 @RequestBody SendMessageCommand，字段为
 * {fromId,toUserId,content,contentType,type,cid,msgId,msgSourceType,replyCid,replyContent,replyInfo,fileName,fileSize,fileUrl,extendData}。
 * 旧实现把文件塞进 FormData 直传消息接口，V2 不接收 multipart：
 * 需先由调用方（store）完成文件上传拿到 fileUrl，再以 JSON 提交 fileName/fileSize/fileUrl。
 */
export function sendMsg(data: {
  content: string;
  contentType?: string;
  toUserId?: string;
  type?: string;
  msgId?: string;
  file?: File;
  replyInfo?: any;
  fromId?: string;
  cid?: string;
  fileName?: string;
  fileSize?: number;
  fileUrl?: string;
}) {
  // 组装 V2 SendMessageCommand：只透传后端认识的字段，避免多余字段导致反序列化告警
  const body: Record<string, any> = {
    fromId: data.fromId,
    toUserId: data.toUserId,
    content: data.content,
    contentType: data.contentType || 'TEXT',
    type: data.type || 'friend',
    cid: data.cid || data.msgId,
    msgId: data.msgId,
    replyInfo: data.replyInfo
  };
  // 图片/文件消息附带的文件元信息（由调用方上传后回填）
  if (data.fileName) body.fileName = data.fileName;
  if (data.fileSize !== undefined) body.fileSize = data.fileSize;
  if (data.fileUrl) body.fileUrl = data.fileUrl;

  return request({
    url: '/fe/im/message/send',
    method: 'post',
    data: body
  });
}

/**
 * 删除会话
 * 20260807-迁移到 V2：/admin/mmLayIMData/deleteLayimUser(GET) → DELETE /fe/im/session/delete?toUserId&type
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
 * 20260807-迁移到 V2：/admin/mmLayIMData/addTopping(GET) → POST /fe/im/session/pin {toUserId, type}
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
 * 20260807-迁移到 V2：/admin/mmLayIMData/deleteTopping(GET) → DELETE /fe/im/session/unpin?toUserId&type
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
 * 20260807-迁移到 V2：/admin/mmLayIMData/setNotDisturb(GET) → POST /fe/im/session/notDisturb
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
 * 20260807-迁移到 V2：/admin/mmLayIMData/setUnread(GET) → POST /fe/im/session/clearUnread {toUserId, type}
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
 */
export function markMessageRead(params: { fromUserId: string; type?: string }) {
  return request({
    url: '/fe/im/message/read',
    method: 'post',
    params: { fromUserId: params.fromUserId, type: params.type || 'friend' }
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
 * 20260807-迁移到 V2：原 /admin/mmLayIMData/clearChatHistory(GET) → DELETE /fe/im/session/delete?toUserId&type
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
 * 20260807-迁移到 V2：/admin/mmLayIMData/withdrawData(GET) → POST /fe/im/message/withdraw {msgId}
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

// 20260807-死代码清理：原 refreshImCustomListUser（/admin/mmLayIMData/refreshImCustomListUser）
// 全局无调用方，且 V2 无对应接口，故删除。

/**
 * 获取群聊列表
 * 20260807-迁移到 V2：/admin/mmLayIMData/findListLayimGroup → GET /fe/im/group/list
 * V2 不接收 type 参数，保留入参仅为兼容旧调用方。
 */
export function getGroupChatList(_params?: { type?: string }) {
  return request({
    url: '/fe/im/group/list',
    method: 'get'
  });
}

// 20260807-死代码清理：以下旧群管理包装函数全局均无调用方（群操作统一走 store action 或组件内 request），
// 且 URL 全部指向已下线的 /admin/mmLayIMData/*，故一并删除，避免后续误用：
// getGroupUserAll / getGroupInfo / updateLayimGroup / addGroup / appendGroupUser /
// deleteGroupUser / quitGroup / getGroupMembers / getDeptUserData / getIMInitData。
// 对应 V2 接口分别为 /fe/im/group/members|info|update|create|addMember|removeMember|leave|list，
// 联系人数据统一走 /admin/userselector/tree + /admin/userselector/list。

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

// ========== 前端持久化配置 API ==========

/**
 * 获取IM前端持久化配置
 * 用于后端统一控制前端 localStorage 持久化行为
 * TODO(后端待补)：V2 /fe/im/* 暂无持久化配置接口，旧 /admin/mmLayIMData/persist/config 已下线。
 * 不伪造后端不存在的接口，返回空配置，由调用方 loadPersistConfigFromServer 兜底。
 */
export function getPersistConfig() {
  return Promise.resolve({ data: null as unknown as any, error: null });
}

/**
 * 获取持久化调试信息
 * TODO(后端待补)：同上，V2 暂无对应接口，返回空。
 */
export function getPersistDebugInfo() {
  return Promise.resolve({ data: null as unknown as any, error: null });
}

// ========== 消息收藏相关 API ==========

/**
 * 添加消息收藏
 */
export function addFavorite(params: { msgId: string }) {
  return request({
    url: '/admin/im/favorite/add',
    method: 'post',
    data: params
  });
}

/**
 * 取消消息收藏
 * 20260807-参数修复：后端 /admin/im/favorite/remove 的 id 是 query 参数（非 body），
 * 原来放在 data 里会导致后端收不到 id。
 */
export function removeFavorite(params: { id: string }) {
  return request({
    url: '/admin/im/favorite/remove',
    method: 'post',
    params: { id: params.id }
  });
}

/**
 * 获取收藏列表
 */
export function getFavoriteList(params?: { page?: number; pageSize?: number }) {
  return request({
    url: '/admin/im/favorite/list',
    method: 'get',
    params
  });
}
