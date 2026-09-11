/**
 * FlowEngine IM 模块 API 服务
 * 高性能企业级即时通讯API封装
 * @author chenweihua
 * @version 1.0.0
 */

import { request } from '@/service/request';
import type {
  AssistantSetting,
  Contact,
  ContactCategoryData,
  CreateGroupParams,
  Group,
  GroupMember,
  IMInitData,
  Message,
  ReadRecord,
  SearchTip,
  SendMessageParams,
  Session,
  SysMessage
} from '../types/im.d.ts';

/**
 * 聊天记录接口（历史遗留命名，保留导出名避免调用方改动）。
 * 20260807-迁移到 V2：/admin/mmLayIMData/getUserChatlogLimitNum → GET /fe/im/message/history
 * 参数修复：旧接口用 id/num，V2 用 toUserId/limit；type 默认 friend。
 */
export function fetchChatHistoryCompat(params: {
  toUserId: string;
  type?: 'friend' | 'group';
  msgId?: string;
  limit?: number;
  /** before=更早历史（默认）；after=缺口补拉（msgId 之后） */
  direction?: 'before' | 'after';
}) {
  return request<any>({
    url: '/fe/im/message/history',
    method: 'get',
    params: {
      toUserId: params.toUserId,
      type: params.type || 'friend',
      msgId: params.msgId,
      limit: params.limit || 20,
      direction: params.direction || 'before'
    }
  });
}

/** ========== IM 初始化 ========== */

/**
 * 获取IM初始化数据
 * @description 获取当前用户信息、好友列表、群列表
 * TODO(后端待补)：V2 无 /fe/im/initData 聚合接口，原 /admin/mmLayIMData/initData 已下线。
 * 该函数全局无调用方，初始化数据请分别调用 /fe/im/session/list 与 /fe/im/group/list。
 * 保留空实现签名以免其它文件引用报错。
 */
export function fetchIMInitData(_params?: { userId?: string; username?: string; avatar?: string }) {
  return Promise.resolve({ data: null as unknown as IMInitData, error: null });
}

/** ========== 消息相关 ========== */

/**
 * 发送消息
 * @description 发送聊天消息（支持私聊/群聊）
 * 20260807-迁移到 V2：/admin/mmLayIMData/message/send → POST /fe/im/message/send
 * V2 为 @RequestBody SendMessageCommand，字段含 fromId/toUserId/content/contentType/type/cid/msgId/
 * msgSourceType/replyCid/replyContent/replyInfo/fileName/fileSize/fileUrl/extendData。
 */
export function fetchSendMessage(data: SendMessageParams) {
  return request<Message>({
    url: '/fe/im/message/send',
    method: 'post',
    data
  });
}

/**
 * 获取聊天记录
 * @description 分页获取与指定用户/群的聊天历史
 * 20260807-迁移到 V2：/admin/mmLayIMData/getUserChatlog → GET /fe/im/message/history
 * 参数修复：V2 只认 toUserId/type/msgId/limit，旧的 userId 参数后端已不再使用（由登录态推断）。
 */
export function fetchChatHistory(params: {
  userId?: string;
  toUserId: string;
  type?: 'friend' | 'group';
  msgId?: string;
  limit?: number;
}) {
  return request<Message[]>({
    url: '/fe/im/message/history',
    method: 'get',
    params: {
      toUserId: params.toUserId,
      type: params.type || 'friend',
      msgId: params.msgId,
      limit: params.limit || 50
    }
  });
}

/**
 * 标记消息已读
 * @description 将来自指定用户/群的消息标记为已读
 * 20260807-迁移到 V2：/admin/mmLayIMData/setRead(PUT,query) → POST /fe/im/message/read {fromUserId,type}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'fromUserId' is not present。
 * userId 由后端登录态推断，不再下发。
 */
export function fetchMarkAsRead(params: { userId?: string; fromUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/message/read',
    method: 'post',
    params: { fromUserId: params.fromUserId, type: params.type || 'friend' }
  });
}

/**
 * 撤回消息
 * @description 撤回指定消息（仅本人可撤回）
 * 20260807-迁移到 V2：/admin/mmLayIMData/withdrawData(GET) → POST /fe/im/message/withdraw {msgId}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'msgId' is not present。
 * operatorUserId 由后端登录态推断，不再下发。
 */
