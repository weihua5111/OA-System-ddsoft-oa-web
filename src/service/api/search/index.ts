/**
 * 全局搜索 API 服务
 * FlowEngine 工具与配置模块 *
 * 生成时间：2026-04-02
 */
import { request } from '@/service/request';
import type {
  SearchParams,
  SearchResult,
  SearchHistory,
  SearchFavorite,
  FavoriteParams
} from '@/types/api/search';

/**
 * 全局搜索
 */
export function fetchSearch(params: SearchParams) {
  return request<SearchResult>({
    url: '/portal/search',
    method: 'get',
    params
  });
}

/**
 * 获取搜索历史
 */
export function fetchSearchHistory(userId: string, limit = 20) {
  return request<SearchHistory[]>({
    url: '/portal/search/history',
    method: 'get',
    params: { userId, limit }
  });
}

/**
 * 获取搜索收藏
 */
export function fetchSearchFavorites(userId: string) {
  return request<SearchFavorite[]>({
    url: '/portal/search/favorite',
    method: 'get',
    params: { userId }
  });
}

/**
 * 收藏搜索关键词 */
export function addSearchFavorite(params: FavoriteParams) {
  return request<number>({
    url: '/portal/search/favorite',
    method: 'post',
    params
  });
}

/**
 * 取消收藏
 */
export function removeSearchFavorite(id: number, userId: string) {
  return request<void>({
    url: `/portal/search/favorite/${id}`,
    method: 'delete',
    params: { userId }
  });
}

/**
 * 删除单条搜索历史
 */
export function deleteSearchHistory(userId: string, keyword: string) {
  return request<void>({
    url: '/portal/search/history',
    method: 'delete',
    params: { userId, keyword }
  });
}

/**
 * 清空搜索历史
 */
export function clearSearchHistory(userId: string) {
  return request<void>({
    url: '/portal/search/history/all',
    method: 'delete',
    params: { userId }
  });
}

/**
 * 清空搜索收藏
 */
export function clearSearchFavorites(userId: string) {
  return request<void>({
    url: '/portal/search/favorite/all',
    method: 'delete',
    params: { userId }
  });
}
