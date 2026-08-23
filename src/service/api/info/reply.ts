/**
 * 信息平台 - 回复 API
 * 对应后端 InfoReplyController（/fe/info-c/reply/*）
 */
import { request } from '@/service/request';
import type { InfoPageResult, InfoReply, InfoReplySave } from './types';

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