export function fetchWithdrawMessage(params: { msgId: string; operatorUserId?: string }) {
  return request<void>({
    url: '/fe/im/message/withdraw',
    method: 'post',
    params: { msgId: params.msgId }
  });
}

/**
 * 获取未读消息数
 * @description 获取当前用户的未读消息总数
 * 20260807-迁移到 V2：/admin/mmLayIMData/getAllUnread → GET /fe/im/message/unread
 */
export function fetchUnreadCount(_params?: { userId?: string }) {
  return request<number>({
    url: '/fe/im/message/unread',
    method: 'get'
  });
}

/**
 * 获取消息已读人员
 * @description 获取指定消息的已阅读人员列表
 * 20260807-迁移到 V2：/admin/mmLayIMData/getMsgReadInfo → GET /fe/im/message/readInfo?ids
 * 参数修复：V2 参数名是 ids（支持批量），这里把单个 msgId 作为 ids 传入。
 */
export function fetchMsgReadInfo(params: { msgId: string }) {
  return request<ReadRecord[]>({
    url: '/fe/im/message/readInfo',
    method: 'get',
    params: { ids: params.msgId }
  });
}

/** ========== 会话相关 ========== */

/**
 * 获取会话列表
 * @description 获取当前用户的所有聊天会话
 * 20260807-迁移到 V2：/admin/mmLayIMData/findListLayimUser → GET /fe/im/session/list
 * 参数修复：V2 按登录态返回，不再接收 userId。
 */
export function fetchSessionList(_params?: { userId?: string }) {
  return request<Session[]>({
    url: '/fe/im/session/list',
    method: 'get'
  });
}

/**
 * 删除会话
 * @description 删除指定会话
 * 20260807-迁移到 V2：/admin/mmLayIMData/deleteLayimUser(GET) → DELETE /fe/im/session/delete?toUserId&type
 */
