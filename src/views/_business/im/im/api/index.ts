/**
 * FlowEngine IM API（views 薄封装）
 *
 * 权威入口：`@/service/api/im-api.ts` / `im-message.ts` / `im-app.ts` / `im-contacts.ts`。
 * 本文件保留助手/敏感词/群管理等视图专用 `fetch*` 方法；Store 常用能力从 service 再导出。
 * @author chenweihua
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

export {
  sendMsg,
  recallMessage,
  markAsRead,
  deleteSession,
  getOfflineMessages,
  checkWithdraw,
  withdrawMessage,
  getReadCount,
  getReadUserIds
} from '@/service/api/im-message';

export {
  getMsgList,
  getSessionList,
  getGroupChatList,
  setMsgTop,
  cancelMsgTop,
  setNotDisturb,
  setUnread,
  markSessionUnread,
  clearChatHistory,
  getIMUserInfo,
  getPersistConfig,
  fetchImPushStatsAll,
  getFavoriteList,
  addFavorite,
  removeFavorite
} from '@/service/api/im-api';

/** ========== IM 初始化 ========== */

/**
 * 旧 LayIM initData 已下线，V2 无聚合 init 接口。
 * 返回空数据由调用方用 sessionList / bootstrap 兜底；勿伪造不存在的后端接口。
 */
export function fetchIMInitData(_params?: { userId?: string; username?: string; avatar?: string }) {
  return Promise.resolve({ data: null as unknown as IMInitData, error: null });
}

/** ========== 敏感词配置 ========== */

export interface SensitiveWordConfig {
  enabled: boolean;
  replaceChar: string;
  words: string[];
}

export function fetchSensitiveWordConfig() {
  return request<SensitiveWordConfig>({
    url: '/fe/im/sensitive-word/config',
    method: 'get'
  });
}

/** ========== 消息相关 ========== */

export function fetchSendMessage(data: SendMessageParams) {
  return request<Message>({
    url: '/fe/im/message/send',
    method: 'post',
    data
  });
}

export function fetchChatHistory(params: {
  userId?: string;
  toUserId: string;
  type?: 'friend' | 'group';
  msgId?: string;
  limit?: number;
  /** before=更早历史（默认）；after=缺口补拉（msgId 之后） */
  direction?: 'before' | 'after';
}) {
  return request<Message[]>({
    url: '/fe/im/message/history',
    method: 'get',
    params: {
      toUserId: params.toUserId,
      type: params.type || 'friend',
      msgId: params.msgId,
      limit: params.limit || 50,
      direction: params.direction || 'before'
    }
  });
}

/** Store / catchUp 统一入口（保留导出名，避免调用方改动） */
export function fetchChatHistoryCompat(params: {
  toUserId: string;
  type?: 'friend' | 'group';
  msgId?: string;
  limit?: number;
  direction?: 'before' | 'after';
}) {
  return fetchChatHistory({
    toUserId: params.toUserId,
    type: params.type || 'friend',
    msgId: params.msgId,
    limit: params.limit || 20,
    direction: params.direction || 'before'
  });
}

export function fetchMarkAsRead(params: { userId?: string; fromUserId: string; type?: 'friend' | 'group' }) {
  return request<undefined>({
    url: '/fe/im/message/read',
    method: 'post',
    params: { fromUserId: params.fromUserId, type: params.type || 'friend' }
  });
}

export function fetchWithdrawMessage(params: { msgId: string; operatorUserId?: string }) {
  return request<undefined>({
    url: '/fe/im/message/withdraw',
    method: 'post',
    params: { msgId: params.msgId }
  });
}

export function fetchUnreadCount(_params?: { userId?: string }) {
  return request<number>({
    url: '/fe/im/message/unread',
    method: 'get'
  });
}

export function fetchMsgReadInfo(params: { msgId: string }) {
  return request<ReadRecord[]>({
    url: '/fe/im/message/readInfo',
    method: 'get',
    params: { ids: params.msgId }
  });
}

