/**
 * 信息平台 - 管理 API（审核/置顶/加精/轮播）
 * 对应后端 InfoManageController（/fe/info-c/manage/*）
 */
import { request } from '@/service/request';
import type {
  InfoArticle,
  InfoArticleQuery,
  InfoAudit,
  InfoBatchAudit,
  InfoBatchResult,
  InfoPageResult,
  InfoPendingCount
} from './types';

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

/**
 * 批量审核（整批同一结论）
 * 后端逐条写审核日志，单条业务冲突（文章已被删除等）进 failed 而不整批回滚，
 * 所以调用方必须把 failed 的数量与原因展示出来，不能只报「成功」。
 */
export function saveInfoBatchAudit(data: InfoBatchAudit) {
  return request<InfoBatchResult>({
    url: '/fe/info-c/manage/batch/audit',
    method: 'post',
    data
  });
}

/** 批量删除（管理端运营删除，不要求是作者本人） */
export function deleteInfoBatch(ids: string[]) {
  return request<InfoBatchResult>({
    url: '/fe/info-c/manage/batch/delete',
    method: 'post',
    data: ids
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

/** 统计图上的一个点（栏目分布 / 类型分布） */
export interface InfoStatPoint {
  name: string;
  value: number;
}

/** 近 7 天趋势上的一个点 */
export interface InfoStatTrendPoint {
  date: string;
  value: number;
}

/** 点赞/收藏排行上的一条文章（收藏排行额外带 collectCount） */
export interface InfoStatTopItem {
  id: string;
  title: string;
  likeCount: number;
  readCount: number;
}

/**
 * 收藏排行的元素：比点赞排行多一个 collectCount。
 * 单独命名是因为消费方要按回调参数类型标注（transform 返回 any，泛型不传导），
 * 写成内联交叉类型没法在 .map 上复用。
 */
export interface InfoStatTopCollectItem extends InfoStatTopItem {
  collectCount: number;
}

/**
 * 统计数据返回体（栏目分布、类型分布、近7天趋势、点赞/收藏排行）
 *
 * 键名与后端 InfoArticleServiceImpl#stat 的 result.put 一一对应；数值受全局 Jackson
 * write-numbers-as-strings 影响，实际下发是字符串，消费方必须 Number() 化后再参与运算。
 */
export interface InfoStatResult {
  columnData: InfoStatPoint[];
  classData: InfoStatPoint[];
  trendData: InfoStatTrendPoint[];
  topLike: InfoStatTopItem[];
  topCollect: InfoStatTopCollectItem[];
}

export function fetchInfoStat() {
  return request<InfoStatResult>({
    url: '/fe/info-c/manage/stat',
    method: 'get'
  });
}