export function fetchDeleteSession(params: { toUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/delete',
    method: 'delete',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/**
 * 设置免打扰
 * @description 设置会话免打扰状态
 * 20260807-迁移到 V2：/admin/mmLayIMData/setNotDisturb(GET) → POST /fe/im/session/notDisturb
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'toUserId' is not present。
 * notDisturb 必须是字符串 '1'/'0'（后端字段是 String，不是 boolean）。
 */
export function fetchSetNotDisturb(params: { notDisturb: string; toUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/notDisturb',
    method: 'post',
    params: {
      toUserId: params.toUserId,
      notDisturb: String(params.notDisturb) === '1' || String(params.notDisturb) === 'true' ? '1' : '0',
      type: params.type || 'friend'
    }
  });
}

/**
 * 获取所有未读会话
 * @description 获取当前用户所有未读会话的简要信息
 * 20260807-迁移到 V2：/admin/mmLayIMData/getAllUnread → GET /fe/im/session/unread
 */
export function fetchAllUnreadSessions(_params?: { userId?: string }) {
  return request<Session[]>({
    url: '/fe/im/session/unread',
    method: 'get'
  });
}

/**
 * 获取所有未读消息
 * @description 获取当前用户所有未读消息
 * 20260807-迁移到 V2：/admin/mmLayIMData/getAllUnreadList → GET /fe/im/message/unread
 */
export function fetchAllUnreadMessages(_params?: { userId?: string }) {
  return request<Message[]>({
    url: '/fe/im/message/unread',
    method: 'get'
  });
}

/**
 * 清除会话未读
 * @description 将会话未读数清零
 * 20260807-迁移到 V2：/admin/mmLayIMData/setUnread → POST /fe/im/session/clearUnread
 */
export function fetchSetUnread(params: { readStatus?: string; toUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/clearUnread',
    method: 'post',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/**
 * 手动标记会话为未读（持久化 unread_count）
 * V2：POST /fe/im/session/markUnread
 */
export function fetchMarkUnread(params: { toUserId: string; badge?: number; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/markUnread',
    method: 'post',
    params: {
      toUserId: params.toUserId,
      type: params.type || 'friend',
      badge: params.badge && params.badge > 0 ? params.badge : 1
    }
  });
}

/**
 * 批量获取用户资料（合并转发预热）
 * V2：GET /fe/im/session/usersInfo?ids=1,2,3
 */
export function fetchUsersInfo(ids: string[]) {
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
 * 置顶会话
 * @description 将指定会话置顶
 * 20260807-迁移到 V2：/admin/mmLayIMData/addTopping → POST /fe/im/session/pin {toUserId, type}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'toUserId' is not present。
 * userId 由登录态推断。
 */
export function fetchPinSession(params: { userId?: string; toUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/pin',
    method: 'post',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/**
 * 取消置顶
 * @description 取消指定会话的置顶状态
 * 20260807-迁移到 V2：/admin/mmLayIMData/deleteTopping → DELETE /fe/im/session/unpin?toUserId&type
 */
export function fetchUnpinSession(params: { userId?: string; toUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/unpin',
    method: 'delete',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/** ========== 高性能会话接口 ========== */

/**
 * 获取会话列表（高性能版）
 */
export function fetchSessionListV2() {
  return request<Session[]>({
    url: '/fe/im/session/list',
    method: 'get'
  });
}

/**
 * 删除会话（高性能版）
 */
export function fetchDeleteSessionV2(params: { toUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/delete',
    method: 'delete',
    params
  });
}

/**
 * 设置免打扰（高性能版）
 */
export function fetchSetNotDisturbV2(params: { notDisturb: string; toUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/notDisturb',
    method: 'post',
    params
  });
}

/**
 * 置顶会话（高性能版）
 */
export function fetchPinSessionV2(params: { toUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/pin',
    method: 'post',
    params
  });
}

/**
 * 取消置顶（高性能版）
 */
export function fetchUnpinSessionV2(params: { toUserId: string; type?: 'friend' | 'group' }) {
  return request<void>({
    url: '/fe/im/session/unpin',
    method: 'delete',
    params
  });
}

/** ========== 关注/好友接口 ========== */

/**
 * 添加关注
 * @description 关注指定用户
 * 20260807-迁移到 V2：/mmLayIMData/addAttention/{toUserId}(路径参数) → POST /fe/im/attention/add {toUserId}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'toUserId' is not present。
 */
export function fetchAddAttention(toUserId: string) {
  return request<void>({
    url: '/fe/im/attention/add',
    method: 'post',
    params: { toUserId }
  });
}

/**
 * 取消关注
 * @description 取消对指定用户的关注
 * 20260807-迁移到 V2：/mmLayIMData/deleteAttention/{toUserId} → DELETE /fe/im/attention/remove
 * 参数修复：由路径参数改为 query 参数 toUserId。
 */
export function fetchDeleteAttention(toUserId: string) {
  return request<void>({
    url: '/fe/im/attention/remove',
    method: 'delete',
    params: { toUserId }
  });
}

/**
 * 移除会话
 * @description 移除聊天会话（从关注会话中移除）
 * 20260807-迁移到 V2：/mmLayIMData/removeSession/{toUserId} → DELETE /fe/im/attention/session
 * 参数修复：由路径参数改为 query 参数 toUserId。
 */
export function fetchRemoveSession(toUserId: string) {
  return request<void>({
    url: '/fe/im/attention/session',
    method: 'delete',
    params: { toUserId }
  });
}

/**
 * 获取关注列表
 * @description 获取当前用户的关注列表
 * 20260807-迁移到 V2：/admin/mmLayIMData/getAttentionList → GET /fe/im/attention/list
 */
export function fetchAttentionList(_params?: { userId?: string }) {
  return request<Contact[]>({
    url: '/fe/im/attention/list',
    method: 'get'
  });
}

/**
 * 获取可建群的好友列表
 * @description 获取可建群的候选用户列表
 * 20260807-迁移到 V2：/admin/mmLayIMData/getAddGroupUserList → GET /fe/im/group/createCandidate
 */
export function fetchAddGroupUserList(_params?: { userId?: string }) {
  return request<string[]>({
    url: '/fe/im/group/createCandidate',
    method: 'get'
  });
}

/** ========== 群组接口 ========== */

/**
 * 获取群信息
 * @description 根据群ID获取群详情
 * 20260807-迁移到 V2：/admin/mmLayIMData/getGroupInfo → GET /fe/im/group/info?groupId
 */
export function fetchGroupInfo(params: { groupId: string }) {
  return request<Group>({
    url: '/fe/im/group/info',
    method: 'get',
    params
  });
}

/**
 * 获取群成员
 * @description 获取指定群的成员列表
 * 20260807-迁移到 V2：/admin/mmLayIMData/getGroupUserAll → GET /fe/im/group/members?groupId
 * 参数修复：旧接口参数名是 id，V2 统一为 groupId。
 */
export function fetchGroupMembers(params: { groupId: string }) {
  return request<GroupMember[]>({
    url: '/fe/im/group/members',
    method: 'get',
    params: { groupId: params.groupId }
  });
}

/**
 * 获取可追加的群成员
 * @description 获取可追加进群的用户列表（排除已在群中的）
 * 20260807-迁移到 V2：/admin/mmLayIMData/getAppendGroupUser → GET /fe/im/group/availableMembers?groupId
 */
export function fetchAppendGroupUser(params: { groupId: string }) {
  return request<GroupMember[]>({
    url: '/fe/im/group/availableMembers',
    method: 'get',
    params: { groupId: params.groupId }
  });
}

/**
 * 创建群
 * @description 创建新群聊（发起人自动成为群主）
 * 20260807-迁移到 V2：/admin/mmLayIMData/saveGroup → POST /fe/im/group/create
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'groupName' is not present。
 * 参数修复：V2 需要 {groupName, memberIds, memberNames}，其中 memberIds/memberNames 是逗号分隔字符串。
 */
export function fetchCreateGroup(data: CreateGroupParams) {
  const raw = data as unknown as Record<string, any>;
  const toCsv = (v: any) => (Array.isArray(v) ? v.join(',') : (v ?? ''));
  return request<Group>({
    url: '/fe/im/group/create',
    method: 'post',
    params: {
      groupName: raw.groupName ?? raw.name,
      memberIds: toCsv(raw.memberIds ?? raw.userIds ?? raw.ids),
      memberNames: toCsv(raw.memberNames ?? raw.userNames)
    }
  });
}

/**
 * 更新群信息
 * @description 更新群名称/头像
 * 20260807-迁移到 V2：/admin/mmLayIMData/updateLayimGroup → PUT /fe/im/group/update
 * 参数修复：V2 的 groupId/groupName/groupAvatar 都在 query 上，不是 body！
 */
export function fetchUpdateGroup(data: { groupId: string; groupName?: string; groupAvatar?: string }) {
  return request<void>({
    url: '/fe/im/group/update',
    method: 'put',
    params: {
      groupId: data.groupId,
      groupName: data.groupName,
      groupAvatar: data.groupAvatar
    }
  });
}

/**
 * 解散群
 * @description 解散指定群（仅群主可操作）
 */
export function fetchDisbandGroup(params: { groupId: string }) {
  return request<void>({
    url: '/fe/im/group/disband',
    method: 'delete',
    params: { groupId: params.groupId }
  });
}

/**
 * 添加群成员
 * @description 邀请用户加入群聊
 * 20260807-迁移到 V2：/admin/mmLayIMData/appendGroupUser → POST /fe/im/group/addMember
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'groupId' is not present。
 * 参数修复：旧字段 groupid/addIds → V2 {groupId, memberIds, memberNames}，
 * memberIds/memberNames 为逗号分隔字符串（单个成员也走同一字段）。
 */
export function fetchAddGroupMember(data: { groupId: string; userId: string; userName?: string; userAvatar?: string }) {
  return request<void>({
    url: '/fe/im/group/addMember',
    method: 'post',
    params: {
      groupId: data.groupId,
      memberIds: data.userId,
      memberNames: data.userName || ''
    }
  });
}

/**
 * 移除群成员
 * @description 将用户移出群聊
 * 20260807-迁移到 V2：/admin/mmLayIMData/deleteGroupUser(GET) → POST /fe/im/group/removeMember
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'groupId' is not present。
 * 参数修复：V2 字段名是 targetUserId（不是 userId）。
 */
export function fetchRemoveGroupMember(params: { groupId: string; targetUserId: string }) {
  return request<void>({
    url: '/fe/im/group/removeMember',
    method: 'post',
    params: { groupId: params.groupId, targetUserId: params.targetUserId }
  });
}

/**
 * 设置群成员角色
 * @description 设置成员角色 position: 1群主 2管理 3成员
 * 20260807-迁移到 V2：/admin/mmLayIMData/setGroupRole → POST /fe/im/group/role {groupId,userIds,position}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'groupId' is not present。
 * 参数修复：旧写法用 method:'get' 却传 data，参数根本发不出去；V2 统一 POST params。
 */
export function fetchSetGroupRole(data: { userIds: string; position: string; groupId: string }) {
  return request<void>({
    url: '/fe/im/group/role',
    method: 'post',
    params: { groupId: data.groupId, userIds: data.userIds, position: data.position }
  });
}

/**
 * 设置群成员禁言
 * @description 设置群成员的禁言状态
 * 20260807-迁移到 V2：/admin/mmLayIMData/updateGroupUserIsEstoppel → POST /fe/im/group/mute
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'groupId' is not present。
 * 参数修复：isEstoppel 后端为 String 类型，这里显式转字符串。
 */
export function fetchSetGroupMute(data: { groupId: string; userId: string; isEstoppel: string }) {
  return request<void>({
    url: '/fe/im/group/mute',
    method: 'post',
    params: { groupId: data.groupId, userId: data.userId, isEstoppel: String(data.isEstoppel) }
  });
}

/**
 * 获取我的群列表
 * @description 获取当前用户所在的所有群
 * 20260807-迁移到 V2：/admin/mmLayIMData/getMyGroups → GET /fe/im/group/list
 */
export function fetchMyGroups(_params?: { userId?: string }) {
  return request<Group[]>({
    url: '/fe/im/group/list',
    method: 'get'
  });
}

/**
 * 退出群聊
 * 20260807-新增对接 V2：POST /fe/im/group/leave {groupId}
 * 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
 * 原代码用 data: 发 body 会导致 500 - Required request parameter 'groupId' is not present。
 * 旧实现是复用 deleteGroupUser 并传自己的 userId，V2 提供了独立的退群接口。
 */
export function fetchLeaveGroup(data: { groupId: string }) {
  return request<void>({
    url: '/fe/im/group/leave',
    method: 'post',
    params: { groupId: data.groupId }
  });
}

/** ========== 系统消息接口 ========== */

/**
 * 获取系统消息列表
 * @description 获取当前用户的系统消息列表
 * 20260807-迁移到 V2：/admin/mmLayIMData/getSysMessages → GET /fe/im/sysmsg/list
 */
export function fetchSysMessages(_params?: { userId?: string }) {
  return request<SysMessage[]>({
    url: '/fe/im/sysmsg/list',
    method: 'get'
  });
}

/**
 * 获取系统消息未读数
 * @description 获取当前用户的系统消息未读数
 * 20260807-迁移到 V2：/admin/mmLayIMData/getSysMsgUnreadCount → GET /fe/im/sysmsg/unread
 */
export function fetchSysMsgUnreadCount(_params?: { userId?: string }) {
  return request<number>({
    url: '/fe/im/sysmsg/unread',
    method: 'get'
  });
}

/**
 * 标记系统消息已读
 * @description 标记指定系统消息为已读
 * 20260807-迁移到 V2：/admin/mmLayIMData/markSysMsgRead(PUT) → POST /fe/im/sysmsg/read?msgId
 */
export function fetchMarkSysMsgRead(params: { msgId: string }) {
  return request<void>({
    url: '/fe/im/sysmsg/read',
    method: 'post',
    params: { msgId: params.msgId }
  });
}

/**
 * 标记所有系统消息已读
 * @description 标记所有系统消息为已读
 * 20260807-迁移到 V2：/admin/mmLayIMData/markAllSysMsgRead(PUT) → POST /fe/im/sysmsg/readAll
 */
export function fetchMarkAllSysMsgRead(_params?: { userId?: string }) {
  return request<void>({
    url: '/fe/im/sysmsg/readAll',
    method: 'post'
  });
}

/** ========== 联系人接口 ========== */

/**
 * 获取部门用户数据
 * @description 获取组织架构中的用户数据
 * 20260807-修正错位 URL：/system/user/deptUserData 后端不存在，
 * IM 组织架构统一走用户选择器 GET /admin/userselector/tree。
 */
export function fetchDeptUserData(_params: { type: ContactCategory; name?: string; pageSize?: number }) {
  return request<ContactCategoryData[]>({
    url: '/admin/userselector/tree',
    method: 'get'
  });
}

/**
 * 获取联系人选择列表
 * @description 搜索联系人
 * 20260807-修正错位 URL：/system/user/selectorList → GET /admin/userselector/list
 * 参数修复：V2 参数为 keyword/deptId/pageNum/pageSize，旧的 name 映射为 keyword。
 */
export function fetchUserSelectorList(params: {
  name?: string;
  keyword?: string;
  deptId?: string;
  pageNum?: number;
  pageSize?: number;
}) {
  return request<Contact[]>({
    url: '/admin/userselector/list',
    method: 'get',
    params: {
      keyword: params.keyword ?? params.name,
      deptId: params.deptId,
      pageNum: params.pageNum ?? 1,
      pageSize: params.pageSize ?? 20
    }
  });
}

/**
 * 设置用户收藏
 * @description 添加或取消收藏联系人
 * 20260807-修正错位 URL：/system/user/setFavcate → POST /admin/userselector/setfavuser
 */
export function fetchSetUserFavcate(data: { adduserids?: string[]; deluserids?: string[] }) {
  return request<void>({
    url: '/admin/userselector/setfavuser',
    method: 'post',
    data
  });
}

/** ========== 小助手相关 ========== */

/**
 * 获取小助手设置
 * @description 获取当前用户的小助手配置
 * 20260807-迁移到 V2：/admin/mmLayIMData/getAssistantSetting → GET /fe/im/assistant/setting?assistantId
 * 参数修复：旧的 userId 由登录态推断，V2 用 assistantId 定位助手。
 */
export function fetchAssistantSetting(params?: { userId?: string; assistantId?: string }) {
  return request<AssistantSetting>({
    url: '/fe/im/assistant/setting',
    method: 'get',
    params: { assistantId: params?.assistantId }
  });
}

/**
 * 获取自动补全提示
 * @description 根据关键词获取自动补全提示
 * 20260807-迁移到 V2：/admin/mmLayIMData/getTip → GET /fe/im/assistant/tips?keyword&assistantId
 * 参数修复：旧参数 keyWord/selectedId → V2 keyword/assistantId。
 */
export function fetchAutoTip(params: { keyWord: string; selectedId: string }) {
  return request<SearchTip[]>({
    url: '/fe/im/assistant/tips',
    method: 'get',
    params: { keyword: params.keyWord, assistantId: params.selectedId }
  });
}

/**
 * 自动回复反馈
 * @description 记录用户对自动回复的使用/评价
 * 20260807-迁移到 V2：后端 V2 无 /admin/mmLayIMData/addReplylog 写日志接口，
 * 按迁移方案改为对接 POST /fe/im/assistant/feedback {sessionId, rating, comment, resolved}。
 * 不伪造后端不存在的接口。
 */
export function fetchAddReplyLog(data: {
  inputContent?: string;
  content?: string;
  selectedUrl?: string;
  type?: number;
  imAutoReplyExpandSettingId?: string;
  userName?: string;
  userId?: string;
  sessionId?: string;
  rating?: number;
  resolved?: boolean;
}) {
  // 20260808-修复：后端 ImAssistantController.feedback 用 @RequestParam（query/form），
  // 不是 @RequestBody。原代码用 data: 发 body 会导致 500。
  return request<void>({
    url: '/fe/im/assistant/feedback',
    method: 'post',
    params: {
      sessionId: data.sessionId || data.imAutoReplyExpandSettingId || '',
      rating: data.rating ?? 0,
      comment: data.content || data.inputContent || '',
      resolved: data.resolved ?? false
    }
  });
}

/**
 * 回复评价
 * @description 对回复进行点赞或反对
 * 20260807-迁移到 V2：/admin/mmLayIMData/replySupport 后端 V2 无对应写接口，
 * 改为对接 POST /fe/im/assistant/feedback，用 rating 表达赞成/反对。
 * 20260808-修复：后端用 @RequestParam，不是 @RequestBody。
 */
export function fetchReplySupport(data: { isSupport: number; id: string }) {
  return request<void>({
    url: '/fe/im/assistant/feedback',
    method: 'post',
    params: {
      sessionId: data.id,
      rating: data.isSupport,
      comment: '',
      resolved: data.isSupport > 0
    }
  });
}

/**
 * 检查欢迎消息
 * @description 检查是否需要显示欢迎消息
 * TODO(后端待补)：V2 /fe/im/assistant/* 无 checkwelcomeMsg 接口，
 * 旧 /admin/mmLayIMData/checkwelcomeMsg 已下线。该函数全局无调用方，
 * 保留签名避免引用报错，实际改为直接 resolve，不再发起无效请求。
 */
export function fetchCheckWelcomeMsg(_params: { userId: string; selectedId: string }) {
  return Promise.resolve({ data: undefined as unknown as void, error: null });
}

/** ========== 通用 ========== */

/** ========== 通讯录/用户管理 ========== */

/**
 * 获取通讯录用户列表
 * @description 分页获取通讯录用户列表
 */
export function fetchAddressBookUsers(params: {
  name?: string;
  officeId?: string;
  position?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ data: Contact[]; totalCount: number }>({
    url: '/system/user/addressBook/list',
    method: 'get',
    params
  });
}

/**
 * 获取用户详情
 * @description 获取 IM 用户详细信息
 * 20260807-修正错位 URL：/system/user/detail 受数据权限限制且 IM 场景取不到人，
 * 改为 GET /fe/im/session/userInfo?userId（IM 专用、不受数据权限限制）。
 * 参数修复：入参 id → query 参数 userId。
 */
export function fetchUserDetail(params: { id: string }) {
  return request<Contact & { roleName?: string; allRoleMap?: Record<string, string> }>({
    url: '/fe/im/session/userInfo',
    method: 'get',
    params: { userId: params.id }
  });
}

/**
 * 保存用户信息
 * @description 新增或编辑用户信息
 */
export function fetchSaveUser(data: Record<string, unknown>) {
  return request<void>({
    url: '/system/user/save',
    method: 'post',
    data
  });
}

/**
 * 更新用户信息
 * @description 编辑用户信息
 */
export function fetchUpdateUser(data: Record<string, unknown>) {
  return request<void>({
    url: '/system/user/update',
    method: 'put',
    data
  });
}

/**
 * 删除用户
 * @description 删除指定用户
 */
export function fetchDeleteUser(params: { id: string }) {
  return request<void>({
    url: '/system/user/delete',
    method: 'delete',
    params
  });
}

/**
 * 获取用户二维码
 * TODO(后端待补)：后端不存在 /system/user/qrCode，V2 /fe/im/* 也未提供二维码接口。
 * 20260807-不伪造接口：改为直接返回 null，由调用方隐藏二维码入口；
 * 待后端提供接口后再对接。保留函数签名避免引用报错。
 */
export function fetchUserQRCode(_params: { userId: string }) {
  return Promise.resolve({ data: null as unknown as Blob, error: null });
}

/**
 * 导入用户模板下载
 * @description 下载用户导入Excel模板
 */
export function fetchImportTemplate() {
  return request<Blob>({
    url: '/system/user/import/template',
    method: 'get',
    responseType: 'blob'
  });
}

/**
 * 导入用户
 * @description 批量导入用户
 */
export function fetchImportUsers(formData: FormData) {
  return request<{ message: string }>({
    url: '/system/user/import',
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}

/**
 * 导出用户
 * @description 导出用户列表为Excel
 */
export function fetchExportUsers(params?: { officeId?: string; name?: string }) {
  return request<Blob>({
    url: '/system/user/export',
    method: 'get',
    params,
    responseType: 'blob'
  });
}

/**
 * 获取部门树（懒加载）
 * @description 获取通讯录部门树结构
 */
export function fetchDeptTree(params: { parentId?: string }) {
  return request<{ children: DeptTreeNode[] }>({
    url: '/system/dept/lazyTree',
    method: 'get',
    params
  });
}

/**
 * 获取公司列表
 * @description 获取公司下拉选项
 */
export function fetchCompanyList(params?: { type?: number }) {
  return request<Company[]>({
    url: '/system/company/treeData',
    method: 'get',
    params
  });
}

/**
 * 获取角色列表
 * @description 获取系统角色列表
 */
export function fetchRoleList() {
  return request<{ data: Role[] }>({
    url: '/system/role/findList',
    method: 'get'
  });
}

/**
 * 获取岗位列表
 * @description 获取岗位字典选项
 */
export function fetchPositionList() {
  return request<{ data: Position[] }>({
    url: '/system/dict/data',
    method: 'get',
    params: { value: 'sys_user_position' }
  });
}

interface DeptTreeNode {
  id: string;
  name: string;
  parentId?: string;
  userCount?: number;
  hasChildren?: boolean;
  children?: DeptTreeNode[];
}

interface Company {
  id: string;
  name: string;
}

interface Role {
  id: string;
  name: string;
}

interface Position {
  value: string;
  name: string;
}

/**
 * 上传文件
 * @description 上传IM相关文件（图片、文件）
 */
export function fetchUploadFile(formData: FormData) {
  return request<{ relativeUrl: string; name: string; size: number }>({
    url: '/file/upload',
    method: 'post',
    data: formData
  });
}
