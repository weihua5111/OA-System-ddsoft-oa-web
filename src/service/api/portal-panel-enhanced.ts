/**
 * 门户面板增强版 API
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 面板配置 */
export interface EnhancedPanelConfig {
  id?: string;
  panelKey?: string;
  panelName?: string;
  panelType?: 'info' | 'application' | 'document' | 'service' | 'custom';
  layout?: 'grid' | 'list' | 'carousel' | 'tabs' | 'masonry';
  columns?: number;
  showHeader?: boolean;
  showFooter?: boolean;
  showMore?: boolean;
  moreLink?: string;
  moreText?: string;
  autoRefresh?: boolean;
  refreshInterval?: number;
  backgroundColor?: string;
  borderRadius?: string;
  padding?: string;
  shadow?: string;
  animation?: 'none' | 'fade' | 'slide' | 'scale';
  theme?: 'light' | 'dark' | 'auto';
}

/** 面板项 */
export interface EnhancedPanelItem {
  id?: string;
  panelId?: string;
  title?: string;
  subTitle?: string;
  description?: string;
  content?: string;
  icon?: string;
  iconColor?: string;
  imageUrl?: string;
  imageList?: string[];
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
  shareCount?: number;
  publishTime?: string;
  author?: string;
  authorAvatar?: string;
  extraData?: Record<string, any>;
  status?: 'published' | 'draft' | 'archived';
  sortOrder?: number;
  startTime?: string;
  endTime?: string;
}

/** 面板分类 */
export interface EnhancedPanelCategory {
  id?: string;
  panelId?: string;
  name?: string;
  description?: string;
  icon?: string;
  imageUrl?: string;
  color?: string;
  sortOrder?: number;
  itemCount?: number;
}

/** 面板统计数据 */
export interface EnhancedPanelStats {
  totalItems?: number;
  publishedItems?: number;
  draftItems?: number;
  archivedItems?: number;
  totalViews?: number;
  totalLikes?: number;
  totalComments?: number;
}

/** ========== 面板配置 API ========== */

/**
 * 获取面板配置
 */
export function fetchEnhancedPanelConfig(panelKey: string) {
  return request<EnhancedPanelConfig>({
    url: `/portal/enhanced/panel/${panelKey}/config`,
    method: 'get'
  });
}

/**
 * 保存面板配置
 */
export function saveEnhancedPanelConfig(data: EnhancedPanelConfig) {
  return request<void>({
    url: '/portal/enhanced/panel/config',
    method: 'post',
    data
  });
}

/**
 * 获取门户面板列表
 */
export function fetchEnhancedPanels() {
  return request<EnhancedPanelConfig[]>({
    url: '/portal/enhanced/panel/list',
    method: 'get'
  });
}

/**
 * 删除面板
 */
export function deleteEnhancedPanel(panelKey: string) {
  return request<void>({
    url: `/portal/enhanced/panel/${panelKey}`,
    method: 'delete'
  });
}

/** ========== 面板项 API ========== */

/**
 * 获取面板项列表
 */
export function fetchEnhancedPanelItems(
  panelKey: string,
  params?: {
    categoryId?: string;
    tag?: string;
    keyword?: string;
    pageNum?: number;
    pageSize?: number;
    sortBy?: 'time' | 'views' | 'likes' | 'order';
    sortOrder?: 'asc' | 'desc';
  }
) {
  return request<{ data: EnhancedPanelItem[]; totalCount: number }>({
    url: `/portal/enhanced/panel/${panelKey}/items`,
    method: 'get',
    params
  });
}

/**
 * 获取面板项详情
 */
export function fetchEnhancedPanelItemDetail(id: string) {
  return request<EnhancedPanelItem>({
    url: `/portal/enhanced/panel/item/${id}`,
    method: 'get'
  });
}

/**
 * 添加面板项
 */
export function addEnhancedPanelItem(data: EnhancedPanelItem) {
  return request<string>({
    url: '/portal/enhanced/panel/item',
    method: 'post',
    data
  });
}

/**
 * 更新面板项
 */
export function updateEnhancedPanelItem(data: EnhancedPanelItem) {
  return request<void>({
    url: '/portal/enhanced/panel/item',
    method: 'put',
    data
  });
}

/**
 * 删除面板项
 */
export function deleteEnhancedPanelItem(id: string) {
  return request<void>({
    url: `/portal/enhanced/panel/item/${id}`,
    method: 'delete'
  });
}

