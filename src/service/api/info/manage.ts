/**
 * 信息平台 - 管理 API（审核/置顶/加精/轮播）
 * 对应后端 InfoManageController（/fe/info-c/manage/*）
 */
import { request } from '@/service/request';
import type { InfoArticle, InfoArticleQuery, InfoAudit, InfoPageResult, InfoPendingCount } from './types';

/** 管理端文章分页（queryType=manage，含未审核文章） */
export function fetchInfoManagePage(query: InfoArticleQuery) {
  return request<InfoPageResult<InfoArticle>>({
    url: '/fe/info-c/manage/page',
    method: 'get',
    params: { ...query, queryType: 'manage' }
  });
}

/** 审核待办统计 */
export function fetchInfoPendingCount() {
  return request<InfoPendingCount>({
    url: '/fe/info-c/manage/pending-count',
    method: 'get'
  });
}

/** 审核文章（通过/拒绝） */
export function saveInfoAudit(data: InfoAudit) {
  return request<void>({
    url: '/fe/info-c/manage/audit',
    method: 'post',
    data
  });
}

/** 置顶/取消置顶（flag: 0否 1是） */
export function saveInfoTop(id: string, flag: string) {
  return request<void>({
    url: `/fe/info-c/manage/top/${id}`,
    method: 'post',
    params: { flag }
  });
}

/** 加精/取消加精（flag: 0否 1是） */
export function saveInfoElite(id: string, flag: string) {
  return request<void>({
    url: `/fe/info-c/manage/elite/${id}`,
    method: 'post',
    params: { flag }
  });
}

/** 轮播/取消轮播（flag: 0否 1是） */
export function saveInfoBanner(id: string, flag: string) {
  return request<void>({
    url: `/fe/info-c/manage/banner/${id}`,
    method: 'post',
    params: { flag }
  });
}

/** 统计数据（栏目分布、近7天趋势、热门排行） */
export function fetchInfoStat() {
  return request<{
    columnData: { name: string; value: number }[];
    trendData: { date: string; value: number }[];
    topLike: { id: string; title: string; likeCount: number; readCount: number }[];
  }>({
    url: '/fe/info-c/manage/stat',
    method: 'get'
  });
}
