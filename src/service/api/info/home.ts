/**
 * 信息平台 - 门户聚合 API
 * 对应后端 InfoHomeController（/fe/info-c/home/*）
 */
import { request } from '@/service/request';
import type {
  InfoArticle,
  InfoArticleQuery,
  InfoColumn,
  InfoHomeIndex,
  InfoNotice,
  InfoPageResult
} from './types';

/** 门户首页聚合数据（轮播/热门/栏目树/未读数，一次请求拉齐首屏） */
export function fetchInfoHomeIndex() {
  return request<InfoHomeIndex>({
    url: '/fe/info-c/home/index',
    method: 'get'
  });
}

/** 门户筛选文章列表（标题关键字/栏目/分类/视频/专题，portal 可见范围过滤） */
export function fetchInfoPortalArticles(query: InfoArticleQuery) {
  return request<InfoPageResult<InfoArticle>>({
    url: '/fe/info-c/home/articles',
    method: 'get',
    params: query
  });
}

/** 热门文章 TopN */
export function fetchInfoHot(limit = 10) {
  return request<InfoArticle[]>({
    url: '/fe/info-c/home/hot',
    method: 'get',
    params: { limit }
  });
}

/** 栏目树（栏目 + 分类） */
export function fetchInfoColumns() {
  return request<InfoColumn[]>({
    url: '/fe/info-c/home/columns',
    method: 'get'
  });
}

/** 公告/消息列表（个人消息 + 全员公告） */
export function fetchInfoNoticeList() {
  return request<InfoNotice[]>({
    url: '/fe/info-c/home/notices',
    method: 'get'
  });
}