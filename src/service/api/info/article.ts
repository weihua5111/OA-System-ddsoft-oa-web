/**
 * 信息平台 - 文章 API
 * 对应后端 InfoArticleController（/fe/info-c/article/*）
 */
import { request } from '@/service/request';
import type {
  InfoArticle,
  InfoArticleLog,
  InfoArticleQuery,
  InfoArticleRead,
  InfoArticleSave,
  InfoPageResult
} from './types';

/** 文章分页列表（queryType 区分 portal 门户 / manage 管理端 / all 不限） */
export function fetchInfoArticlePage(query: InfoArticleQuery) {
  return request<InfoPageResult<InfoArticle>>({
    url: '/fe/info-c/article/page',
    method: 'get',
    params: query
  });
}

/** 我的文章（作者维度分页） */
export function fetchInfoMyArticles(keyword?: string, pageNo = 1, pageSize = 20) {
  return request<InfoPageResult<InfoArticle>>({
    url: '/fe/info-c/article/my',
    method: 'get',
    params: { keyword, pageNo, pageSize }
  });
}

/** 文章详情（含当前用户点赞/收藏状态） */
export function fetchInfoArticleDetail(id: string) {
  return request<InfoArticle>({
    url: `/fe/info-c/article/detail/${id}`,
    method: 'get'
  });
}

/** 发布文章（返回新文章ID） */
export function saveInfoArticlePublish(data: InfoArticleSave) {
  return request<string>({
    url: '/fe/info-c/article/publish',
    method: 'post',
    data
  });
}

/** 编辑文章（作者本人） */
export function saveInfoArticleUpdate(data: InfoArticleSave) {
  return request<void>({
    url: '/fe/info-c/article/update',
    method: 'post',
    data
  });
}

/** 删除文章（作者本人） */
export function deleteInfoArticle(id: string) {
  return request<void>({
    url: `/fe/info-c/article/delete/${id}`,
    method: 'post'
  });
}

/** 分享计数 +1 */
export function saveInfoArticleShare(id: string) {
  return request<void>({
    url: `/fe/info-c/article/share/${id}`,
    method: 'post'
  });
}

/** 文章操作日志（新建/编辑/审核/删除逐条留痕，按操作时间倒序） */
export function fetchInfoArticleLogs(id: string) {
  return request<InfoArticleLog[]>({
    url: `/fe/info-c/article/logs/${id}`,
    method: 'get'
  });
}

/** 文章阅读明细（逐人阅读记录，按阅读时间倒序） */
export function fetchInfoArticleReads(id: string) {
  return request<InfoArticleRead[]>({
    url: `/fe/info-c/article/reads/${id}`,
    method: 'get'
  });
}
