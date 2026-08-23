/**
 * 系统设计 - IM 消息相关 API
 * @author chenweihua
 */
import { request } from '@/service/request';

/**
 * 获取会话列表
 * 20260807-迁移到 V2：/admin/mmLayIMData/findListLayimUser → GET /fe/im/session/list
 * V2 不接收 type 参数（后端按当前登录用户返回全部会话），保留入参仅为兼容旧调用方。
 */
export function getMsgList(_params?: { type?: string }) {
  return request<any>({
    url: '/fe/im/session/list',
    method: 'get',
  });
}

/**
 * 获取更多历史消息
 * 20260807-迁移到 V2：/admin/mmLayIMData/getUserChatlogLimitNum → GET /fe/im/message/history
 * 参数修复：旧接口用 id/num，V2 用 toUserId/limit（type 默认 friend，limit 默认 50）。
 */
export function getMoreMsg(params: {
  toUserId: string;
  type?: string;
  page?: number;
  limit?: number;
  msgId?: string;
}) {
  return request<any>({
    url: '/fe/im/message/history',
    method: 'get',
    params: {
      toUserId: params.toUserId,
      type: params.type || 'friend',
      msgId: params.msgId,
      limit: params.limit || 20,
    },
  });
}

/**
 * 获取机构/联系人数据 - j前端兼容
 * 使用 /admin/userselector/tree 和 /admin/userselector/list
 */
export function getUserSelectorTree() {
  return request<any>({
    url: '/admin/userselector/tree',
    method: 'get',
  });
}

export function getUserSelectorList(params: { id?: string; pageSize?: number }) {
  return request<any>({
    url: '/admin/userselector/list',
    method: 'get',
    params,
  });
}

/**
 * 设置收藏联系人
 */
export function setUserFavcate(data: { adduserids?: string[]; deluserids?: string[] }) {
  return request<any>({
    url: '/admin/userselector/setfavuser',
    method: 'post',
    data,
  });
}

/**
 * 设置常用联系人
 */
export function setUserSelectorOftenuser(data: { adduserids?: string[]; deluserids?: string[] }) {
  return request<any>({
    url: '/admin/userselector/setoftenuser',
    method: 'post',
    data,
  });
}
