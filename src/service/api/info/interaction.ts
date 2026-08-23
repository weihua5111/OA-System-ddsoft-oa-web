/**
 * 信息平台 - 互动 API（点赞/收藏/阅读/公告）
 * 对应后端 InfoInteractionController（/fe/info-c/interact/*）
 */
import { request } from '@/service/request';
import type { InfoArticle, InfoNotice, InfoNoticeSave, InfoPageResult } from './types';

/** 我的收藏（文章，按收藏时间倒序） */
export function fetchInfoCollections(pageNo = 1, pageSize = 20) {
  return request<InfoPageResult<InfoArticle>>({
    url: '/fe/info-c/interact/collections',
    method: 'get',
    params: { pageNo, pageSize }
  });
}

/** 点赞/取消点赞（返回最新点赞数） */
export function saveInfoLike(articleId: string) {
  return request<number>({
    url: `/fe/info-c/interact/like/${articleId}`,
    method: 'post'
  });
}

/** 收藏/取消收藏（返回最新收藏数） */
export function saveInfoCollect(articleId: string) {
  return request<number>({
    url: `/fe/info-c/interact/collect/${articleId}`,
    method: 'post'
  });
}

/** 上报阅读（进详情页时调用，幂等去重） */
export function saveInfoRead(articleId: string) {
  return request<boolean>({
    url: `/fe/info-c/interact/read/${articleId}`,
    method: 'post'
  });
}

/** 个人公告/消息列表 */
export function fetchInfoMyNotices() {
  return request<InfoNotice[]>({
    url: '/fe/info-c/interact/notices',
    method: 'get'
  });
}

/** 公告标记已读 */
export function saveInfoNoticeRead(id: string) {
  return request<void>({
    url: `/fe/info-c/interact/notice/read/${id}`,
    method: 'post'
  });
}

/** 发布全员公告 */
export function saveInfoNoticePublish(data: InfoNoticeSave) {
  return request<string>({
    url: '/fe/info-c/interact/notice/publish',
    method: 'post',
    data
  });
}