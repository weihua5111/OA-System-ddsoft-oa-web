/**
 * IM 群组 / 关注 / 系统消息 / 助手 API（权威入口）
 * views 层仅再导出或薄包装。
 */
import { request } from '@/service/request';

/** 关注 */

export function addAttention(toUserId: string) {
  return request({
    url: '/fe/im/attention/add',
    method: 'post',
    params: { toUserId }
  });
}

export function removeAttention(toUserId: string) {
  return request({
    url: '/fe/im/attention/remove',
    method: 'delete',
    params: { toUserId }
  });
}

export function removeAttentionSession(toUserId: string) {
  return request({
    url: '/fe/im/attention/session',
    method: 'delete',
    params: { toUserId }
  });
}

export function getAttentionList() {
  return request({
    url: '/fe/im/attention/list',
    method: 'get'
  });
}

/** 群组 */

export function getGroupCreateCandidates() {
  return request({
    url: '/fe/im/group/createCandidate',
    method: 'get'
  });
}

export function getGroupInfo(params: { groupId: string }) {
  return request({
    url: '/fe/im/group/info',
    method: 'get',
    params
  });
}

export function getGroupMembers(params: { groupId: string }) {
  return request({
    url: '/fe/im/group/members',
    method: 'get',
    params: { groupId: params.groupId }
  });
}

export function getGroupAvailableMembers(params: { groupId: string }) {
  return request({
    url: '/fe/im/group/availableMembers',
    method: 'get',
    params: { groupId: params.groupId }
  });
}

export function createGroup(params: { groupName?: string; memberIds?: string; memberNames?: string }) {
  return request({
    url: '/fe/im/group/create',
    method: 'post',
    params
  });
}

export function updateGroup(params: { groupId: string; groupName?: string; groupAvatar?: string }) {
  return request({
    url: '/fe/im/group/update',
    method: 'put',
    params
  });
}

export function addGroupMember(params: { groupId: string; memberIds: string; memberNames?: string }) {
  return request({
    url: '/fe/im/group/addMember',
    method: 'post',
    params
  });
}

export function removeGroupMember(params: { groupId: string; targetUserId: string }) {
  return request({
    url: '/fe/im/group/removeMember',
    method: 'post',
    params: { groupId: params.groupId, targetUserId: params.targetUserId }
  });
}

export function setGroupRole(params: { userIds: string; position: string; groupId: string }) {
  return request({
    url: '/fe/im/group/role',
    method: 'post',
    params
  });
}

export function setGroupMute(params: { groupId: string; userId: string; isEstoppel: string }) {
  return request({
    url: '/fe/im/group/mute',
    method: 'post',
    params: {
      groupId: params.groupId,
      userId: params.userId,
      isEstoppel: String(params.isEstoppel)
    }
  });
}

export function leaveGroup(params: { groupId: string }) {
  return request({
    url: '/fe/im/group/leave',
    method: 'post',
    params: { groupId: params.groupId }
  });
}

/** 系统消息 */

export function getSysMessages() {
  return request({
    url: '/fe/im/sysmsg/list',
    method: 'get'
  });
}

export function getSysMsgUnreadCount() {
  return request({
    url: '/fe/im/sysmsg/unread',
    method: 'get'
  });
}

export function markSysMsgRead(params: { msgId: string }) {
  return request({
    url: '/fe/im/sysmsg/read',
    method: 'post',
    params: { msgId: params.msgId }
  });
}

export function markAllSysMsgRead() {
  return request({
    url: '/fe/im/sysmsg/readAll',
    method: 'post'
  });
}

/** 小助手 */

export function getAssistantSetting(params?: { assistantId?: string }) {
  return request({
    url: '/fe/im/assistant/setting',
    method: 'get',
    params: { assistantId: params?.assistantId }
  });
}

export function getAssistantTips(params: { keyword: string; assistantId: string }) {
  return request({
    url: '/fe/im/assistant/tips',
    method: 'get',
    params
  });
}

export function submitAssistantFeedback(params: {
  sessionId: string;
  rating: number;
  comment: string;
  resolved: boolean;
}) {
  return request({
    url: '/fe/im/assistant/feedback',
    method: 'post',
    params
  });
}

/** 敏感词 */

export function getSensitiveWordConfig() {
  return request({
    url: '/fe/im/sensitive-word/config',
    method: 'get'
  });
}

/** 黑名单（20261206-chenweihua）：拦截对方发来的单聊消息 */

/** 拉黑用户（幂等） */
export function addBlacklist(targetUserId: string) {
  return request({
    url: '/fe/im/blacklist/add',
    method: 'post',
    params: { targetUserId }
  });
}

/** 解除拉黑（幂等） */
export function removeBlacklist(targetUserId: string) {
  return request({
    url: '/fe/im/blacklist/remove',
    method: 'delete',
    params: { targetUserId }
  });
}

/** 当前用户是否已拉黑目标用户 */
export function checkBlacklist(targetUserId: string) {
  return request({
    url: '/fe/im/blacklist/check',
    method: 'get',
    params: { targetUserId }
  });
}

/** 举报消息（20261206-chenweihua）：被举报人/会话由后端按 msgId 反查，前端只传消息与原因 */
export function submitMessageReport(params: { msgId: string; reason: string; description?: string }) {
  return request({
    url: '/fe/im/report/submit',
    method: 'post',
    params
  });
}