/** ========== 会话相关 ========== */

export function fetchSessionList(_params?: { userId?: string }) {
  return request<Session[]>({
    url: '/fe/im/session/list',
    method: 'get'
  });
}

export function fetchDeleteSession(params: { toUserId: string; type?: 'friend' | 'group' }) {
  return request<undefined>({
    url: '/fe/im/session/delete',
    method: 'delete',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

export function fetchSetNotDisturb(params: { notDisturb: string; toUserId: string; type?: 'friend' | 'group' }) {
  return request<undefined>({
    url: '/fe/im/session/notDisturb',
    method: 'post',
    params: {
      toUserId: params.toUserId,
      notDisturb: String(params.notDisturb) === '1' || String(params.notDisturb) === 'true' ? '1' : '0',
      type: params.type || 'friend'
    }
  });
}

export function fetchAllUnreadSessions(_params?: { userId?: string }) {
  return request<Session[]>({
    url: '/fe/im/session/unread',
    method: 'get'
  });
}

export function fetchAllUnreadMessages(_params?: { userId?: string }) {
  return request<Message[]>({
    url: '/fe/im/message/unread',
    method: 'get'
  });
}

export function fetchSetUnread(params: { readStatus?: string; toUserId: string; type?: 'friend' | 'group' }) {
  return request<undefined>({
    url: '/fe/im/session/clearUnread',
    method: 'post',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

export function fetchMarkUnread(params: { toUserId: string; badge?: number; type?: 'friend' | 'group' }) {
  return request<undefined>({
    url: '/fe/im/session/markUnread',
    method: 'post',
    params: {
      toUserId: params.toUserId,
      type: params.type || 'friend',
      badge: params.badge && params.badge > 0 ? params.badge : 1
    }
  });
}

export function fetchPinSession(params: { userId?: string; toUserId: string; type?: 'friend' | 'group' }) {
  return request<undefined>({
    url: '/fe/im/session/pin',
    method: 'post',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

export function fetchUnpinSession(params: { userId?: string; toUserId: string; type?: 'friend' | 'group' }) {
  return request<undefined>({
    url: '/fe/im/session/unpin',
    method: 'delete',
    params: { toUserId: params.toUserId, type: params.type || 'friend' }
  });
}

/** ========== 关注/好友接口 ========== */

export function fetchAddAttention(toUserId: string) {
  return request<undefined>({
    url: '/fe/im/attention/add',
    method: 'post',
    params: { toUserId }
  });
}

export function fetchDeleteAttention(toUserId: string) {
  return request<undefined>({
    url: '/fe/im/attention/remove',
    method: 'delete',
    params: { toUserId }
  });
}

export function fetchRemoveSession(toUserId: string) {
  return request<undefined>({
    url: '/fe/im/attention/session',
    method: 'delete',
    params: { toUserId }
  });
}

export function fetchAttentionList(_params?: { userId?: string }) {
  return request<Contact[]>({
    url: '/fe/im/attention/list',
    method: 'get'
  });
}

export function fetchAddGroupUserList(_params?: { userId?: string }) {
  return request<string[]>({
    url: '/fe/im/group/createCandidate',
    method: 'get'
  });
}

/** ========== 群组接口 ========== */

export function fetchGroupInfo(params: { groupId: string }) {
  return request<Group>({
    url: '/fe/im/group/info',
    method: 'get',
    params
  });
}

export function fetchGroupMembers(params: { groupId: string }) {
  return request<GroupMember[]>({
    url: '/fe/im/group/members',
    method: 'get',
    params: { groupId: params.groupId }
  });
}

export function fetchAppendGroupUser(params: { groupId: string }) {
  return request<GroupMember[]>({
    url: '/fe/im/group/availableMembers',
    method: 'get',
    params: { groupId: params.groupId }
  });
}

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

export function fetchUpdateGroup(data: { groupId: string; groupName?: string; groupAvatar?: string }) {
  return request<undefined>({
    url: '/fe/im/group/update',
    method: 'put',
    params: {
      groupId: data.groupId,
      groupName: data.groupName,
      groupAvatar: data.groupAvatar
    }
  });
}

export function fetchDisbandGroup(params: { groupId: string }) {
  return request<undefined>({
    url: '/fe/im/group/disband',
    method: 'delete',
    params: { groupId: params.groupId }
  });
}

export function fetchAddGroupMember(data: { groupId: string; userId: string; userName?: string; userAvatar?: string }) {
  return request<undefined>({
    url: '/fe/im/group/addMember',
    method: 'post',
    params: {
      groupId: data.groupId,
      memberIds: data.userId,
      memberNames: data.userName || ''
    }
  });
}

export function fetchRemoveGroupMember(params: { groupId: string; targetUserId: string }) {
  return request<undefined>({
    url: '/fe/im/group/removeMember',
    method: 'post',
    params: { groupId: params.groupId, targetUserId: params.targetUserId }
  });
}

export function fetchSetGroupRole(data: { userIds: string; position: string; groupId: string }) {
  return request<undefined>({
    url: '/fe/im/group/role',
    method: 'post',
    params: { groupId: data.groupId, userIds: data.userIds, position: data.position }
  });
}

export function fetchSetGroupMute(data: { groupId: string; userId: string; isEstoppel: string }) {
  return request<undefined>({
    url: '/fe/im/group/mute',
    method: 'post',
    params: { groupId: data.groupId, userId: data.userId, isEstoppel: String(data.isEstoppel) }
  });
}

export function fetchMyGroups(_params?: { userId?: string }) {
  return request<Group[]>({
    url: '/fe/im/group/list',
    method: 'get'
  });
}

export function fetchLeaveGroup(data: { groupId: string }) {
  return request<undefined>({
    url: '/fe/im/group/leave',
    method: 'post',
    params: { groupId: data.groupId }
  });
}

/** ========== 系统消息接口 ========== */

export function fetchSysMessages(_params?: { userId?: string }) {
  return request<SysMessage[]>({
    url: '/fe/im/sysmsg/list',
    method: 'get'
  });
}

export function fetchSysMsgUnreadCount(_params?: { userId?: string }) {
  return request<number>({
    url: '/fe/im/sysmsg/unread',
    method: 'get'
  });
}

export function fetchMarkSysMsgRead(params: { msgId: string }) {
  return request<undefined>({
    url: '/fe/im/sysmsg/read',
    method: 'post',
    params: { msgId: params.msgId }
  });
}

export function fetchMarkAllSysMsgRead(_params?: { userId?: string }) {
  return request<undefined>({
    url: '/fe/im/sysmsg/readAll',
    method: 'post'
  });
}

/** ========== 联系人接口 ========== */

export function fetchDeptUserData(_params: { type: ContactCategory; name?: string; pageSize?: number }) {
  return request<ContactCategoryData[]>({
    url: '/admin/userselector/tree',
    method: 'get'
  });
}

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

export function fetchSetUserFavcate(data: { adduserids?: string[]; deluserids?: string[] }) {
  return request<undefined>({
    url: '/admin/userselector/setfavuser',
    method: 'post',
    data
  });
}

/** ========== 小助手相关 ========== */

export function fetchAssistantSetting(params?: { userId?: string; assistantId?: string }) {
  return request<AssistantSetting>({
    url: '/fe/im/assistant/setting',
    method: 'get',
    params: { assistantId: params?.assistantId }
  });
}

export function fetchAutoTip(params: { keyWord: string; selectedId: string }) {
  return request<SearchTip[]>({
    url: '/fe/im/assistant/tips',
    method: 'get',
    params: { keyword: params.keyWord, assistantId: params.selectedId }
  });
}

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
  return request<undefined>({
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
