/**
 * 门户面板 API
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 面板项 */
export interface PortalPanelItem {
  id?: string;
  panelId?: string;
  title?: string;
  subTitle?: string;
  description?: string;
  icon?: string;
  iconColor?: string;
  imageUrl?: string;
  linkUrl?: string;
  linkType?: 'internal' | 'external';
  target?: '_self' | '_blank';
  badge?: string;
  badgeColor?: string;
  categoryId?: string;
  categoryName?: string;
  tags?: string[];
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  publishTime?: string;
  author?: string;
  authorAvatar?: string;
  status?: 'published' | 'draft' | 'archived';
  sortOrder?: number;
}

/** 面板分类 */
export interface PortalPanelCategory {
  id?: string;
  panelId?: string;
  name?: string;
  description?: string;
  icon?: string;
  sortOrder?: number;
  itemCount?: number;
}

/** 面板配置 */
export interface PortalPanelConfig {
  id?: string;
  panelKey?: string;
  panelName?: string;
  panelType?: 'info' | 'application' | 'document' | 'service' | 'custom';
  layout?: 'grid' | 'list' | 'carousel' | 'tabs';
  showHeader?: boolean;
  showMore?: boolean;
  moreLink?: string;
  autoRefresh?: boolean;
  refreshInterval?: number;
  backgroundColor?: string;
  borderRadius?: string;
  padding?: string;
}

/** ========== 面板配置 API ========== */

/**
 * 获取面板配置
 */
export function fetchPortalPanelConfig(panelKey: string) {
  return request<PortalPanelConfig>({
    url: `/portal/panel/${panelKey}/config`,
    method: 'get'
  });
}

/**
 * 保存面板配置
 */
export function savePortalPanelConfig(data: PortalPanelConfig) {
  return request<void>({
    url: '/portal/panel/config',
    method: 'post',
    data
  });
}

/**
 * 获取门户面板列表
 */
export function fetchPortalPanels() {
  return request<PortalPanelConfig[]>({
    url: '/portal/panel/list',
    method: 'get'
  });
}

/** ========== 面板项 API ========== */

/**
 * 获取面板项列表
 */
export function fetchPortalPanelItems(
  panelKey: string,
  params?: {
    categoryId?: string;
    pageNum?: number;
    pageSize?: number;
  }
) {
  return request<{ data: PortalPanelItem[]; totalCount: number }>({
    url: `/portal/panel/${panelKey}/items`,
    method: 'get',
    params
  });
}

/**
 * 获取面板项详情
 */
export function fetchPortalPanelItemDetail(id: string) {
  return request<PortalPanelItem>({
    url: `/portal/panel/item/${id}`,
    method: 'get'
  });
}

/**
 * 添加面板项
 */
export function addPortalPanelItem(data: PortalPanelItem) {
  return request<string>({
    url: '/portal/panel/item',
    method: 'post',
    data
  });
}

/**
 * 更新面板项
 */
export function updatePortalPanelItem(data: PortalPanelItem) {
  return request<void>({
    url: '/portal/panel/item',
    method: 'put',
    data
  });
}

/**
 * 删除面板项
 */
export function deletePortalPanelItem(id: string) {
  return request<void>({
    url: `/portal/panel/item/${id}`,
    method: 'delete'
  });
}

/**
 * 排序面板项
 */
export function sortPortalPanelItems(panelKey: string, itemIds: string[]) {
  return request<void>({
    url: `/portal/panel/${panelKey}/items/sort`,
    method: 'put',
    data: itemIds
  });
}

/** ========== 面板分类 API ========== */

/**
 * 获取面板分类列表
 */
export function fetchPortalPanelCategories(panelKey: string) {
  return request<PortalPanelCategory[]>({
    url: `/portal/panel/${panelKey}/categories`,
    method: 'get'
  });
}

/**
 * 添加面板分类
 */
export function addPortalPanelCategory(data: PortalPanelCategory) {
  return request<string>({
    url: '/portal/panel/category',
    method: 'post',
    data
  });
}

/**
 * 更新面板分类
 */
export function updatePortalPanelCategory(data: PortalPanelCategory) {
  return request<void>({
    url: '/portal/panel/category',
    method: 'put',
    data
  });
}

/**
 * 删除面板分类
 */
export function deletePortalPanelCategory(id: string) {
  return request<void>({
    url: `/portal/panel/category/${id}`,
    method: 'delete'
  });
}

/** ========== 统计 API ========== */

/**
 * 获取热门面板项
 */
export function fetchHotPortalItems(panelKey: string, limit: number = 10) {
  return request<PortalPanelItem[]>({
    url: `/portal/panel/${panelKey}/items/hot`,
    method: 'get',
    params: { limit }
  });
}

/**
 * 获取最新面板项
 */
export function fetchLatestPortalItems(panelKey: string, limit: number = 10) {
  return request<PortalPanelItem[]>({
    url: `/portal/panel/${panelKey}/items/latest`,
    method: 'get',
    params: { limit }
  });
}

/**
 * 搜索面板项
 */
export function searchPortalItems(panelKey: string, keyword: string, categoryId?: string) {
  return request<PortalPanelItem[]>({
    url: `/portal/panel/${panelKey}/items/search`,
    method: 'get',
    params: { keyword, categoryId }
  });
}

/** ========== 用户操作 API ========== */

/**
 * 访问面板项
 */
export function recordPortalItemVisit(itemId: string) {
  return request<void>({
    url: `/portal/panel/item/${itemId}/visit`,
    method: 'post'
  });
}

/**
 * 收藏面板项
 */
export function favoritePortalItem(itemId: string) {
  return request<void>({
    url: `/portal/panel/item/${itemId}/favorite`,
    method: 'post'
  });
}

/**
 * 取消收藏面板项
 */
export function unfavoritePortalItem(itemId: string) {
  return request<void>({
    url: `/portal/panel/item/${itemId}/favorite`,
    method: 'delete'
  });
}

/**
 * 获取用户收藏列表
 */
export function fetchUserPortalFavorites(panelKey: string) {
  return request<PortalPanelItem[]>({
    url: `/portal/panel/${panelKey}/favorites`,
    method: 'get'
  });
}
