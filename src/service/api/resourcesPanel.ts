/**
 * 资源面板 API
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 面板配置 */
export interface PanelConfig {
  id?: string;
  panelKey?: string;
  panelName?: string;
  panelType?: 'resource' | 'application' | 'shortcut';
  panelIcon?: string;
  panelColor?: string;
  layout?: 'grid' | 'list' | 'carousel';
  sortOrder?: number;
  items?: PanelItem[];
}

/** 面板项 */
export interface PanelItem {
  id?: string;
  name?: string;
  description?: string;
  icon?: string;
  iconColor?: string;
  url?: string;
  target?: '_self' | '_blank';
  categoryId?: string;
  tags?: string[];
  visitCount?: number;
  likeCount?: number;
  commentCount?: number;
  status?: 'enabled' | 'disabled';
  sortOrder?: number;
}

/** 面板分类 */
export interface PanelCategory {
  id?: string;
  name?: string;
  description?: string;
  icon?: string;
  sortOrder?: number;
  itemCount?: number;
}

/** ========== 面板配置 API ========== */

/**
 * 获取面板配置
 */
export function fetchPanelConfig(panelKey: string) {
  return request<PanelConfig>({
    url: `/panel/${panelKey}/config`,
    method: 'get'
  });
}

/**
 * 保存面板配置
 */
export function savePanelConfig(data: PanelConfig) {
  return request<void>({
    url: '/panel/config',
    method: 'post',
    data
  });
}

/**
 * 获取面板列表
 */
export function fetchPanelList() {
  return request<PanelConfig[]>({
    url: '/panel/list',
    method: 'get'
  });
}

/** ========== 面板项 API ========== */

/**
 * 获取面板项列表
 */
export function fetchPanelItems(panelKey: string, categoryId?: string) {
  return request<PanelItem[]>({
    url: `/panel/${panelKey}/items`,
    method: 'get',
    params: { categoryId }
  });
}

/**
 * 获取面板项详情
 */
export function fetchPanelItemDetail(id: string) {
  return request<PanelItem>({
    url: `/panel/item/${id}`,
    method: 'get'
  });
}

/**
 * 添加面板项
 */
export function addPanelItem(data: PanelItem) {
  return request<string>({
    url: '/panel/item',
    method: 'post',
    data
  });
}

/**
 * 更新面板项
 */
export function updatePanelItem(data: PanelItem) {
  return request<void>({
    url: '/panel/item',
    method: 'put',
    data
  });
}

/**
 * 删除面板项
 */
export function deletePanelItem(id: string) {
  return request<void>({
    url: `/panel/item/${id}`,
    method: 'delete'
  });
}

/**
 * 排序面板项
 */
export function sortPanelItems(panelKey: string, itemIds: string[]) {
  return request<void>({
    url: `/panel/${panelKey}/items/sort`,
    method: 'put',
    data: itemIds
  });
}

/** ========== 面板分类 API ========== */

/**
 * 获取面板分类列表
 */
export function fetchPanelCategories(panelKey: string) {
  return request<PanelCategory[]>({
    url: `/panel/${panelKey}/categories`,
    method: 'get'
  });
}

/**
 * 添加面板分类
 */
export function addPanelCategory(data: PanelCategory) {
  return request<string>({
    url: '/panel/category',
    method: 'post',
    data
  });
}

/**
 * 更新面板分类
 */
export function updatePanelCategory(data: PanelCategory) {
  return request<void>({
    url: '/panel/category',
    method: 'put',
    data
  });
}

/**
 * 删除面板分类
 */
export function deletePanelCategory(id: string) {
  return request<void>({
    url: `/panel/category/${id}`,
    method: 'delete'
  });
}

/** ========== 统计 API ========== */

/**
 * 获取访问统计
 */
export function fetchVisitStats(panelKey: string, itemId?: string) {
  return request<{
    totalVisits?: number;
    todayVisits?: number;
    weekVisits?: number;
    monthVisits?: number;
    trend?: Array<{ date: string; count: number }>;
  }>({
    url: `/panel/${panelKey}/stats/visit`,
    method: 'get',
    params: { itemId }
  });
}

/**
 * 获取热门资源
 */
export function fetchHotItems(panelKey: string, limit: number = 10) {
  return request<PanelItem[]>({
    url: `/panel/${panelKey}/items/hot`,
    method: 'get',
    params: { limit }
  });
}

/**
 * 获取推荐资源
 */
export function fetchRecommendedItems(panelKey: string, limit: number = 10) {
  return request<PanelItem[]>({
    url: `/panel/${panelKey}/items/recommended`,
    method: 'get',
    params: { limit }
  });
}

/** ========== 用户操作 API ========== */

/**
 * 访问资源
 */
export function recordVisit(itemId: string) {
  return request<void>({
    url: `/panel/item/${itemId}/visit`,
    method: 'post'
  });
}

/**
 * 收藏资源
 */
export function favoriteItem(itemId: string) {
  return request<void>({
    url: `/panel/item/${itemId}/favorite`,
    method: 'post'
  });
}

/**
 * 取消收藏资源
 */
export function unfavoriteItem(itemId: string) {
  return request<void>({
    url: `/panel/item/${itemId}/favorite`,
    method: 'delete'
  });
}

/**
 * 获取用户收藏列表
 */
export function fetchUserFavorites(panelKey: string) {
  return request<PanelItem[]>({
    url: `/panel/${panelKey}/favorites`,
    method: 'get'
  });
}

/**
 * 搜索资源
 */
export function searchPanelItems(panelKey: string, keyword: string, categoryId?: string) {
  return request<PanelItem[]>({
    url: `/panel/${panelKey}/items/search`,
    method: 'get',
    params: { keyword, categoryId }
  });
}
