/**
 * 信息平台 - 回复 API
 * 对应后端 InfoReplyController（/fe/info-c/reply/*）
 */
import { request } from '@/service/request';
import type { InfoAudit, InfoPageResult, InfoReply, InfoReplySave } from './types';

/** 一级回复分页（replyChildren 内含二级回复，默认只看审核通过） */
export function fetchInfoReplyPage(articleId: string, pageNo = 1, pageSize = 20) {
  return request<InfoPageResult<InfoReply>>({
    url: `/fe/info-c/reply/page/${articleId}`,
    method: 'get',
    params: { pageNo, pageSize }
  });
}

/** 新增回复（回复/追评，replyId 填一级回复ID即二级回复） */
export function saveInfoReply(data: InfoReplySave) {
  return request<string>({
    url: '/fe/info-c/reply/add',
    method: 'post',
    data
  });
}

/** 删除回复（本人，级联删除子回复） */
export function deleteInfoReply(id: string) {
  return request<void>({
    url: `/fe/info-c/reply/delete/${id}`,
    method: 'post'
  });
}

/** 回复详情 */
export function fetchInfoReplyDetail(id: string) {
  return request<InfoReply>({
    url: `/fe/info-c/reply/detail/${id}`,
    method: 'get'
  });
}

/** 回复点赞/取消点赞（幂等切换，返回 1=已点赞 0=已取消） */
export function saveInfoReplyLike(replyId: string) {
  return request<number>({
    url: `/fe/info-c/reply/like/${replyId}`,
    method: 'post'
  });
}

/** 审核回复（管理端） */
export function saveInfoReplyAudit(data: InfoAudit) {
  return request<void>({
    url: '/fe/info-c/reply/audit',
    method: 'post',
    data
  });
}

/** 置顶回复（flag: 1置顶 0取消） */
export function saveInfoReplyTop(id: string, flag: string) {
  return request<void>({
    url: `/fe/info-c/reply/top/${id}`,
    method: 'post',
    params: { flag }
  });
}

/** 加精回复（flag: 1加精 0取消） */
export function saveInfoReplyElite(id: string, flag: string) {
  return request<void>({
    url: `/fe/info-c/reply/elite/${id}`,
    method: 'post',
    params: { flag }
  });
}

/** 采纳/取消采纳回复（flag: 1采纳 0取消；仅文章作者本人或管理员可操作，后端已校验） */
export function saveInfoReplyAccept(id: string, flag: string) {
  return request<void>({
    url: `/fe/info-c/reply/accept/${id}`,
    method: 'post',
    params: { flag }
  });
}
