/**
 * FlowEngine IM API（views 薄封装）
 *
 * 权威入口：`@/service/api/im-api.ts` / `im-message.ts` / `im-social.ts` / `im-contacts.ts`。
 * 本文件：re-export + `fetch*` 适配层。
 * @author chenweihua
 */

import {
  deleteSession as serviceDeleteSession,
  getChatHistory as serviceGetChatHistory,
  getMsgReadInfo as serviceGetMsgReadInfo,
  getUnreadCount as serviceGetUnreadCount,
  getUnreadMessages as serviceGetUnreadMessages,
  getUnreadSessions as serviceGetUnreadSessions,
  markAsRead as serviceMarkAsRead,
  recallMessage as serviceRecallMessage,
  sendMessageBody as serviceSendMessageBody
} from '@/service/api/im-message';
import {
  cancelMsgTop as serviceCancelMsgTop,
  disbandGroup as serviceDisbandGroup,
  getGroupChatList as serviceGetGroupChatList,
  getSessionList as serviceGetSessionList,
  markSessionUnread as serviceMarkSessionUnread,
  setMsgTop as serviceSetMsgTop,
  setNotDisturb as serviceSetNotDisturb,
  setUnread as serviceSetUnread
} from '@/service/api/im-api';
import {
  getDeptUserData as serviceGetDeptUserData,
  getUserSelectorList as serviceGetUserSelectorList,
  setUserFavcate as serviceSetUserFavcate
} from '@/service/api/im-contacts';
import {
  addAttention as serviceAddAttention,
  addGroupMember as serviceAddGroupMember,
  createGroup as serviceCreateGroup,
  getAssistantSetting as serviceGetAssistantSetting,
  getAssistantTips as serviceGetAssistantTips,
  getAttentionList as serviceGetAttentionList,
  getGroupAvailableMembers as serviceGetGroupAvailableMembers,
  getGroupCreateCandidates as serviceGetGroupCreateCandidates,
  getGroupInfo as serviceGetGroupInfo,
  getGroupMembers as serviceGetGroupMembers,
  getSensitiveWordConfig as serviceGetSensitiveWordConfig,
  getSysMessages as serviceGetSysMessages,
  getSysMsgUnreadCount as serviceGetSysMsgUnreadCount,
  leaveGroup as serviceLeaveGroup,
  markAllSysMsgRead as serviceMarkAllSysMsgRead,
  markSysMsgRead as serviceMarkSysMsgRead,
  removeAttention as serviceRemoveAttention,
  removeAttentionSession as serviceRemoveAttentionSession,
  removeGroupMember as serviceRemoveGroupMember,
  setGroupMute as serviceSetGroupMute,
  setGroupRole as serviceSetGroupRole,
  submitAssistantFeedback as serviceSubmitAssistantFeedback,
  updateGroup as serviceUpdateGroup
} from '@/service/api/im-social';
import type { request } from '@/service/request';
import type {
  AssistantSetting,
  Contact,
  ContactCategory,
  CreateGroupParams,
  Group,
  GroupMember,
  Message,
  ReadRecord,
  SearchTip,
  SendMessageParams,
  Session,
  SysMessage
} from '../types/im.d.ts';

// 20261106-chenweihua：sendMsg 已从 im-message.ts 移除（去重复实现），
// 权威实现统一在 `@/service/api/im-api.ts`，这里改从该模块转出，保持本文件对外 API 不变
export {
  sendMessageBody,
  recallMessage,
  markAsRead,
  deleteSession,
  getOfflineMessages,
  getChatHistory,
  getUnreadCount,
  getUnreadMessages,
  getMsgReadInfo,
  getUnreadSessions,
  checkWithdraw,
  searchMessages
} from '@/service/api/im-message';