/**
 * 批量删除面板项
 */
export function batchDeleteEnhancedPanelItems(ids: string[]) {
  return request<void>({
    url: '/portal/enhanced/panel/item/batch',
    method: 'delete',
    data: ids
  });
}

/**
 * 排序面板项
 */
export function sortEnhancedPanelItems(panelKey: string, itemIds: string[]) {
  return request<void>({
    url: `/portal/enhanced/panel/${panelKey}/items/sort`,
    method: 'put',
    data: itemIds
  });
}

/**
 * 批量更新面板项状态
 */
export function batchUpdateEnhancedPanelItemsStatus(ids: string[], status: string) {
  return request<void>({
    url: '/portal/enhanced/panel/item/status/batch',
    method: 'put',
    data: { ids, status }
  });
}

/** ========== 面板分类 API ========== */

/**
 * 获取面板分类列表
 */
export function fetchEnhancedPanelCategories(panelKey: string) {
  return request<EnhancedPanelCategory[]>({
    url: `/portal/enhanced/panel/${panelKey}/categories`,
    method: 'get'
  });
}

/**
 * 添加面板分类
 */
export function addEnhancedPanelCategory(data: EnhancedPanelCategory) {
  return request<string>({
    url: '/portal/enhanced/panel/category',
    method: 'post',
    data
  });
}

/**
 * 更新面板分类
 */
export function updateEnhancedPanelCategory(data: EnhancedPanelCategory) {
  return request<void>({
    url: '/portal/enhanced/panel/category',
    method: 'put',
    data
  });
}

/**
 * 删除面板分类
 */
export function deleteEnhancedPanelCategory(id: string) {
  return request<void>({
    url: `/portal/enhanced/panel/category/${id}`,
    method: 'delete'
  });
}

/** ========== 统计 API ========== */

/**
 * 获取面板统计
 */
export function fetchEnhancedPanelStats(panelKey: string) {
  return request<EnhancedPanelStats>({
    url: `/portal/enhanced/panel/${panelKey}/stats`,
    method: 'get'
  });
}

/**
 * 获取热门面板项
 */
export function fetchHotEnhancedItems(panelKey: string, limit: number = 10) {
  return request<EnhancedPanelItem[]>({
    url: `/portal/enhanced/panel/${panelKey}/items/hot`,
    method: 'get',
    params: { limit }
  });
}

/**
 * 获取最新面板项
 */
export function fetchLatestEnhancedItems(panelKey: string, limit: number = 10) {
  return request<EnhancedPanelItem[]>({
    url: `/portal/enhanced/panel/${panelKey}/items/latest`,
    method: 'get',
    params: { limit }
  });
}

/**
 * 获取推荐面板项
 */
export function fetchRecommendedEnhancedItems(panelKey: string, limit: number = 10) {
  return request<EnhancedPanelItem[]>({
    url: `/portal/enhanced/panel/${panelKey}/items/recommended`,
    method: 'get',
    params: { limit }
  });
}

/**
 * 搜索面板项
 */
export function searchEnhancedItems(
  panelKey: string,
  params: {
    keyword: string;
    categoryId?: string;
    tag?: string;
  }
) {
  return request<EnhancedPanelItem[]>({
    url: `/portal/enhanced/panel/${panelKey}/items/search`,
    method: 'get',
    params
  });
}

/** ========== 用户操作 API ========== */

/**
 * 访问面板项
 */
export function recordEnhancedItemVisit(itemId: string) {
  return request<void>({
    url: `/portal/enhanced/panel/item/${itemId}/visit`,
    method: 'post'
  });
}

/**
 * 点赞面板项
 */
export function likeEnhancedItem(itemId: string) {
  return request<void>({
    url: `/portal/enhanced/panel/item/${itemId}/like`,
    method: 'post'
  });
}

/**
 * 收藏面板项
 */
export function favoriteEnhancedItem(itemId: string) {
  return request<void>({
    url: `/portal/enhanced/panel/item/${itemId}/favorite`,
    method: 'post'
  });
}

/**
 * 取消收藏面板项
 */
export function unfavoriteEnhancedItem(itemId: string) {
  return request<void>({
    url: `/portal/enhanced/panel/item/${itemId}/favorite`,
    method: 'delete'
  });
}

