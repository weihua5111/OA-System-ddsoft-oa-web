/**
 * Wecom IM API 服务层
 * 对接 RuoYi-Vue-Plus-5.X /fe/im/* 端点
 */
import { request } from '@/service/request';
import type {
  AnnouncementItem,
  GroupFilePage,
  ImContactData,
  ImGroup,
  ImGroupInvite,
  ImMessage,
  ImSession,
  ImUserInfo,
  SendMessageCommand
} from '../types/im';

// 会话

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

/** 设置免打扰（type 默认 friend；改为对象参数以消除 default-param-last） */
export function fetchSetNotDisturb(params: { toUserId: string; type?: string; notDisturb: boolean }) {
  return request.post('/fe/im/session/notDisturb', null, { params: { type: 'friend', ...params } });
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

// 消息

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

// 群组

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

/**
 * 更新群信息
 * 20261109 修复：后端 /fe/im/group/update 使用 @RequestParam（query 参数 groupId/groupName/groupAvatar），
 * 原实现放 body 且字段名不匹配，导致改名不生效。
 */
export function fetchUpdateGroup(groupId: string, groupName?: string, groupAvatar?: string) {
  return request.put('/fe/im/group/update', null, { params: { groupId, groupName, groupAvatar } });
}

/** 设置群成员角色（2-管理员 3-普通成员；群主必须走转让接口） */
export function fetchSetGroupRole(groupId: string, userIds: string, position: string) {
  return request.post('/fe/im/group/role', null, { params: { groupId, userIds, position } });
}

/** 20261109：转让群主（仅群主可操作，转让后原群主降为普通成员） */
export function fetchTransferGroupOwner(groupId: string, newOwnerId: string) {
  return request.post('/fe/im/group/transferOwner', null, { params: { groupId, newOwnerId } });
}

/** 设置群禁言 */
/**
 * 设置群成员禁言
 * 20261109 修复：后端参数名为 isEstoppel（0-否 1-是），原实现传 mute 导致后端收不到值。
 */
export function fetchSetGroupMute(groupId: string, userId: string, mute: boolean) {
  return request.post('/fe/im/group/mute', null, {
    params: { groupId, userId, isEstoppel: mute ? '1' : '0' }
  });
}

/** 20261109：开启/关闭全员禁言（仅群主；开启后普通成员不能发言） */
export function fetchSetGroupAllMute(groupId: string, allMuted: boolean) {
  return request.post('/fe/im/group/allMute', null, { params: { groupId, allMuted } });
}

/** 获取可拉入群的用户 */
export function fetchAvailableMembers(groupId: string) {
  return request.get('/fe/im/group/availableMembers', { params: { groupId } });
}

/**
 * 20261109：群文件列表（仅群成员可见）。
 * 群聊中发送的图片/视频/文件由后端归档到群文件夹，权限按「是否群成员」动态判定。
 */
export function fetchGroupFiles(params: { groupId: string; keyword?: string; pageNo?: number; pageSize?: number }) {
  return request.get<GroupFilePage>('/fe/im/group/files', { params });
}

/** 20261109：回填历史群文件（仅群主，幂等） */
export function fetchBackfillGroupFiles(groupId: string) {
  return request.post('/fe/im/group/files/backfill', null, { params: { groupId } });
}

// 群邀请链接 / 二维码（20261206-chenweihua）

/** 生成（或复用）群邀请链接：仅群主/管理员，已有有效链接时返回同一条 */
export function fetchCreateGroupInvite(groupId: string) {
  return request.post<ImGroupInvite>('/fe/im/group/invite/create', null, { params: { groupId } });
}

/** 查看邀请信息：扫码/打开链接后展示群名、人数、邀请人 */
export function fetchGroupInviteInfo(token: string) {
  return request.get<ImGroupInvite>('/fe/im/group/invite/info', { params: { token } });
}

/** 凭邀请链接入群（幂等：已是成员时直接返回群信息） */
export function fetchJoinGroupByInvite(token: string) {
  return request.post<ImGroupInvite>('/fe/im/group/invite/join', null, { params: { token } });
}

// 群公告

/** 群公告列表（后端按发布时间倒序，第一条即最新） */
export function fetchAnnouncementList(groupId: string) {
  return request.get<AnnouncementItem[]>('/fe/im/announcement/list', { params: { groupId } });
}

/** 发布群公告（仅群主/管理员） */
export function fetchPublishAnnouncement(groupId: string, content: string) {
  return request.post('/fe/im/announcement/publish', null, { params: { groupId, content } });
}

/** 20261109：标记群公告已读（幂等，重复调用不重复计已读人数） */
export function fetchMarkAnnouncementRead(groupId: string, announcementId: string) {
  return request.post('/fe/im/announcement/read', null, { params: { groupId, announcementId } });
}

/** 20261206-chenweihua：删除群公告（仅群主/管理员，后端按公告所属群校验权限） */
export function fetchDeleteAnnouncement(id: string) {
  return request.delete('/fe/im/announcement/delete', { params: { id } });
}

// 通讯录

/** 获取通讯录数据 */
// 20260807-修正错位 URL：旧 /admin/mmLayIMData/getDeptUserData 已下线，迁移到 V2：GET /admin/userselector/tree
export function fetchDeptUserData() {
  return request.get<ImContactData>('/admin/userselector/tree');
}