export {
  sendMsg,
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

export {
  addAttention,
  removeAttention,
  removeAttentionSession,
  getAttentionList,
  getGroupCreateCandidates,
  getGroupInfo,
  getGroupMembers,
  getGroupAvailableMembers,
  createGroup,
  updateGroup,
  addGroupMember,
  removeGroupMember,
  setGroupRole,
  setGroupMute,
  leaveGroup,
  getSysMessages,
  getSysMsgUnreadCount,
  markSysMsgRead,
  markAllSysMsgRead,
  getAssistantSetting,
  getAssistantTips,
  submitAssistantFeedback,
  getSensitiveWordConfig
} from '@/service/api/im-social';

export { getDeptUserData, getUserSelectorList, setUserFavcate } from '@/service/api/im-contacts';

/** ========== 敏感词配置 ========== */

export interface SensitiveWordConfig {
  enabled: boolean;
  replaceChar: string;
  words: string[];
}

export function fetchSensitiveWordConfig() {
  return serviceGetSensitiveWordConfig() as ReturnType<typeof request<SensitiveWordConfig>>;
}

/** ========== 消息相关 ========== */

export function fetchSendMessage(data: SendMessageParams) {
  return serviceSendMessageBody(data as unknown as Record<string, unknown>) as ReturnType<typeof request<undefined>>;
}

export function fetchChatHistory(params: {
  toUserId: string;
  type?: 'friend' | 'group';
  msgId?: string;
  limit?: number;
  direction?: 'before' | 'after';
}) {
  return serviceGetChatHistory({
    toUserId: params.toUserId,
    type: params.type || 'friend',
    msgId: params.msgId,
    limit: params.limit || 20,
    direction: params.direction || 'before'
  }) as ReturnType<typeof request<Message[]>>;
}

export function fetchChatHistoryCompat(params: {
  toUserId: string;
  type?: 'friend' | 'group';
  msgId?: string;
  limit?: number;
  direction?: 'before' | 'after';
}) {
  return fetchChatHistory(params);
}

export function fetchMarkAsRead(params: { userId?: string; fromUserId: string; type?: 'friend' | 'group' }) {
  return serviceMarkAsRead({ fromUserId: params.fromUserId, type: params.type || 'friend' });
}

export function fetchWithdrawMessage(params: { msgId: string; operatorUserId?: string }) {
  return serviceRecallMessage({ msgId: params.msgId });
}

export function fetchUnreadCount(_params?: { userId?: string }) {
  return serviceGetUnreadCount() as ReturnType<typeof request<number>>;
}

export function fetchMsgReadInfo(params: { msgId: string }) {
  // 20261022-底层 getMsgReadInfo 已改成批量入参（ids 逗号分隔），
  // 这里是旧的单条兼容口，包一层数组保持调用方签名不变
  return serviceGetMsgReadInfo({ msgIds: [params.msgId] }) as ReturnType<typeof request<ReadRecord[]>>;
}

/** ========== 会话相关 ========== */

export function fetchSessionList(_params?: { userId?: string }) {
  return serviceGetSessionList();
}

export function fetchDeleteSession(params: { toUserId: string; type?: 'friend' | 'group' }) {
  return serviceDeleteSession({ toUserId: params.toUserId, type: params.type || 'friend' });
}

export function fetchSetNotDisturb(params: { notDisturb: string; toUserId: string; type?: 'friend' | 'group' }) {
  const isDisturb = String(params.notDisturb) === '1' || String(params.notDisturb) === 'true';
  return serviceSetNotDisturb({
    toUserId: params.toUserId,
    isDisturb,
    type: params.type || 'friend'
  });
}

export function fetchAllUnreadSessions(_params?: { userId?: string }) {
  return serviceGetUnreadSessions() as ReturnType<typeof request<Session[]>>;
}

export function fetchAllUnreadMessages(_params?: { userId?: string }) {
  return serviceGetUnreadMessages() as ReturnType<typeof request<Message[]>>;
}

export function fetchSetUnread(params: { readStatus?: string; toUserId: string; type?: 'friend' | 'group' }) {
  return serviceSetUnread({ toUserId: params.toUserId, type: params.type || 'friend' });
}

export function fetchMarkUnread(params: { toUserId: string; badge?: number; type?: 'friend' | 'group' }) {
  return serviceMarkSessionUnread({
    toUserId: params.toUserId,
    type: params.type || 'friend',
    badge: params.badge && params.badge > 0 ? params.badge : 1
  });
}

export function fetchPinSession(params: { userId?: string; toUserId: string; type?: 'friend' | 'group' }) {
  return serviceSetMsgTop({ toUserId: params.toUserId, type: params.type || 'friend' });
}

export function fetchUnpinSession(params: { userId?: string; toUserId: string; type?: 'friend' | 'group' }) {
  return serviceCancelMsgTop({ toUserId: params.toUserId, type: params.type || 'friend' });
}

/** ========== 关注/好友接口 ========== */

export function fetchAddAttention(toUserId: string) {
  return serviceAddAttention(toUserId);
}

export function fetchDeleteAttention(toUserId: string) {
  return serviceRemoveAttention(toUserId);
}

export function fetchRemoveSession(toUserId: string) {
  return serviceRemoveAttentionSession(toUserId);
}

export function fetchAttentionList(_params?: { userId?: string }) {
  return serviceGetAttentionList() as ReturnType<typeof request<Contact[]>>;
}

export function fetchAddGroupUserList(_params?: { userId?: string }) {
  return serviceGetGroupCreateCandidates() as ReturnType<typeof request<string[]>>;
}

/** ========== 群组接口 ========== */

export function fetchGroupInfo(params: { groupId: string }) {
  return serviceGetGroupInfo(params) as ReturnType<typeof request<Group>>;
}

export function fetchGroupMembers(params: { groupId: string }) {
  return serviceGetGroupMembers(params) as ReturnType<typeof request<GroupMember[]>>;
}

export function fetchAppendGroupUser(params: { groupId: string }) {
  return serviceGetGroupAvailableMembers(params) as ReturnType<typeof request<GroupMember[]>>;
}

export function fetchCreateGroup(data: CreateGroupParams) {
  const raw = data as unknown as Record<string, any>;
  const toCsv = (v: any) => (Array.isArray(v) ? v.join(',') : (v ?? ''));
  return serviceCreateGroup({
    groupName: raw.groupName ?? raw.name,
    memberIds: toCsv(raw.memberIds ?? raw.userIds ?? raw.ids),
    memberNames: toCsv(raw.memberNames ?? raw.userNames)
  }) as ReturnType<typeof request<Group>>;
}

export function fetchUpdateGroup(data: { groupId: string; groupName?: string; groupAvatar?: string }) {
  return serviceUpdateGroup(data);
}

export function fetchDisbandGroup(params: { groupId: string }) {
  return serviceDisbandGroup({ groupId: params.groupId });
}

export function fetchAddGroupMember(data: { groupId: string; userId: string; userName?: string; userAvatar?: string }) {
  return serviceAddGroupMember({
    groupId: data.groupId,
    memberIds: data.userId,
    memberNames: data.userName || ''
  });
}

export function fetchRemoveGroupMember(params: { groupId: string; targetUserId: string }) {
  return serviceRemoveGroupMember(params);
}

export function fetchSetGroupRole(data: { userIds: string; position: string; groupId: string }) {
  return serviceSetGroupRole(data);
}

export function fetchSetGroupMute(data: { groupId: string; userId: string; isEstoppel: string }) {
  return serviceSetGroupMute(data);
}

export function fetchMyGroups(_params?: { userId?: string }) {
  return serviceGetGroupChatList();
}

export function fetchLeaveGroup(data: { groupId: string }) {
  return serviceLeaveGroup(data);
}

/** ========== 系统消息接口 ========== */

export function fetchSysMessages(_params?: { userId?: string }) {
  return serviceGetSysMessages() as ReturnType<typeof request<SysMessage[]>>;
}

export function fetchSysMsgUnreadCount(_params?: { userId?: string }) {
  return serviceGetSysMsgUnreadCount() as ReturnType<typeof request<number>>;
}

export function fetchMarkSysMsgRead(params: { msgId: string }) {
  return serviceMarkSysMsgRead(params);
}

export function fetchMarkAllSysMsgRead(_params?: { userId?: string }) {
  return serviceMarkAllSysMsgRead();
}

/** ========== 联系人接口 ========== */

export function fetchDeptUserData(_params: { type: ContactCategory; name?: string; pageSize?: number }) {
  return serviceGetDeptUserData();
}

export function fetchUserSelectorList(params: {
  name?: string;
  keyword?: string;
  deptId?: string;
  pageNum?: number;
  pageSize?: number;
}) {
  return serviceGetUserSelectorList(params) as ReturnType<typeof request<Contact[]>>;
}

export function fetchSetUserFavcate(data: { adduserids?: string[]; deluserids?: string[] }) {
  return serviceSetUserFavcate(data);
}

/** ========== 小助手相关 ========== */

export function fetchAssistantSetting(params?: { userId?: string; assistantId?: string }) {
  return serviceGetAssistantSetting({ assistantId: params?.assistantId }) as ReturnType<
    typeof request<AssistantSetting>
  >;
}

export function fetchAutoTip(params: { keyWord: string; selectedId: string }) {
  return serviceGetAssistantTips({
    keyword: params.keyWord,
    assistantId: params.selectedId
  }) as ReturnType<typeof request<SearchTip[]>>;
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
  return serviceSubmitAssistantFeedback({
    sessionId: data.sessionId || data.imAutoReplyExpandSettingId || '',
    rating: data.rating ?? 0,
    comment: data.content || data.inputContent || '',
    resolved: data.resolved ?? false
  });
}