/**
 * 获取用户收藏列表
 */
export function fetchUserEnhancedFavorites(panelKey: string) {
  return request<EnhancedPanelItem[]>({
    url: `/portal/enhanced/panel/${panelKey}/favorites`,
    method: 'get'
  });
}

/**
 * 分享面板项
 */
export function shareEnhancedItem(itemId: string, platform: string) {
  return request<void>({
    url: `/portal/enhanced/panel/item/${itemId}/share`,
    method: 'post',
    data: { platform }
  });
}

/**
 * 评论面板项
 */
export function commentEnhancedItem(itemId: string, content: string, parentId?: string) {
  return request<string>({
    url: `/portal/enhanced/panel/item/${itemId}/comment`,
    method: 'post',
    data: { content, parentId }
  });
}

/**
 * 获取面板项评论
 */
export function fetchEnhancedItemComments(itemId: string, pageNum: number = 1, pageSize: number = 20) {
  return request<{ data: any[]; totalCount: number }>({
    url: `/portal/enhanced/panel/item/${itemId}/comments`,
    method: 'get',
    params: { pageNum, pageSize }
  });
}

// ==================== 用餐管理 API ====================

/** 用餐配置 */
export interface MealConfig {
  id?: string;
  enableLunch?: boolean;
  enableDinner?: boolean;
  lunchDeadline?: string;
  dinnerDeadline?: string;
  remarks?: string;
  lunchFee?: number;
  dinnerFee?: number;
}

/** 用餐记录 */
export interface MealOrder {
  id?: string;
  haveLunch?: number | null;
  haveDinner?: number | null;
  endLunchTime?: string;
  endDinnerTime?: string;
  date?: string;
  createTime?: string;
}

/** 用餐统计 */
export interface MealStatistics {
  lunch?: {
    ordered: number;
    notOrdered: number;
  };
  dinner?: {
    ordered: number;
    notOrdered: number;
  };
}

/** 用餐统计记录 */
export interface MealRecord {
  id: string;
  userId: number;
  userName: string;
  date: string;
  haveLunch: number;
  haveDinner: number;
  createTime: string;
}

/** 用餐记录查询参数 */
export interface MealRecordQuery {
  startDate?: string;
  endDate?: string;
  userId?: number;
  page?: number;
  pageSize?: number;
}

/**
 * 获取用餐配置
 */
export function fetchMealConfig() {
  return request<MealConfig>({
    url: '/oa/meal/config',
    method: 'get'
  });
}

/**
 * 保存用餐配置
 */
export function saveMealConfigApi(data: MealConfig) {
  return request<void>({
    url: '/oa/meal/config',
    method: 'post',
    data
  });
}

/**
 * 获取今日用餐信息（对齐j前端 /admin/dining/record/get/current）
 */
export function fetchTodayMealOrder() {
  return request<MealOrder>({
    url: '/oa/meal/today',
    method: 'get'
  });
}

/**
 * 提交用餐选择（对齐j前端 /admin/dining/record/save/current）
 */
export function submitMealOrder(data: { type: 'lunch' | 'dinner'; have: boolean }) {
  return request<void>({
    url: '/oa/meal/order',
    method: 'post',
    data
  });
}

/**
 * 获取用餐统计（对齐j前端）
 */
export function fetchMealStatistics() {
  return request<MealStatistics>({
    url: '/oa/meal/statistics',
    method: 'get'
  });
}

/**
 * 获取用餐记录列表（对齐j前端 /admin/dining/record/list/page）
 */
export function fetchMealRecordList(params: MealRecordQuery) {
  return request<{ data: MealRecord[]; totalCount: number }>({
    url: '/oa/meal/records',
    method: 'get',
    params
  });
}

// ==================== 值班管理 API ====================

/** 值班面板配置 */
export interface DutyPanelConfig {
  showLeader?: boolean;
  showDutyPerson?: boolean;
  maxDisplayCount?: number;
  defaultMonthView?: boolean;
}

/**
 * 获取值班面板配置
 */
export function fetchDutyPanelConfig() {
  return request<DutyPanelConfig>({
    url: '/oa/duty/panel/config',
    method: 'get'
  });
}

/**
 * 保存值班面板配置
 */
export function saveDutyPanelConfig(data: DutyPanelConfig) {
  return request<void>({
    url: '/oa/duty/panel/config',
    method: 'post',
    data
  });
}
