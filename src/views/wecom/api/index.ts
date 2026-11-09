/**
 * Wecom IM API 服务层
 * 对接 RuoYi-Vue-Plus-5.X /fe/im/* 端点
 */
import { request } from '@/service/request';
import type {
  AnnouncementItem,
  ImContactData,
  ImGroup,
  ImMessage,
  ImSession,
  ImUserInfo,
  SendMessageCommand
} from '../types/im';

// ==================== 会话 ====================

/** 获取会话列表 */
export function fetchSessionList() {
  return request.get<ImSession[]>('/fe/im/session/list');
}

/** 删除会话 */
export function fetchDeleteSession(toUserId: string, type: string = 'friend') {
  return request.delete('/fe/im/session/delete', { params: { toUserId, type } });
}

/** 置顶会话 */
export function fetchPinSession(toUserId: string, type: string = 'friend') {
  return request.post('/fe/im/session/pin', null, { params: { toUserId, type } });
}

/** 取消置顶 */
export function fetchUnpinSession(toUserId: string, type: string = 'friend') {
  return request.delete('/fe/im/session/unpin', { params: { toUserId, type } });
}

/** 设置免打扰 */
export function fetchSetNotDisturb(toUserId: string, type: string = 'friend', notDisturb: boolean) {
  return request.post('/fe/im/session/notDisturb', null, { params: { toUserId, type, notDisturb } });
}

/** 清空未读 */
export function fetchClearUnread(toUserId: string, type: string = 'friend') {
  return request.post('/fe/im/session/clearUnread', null, { params: { toUserId, type } });
}

/** 获取未读会话列表 */
export function fetchUnreadSessions() {
  return request.get<ImSession[]>('/fe/im/session/unread');
}

/** 获取 IM 用户详情 */
export function fetchIMUserInfo(userId?: string) {
  return request.get<ImUserInfo>('/fe/im/session/userInfo', { params: userId ? { userId } : {} });
}

// ==================== 消息 ====================

/** 发送消息 */
export function fetchSendMessage(data: SendMessageCommand) {
  return request.post<ImMessage>('/fe/im/message/send', data);
}

/** 获取聊天记录 */
export function fetchChatHistory(params: { toUserId: string; type?: string; msgId?: string; limit?: number }) {
  return request.get<ImMessage[]>('/fe/im/message/history', { params });
}

/** 标记已读 */
export function fetchMarkAsRead(fromUserId: string, type: string = 'friend') {
  return request.post('/fe/im/message/read', null, { params: { fromUserId, type } });
}

/** 撤回消息 */
export function fetchWithdrawMessage(msgId: string) {
  return request.post('/fe/im/message/withdraw', null, { params: { msgId } });
}

/** 删除消息 */
export function fetchDeleteMessage(msgId: string) {
  return request.delete('/fe/im/message/delete', { params: { msgId } });
}

/** 获取未读消息数 */
export function fetchUnreadCount() {
  return request.get<number>('/fe/im/message/unread');
}

/** 获取消息已读详情 */
export function fetchMsgReadInfo(msgIds: string) {
  return request.get('/fe/im/message/readInfo', { params: { ids: msgIds } });
}

// ==================== 群组 ====================

/** 获取我的群列表 */
export function fetchMyGroups() {
  return request.get<ImGroup[]>('/fe/im/group/list');
}

/** 获取群信息 */
export function fetchGroupInfo(groupId: string) {
  return request.get<ImGroup>('/fe/im/group/info', { params: { groupId } });
}

/** 获取群成员 */
export function fetchGroupMembers(groupId: string) {
  return request.get('/fe/im/group/members', { params: { groupId } });
}

/** 创建群聊 */
export function fetchCreateGroup(groupName: string, memberIds: string) {
  return request.post('/fe/im/group/create', null, { params: { groupName, memberIds } });
}

/** 添加群成员（后端参数名为 memberIds，逗号分隔） */
export function fetchAddGroupMember(groupId: string, memberIds: string) {
  return request.post('/fe/im/group/addMember', null, { params: { groupId, memberIds } });
}

/**
 * 移除群成员
 * 20261109 修复：后端 @RequestParam 为 targetUserId，原代码传 userId 导致参数缺失、无法移除。
 */
export function fetchRemoveGroupMember(groupId: string, targetUserId: string) {
  return request.post('/fe/im/group/removeMember', null, { params: { groupId, targetUserId } });
}

/** 退出群聊 */
export function fetchLeaveGroup(groupId: string) {
  return request.post('/fe/im/group/leave', null, { params: { groupId } });
}

/** 解散群聊 */
export function fetchDisbandGroup(groupId: string) {
  return request.delete('/fe/im/group/disband', { params: { groupId } });
}

/** 更新群信息 */
export function fetchUpdateGroup(groupId: string, name?: string, avatar?: string) {
  return request.put('/fe/im/group/update', { groupId, name, avatar });
}

/** 设置群成员角色 */
export function fetchSetGroupRole(groupId: string, userIds: string, position: string) {
  return request.post('/fe/im/group/role', null, { params: { groupId, userIds, position } });
}

/** 设置群禁言 */
export function fetchSetGroupMute(groupId: string, userId: string, mute: boolean) {
  return request.post('/fe/im/group/mute', null, { params: { groupId, userId, mute } });
}

/** 获取可拉入群的用户 */
export function fetchAvailableMembers(groupId: string) {
  return request.get('/fe/im/group/availableMembers', { params: { groupId } });
}

// ==================== 群公告 ====================

/** 群公告列表（后端按发布时间倒序，第一条即最新） */
export function fetchAnnouncementList(groupId: string) {
  return request.get<AnnouncementItem[]>('/fe/im/announcement/list', { params: { groupId } });
}

/** 发布群公告（仅群主/管理员） */
export function fetchPublishAnnouncement(groupId: string, content: string) {
  return request.post('/fe/im/announcement/publish', null, { params: { groupId, content } });
}

// ==================== 通讯录 ====================

/** 获取通讯录数据 */
// 20260807-修正错位 URL：旧 /admin/mmLayIMData/getDeptUserData 已下线，迁移到 V2：GET /admin/userselector/tree
export function fetchDeptUserData() {
  return request.get<ImContactData>('/admin/userselector/tree');
}
