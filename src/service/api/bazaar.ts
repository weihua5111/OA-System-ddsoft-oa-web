/**
 * 应用市场 API
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 应用信息 */
export interface AppInfo {
  id?: number;
  appName?: string;
  appKey?: string;
  appType?: string;
  category?: string;
  icon?: string;
  screenshots?: string[];
  description?: string;
  version?: string;
  author?: string;
  authorLogo?: string;
  downloadCount?: number;
  rating?: number;
  reviewCount?: number;
  size?: string;
  os?: string;
  price?: number;
  isFree?: boolean;
  isFeatured?: boolean;
  isHot?: boolean;
  isNew?: boolean;
  status?: string;
  publishTime?: string;
  updateTime?: string;
}

/** 应用评价 */
export interface AppReview {
  id?: number;
  appId?: number;
  userId?: number;
  userName?: string;
  userAvatar?: string;
  rating?: number;
  content?: string;
  images?: string[];
  replyContent?: string;
  replyTime?: string;
  likeCount?: number;
  status?: string;
  createTime?: string;
}

/** 应用查询参数 */
export interface AppQuery {
  keyword?: string;
  appType?: string;
  category?: string;
  isFree?: boolean;
  os?: string;
  sortBy?: 'download' | 'rating' | 'newest' | 'price';
  pageNum?: number;
  pageSize?: number;
}

// ==================== 应用市场 API ====================

/** 获取应用列表 */
export function fetchMarketAppList(params?: AppQuery) {
  return request<{ rows: AppInfo[]; total: number }>({ url: '/market/app/list', method: 'get', params });
}

/** 获取应用详情 */
export function fetchMarketAppDetail(id: number) {
  return request<AppInfo>({ url: `/market/app/${id}`, method: 'get' });
}

/** 获取精选应用 */
export function fetchFeaturedApps() {
  return request<AppInfo[]>({ url: '/market/app/featured', method: 'get' });
}

/** 获取热门应用 */
export function fetchHotApps(limit?: number) {
  return request<AppInfo[]>({ url: '/market/app/hot', method: 'get', params: { limit } });
}

/** 获取最新应用 */
export function fetchNewApps(limit?: number) {
  return request<AppInfo[]>({ url: '/market/app/new', method: 'get', params: { limit } });
}

/** 获取应用分类 */
export function fetchAppCategories() {
  return request<{ id: string; name: string; icon: string; count: number }[]>({
    url: '/market/app/categories',
    method: 'get'
  });
}

/** 搜索应用 */
export function searchMarketApps(keyword: string, params?: { category?: string; sortBy?: string }) {
  return request<{ rows: AppInfo[]; total: number }>({
    url: '/market/app/search',
    method: 'get',
    params: { keyword, ...params }
  });
}

// ==================== 应用评价 API ====================

/** 获取应用评价列表 */
export function fetchAppReviews(appId: number, params?: { pageNum?: number; pageSize?: number }) {
  return request<{ rows: AppReview[]; total: number }>({ url: `/market/app/${appId}/reviews`, method: 'get', params });
}

/** 提交应用评价 */
export function submitAppReview(data: { appId: number; rating: number; content: string; images?: string[] }) {
  return request<void>({ url: '/market/app/review', method: 'post', data });
}

/** 回复应用评价 */
export function replyAppReview(data: { reviewId: number; content: string }) {
  return request<void>({ url: '/market/app/review/reply', method: 'put', data });
}

/** 删除应用评价 */
export function deleteAppReview(id: number) {
  return request<void>({ url: `/market/app/review/${id}`, method: 'delete' });
}

/** 点赞应用评价 */
export function likeAppReview(id: number) {
  return request<void>({ url: `/market/app/review/${id}/like`, method: 'post' });
}

// ==================== 应用安装 API ====================

/** 安装应用 */
export function installApp(appId: number, config?: { autoConfig?: boolean }) {
  return request<{ installId: string }>({ url: '/market/app/install', method: 'post', data: { appId, ...config } });
}

/** 获取安装状态 */
export function fetchInstallStatus(installId: string) {
  return request<{
    installId: string;
    status: 'pending' | 'downloading' | 'installing' | 'completed' | 'failed';
    progress?: number;
    message?: string;
  }>({ url: `/market/app/install/${installId}/status`, method: 'get' });
}

/** 卸载应用 */
export function uninstallApp(appId: number) {
  return request<void>({ url: '/market/app/uninstall', method: 'post', data: { appId } });
}

/** 获取已安装应用列表 */
export function fetchInstalledApps() {
  return request<{ appId: number; installTime: string; version: string; status: string }[]>({
    url: '/market/app/installed',
    method: 'get'
  });
}

/** 更新应用 */
export function updateApp(appId: number) {
  return request<{ updateId: string }>({ url: '/market/app/update', method: 'post', data: { appId } });
}

/** 检查应用更新 */
export function checkAppUpdates() {
  return request<{ appId: number; currentVersion: string; latestVersion: string }[]>({
    url: '/market/app/check-updates',
    method: 'get'
  });
}

// ==================== 应用收藏 API ====================

/** 收藏应用 */
export function favoriteMarketApp(appId: number) {
  return request<void>({ url: '/market/app/favorite', method: 'post', data: { appId } });
}

/** 取消收藏应用 */
export function unfavoriteMarketApp(appId: number) {
  return request<void>({ url: '/market/app/favorite', method: 'delete', data: { appId } });
}

/** 获取收藏应用列表 */
export function fetchFavoriteApps() {
  return request<AppInfo[]>({ url: '/market/app/favorites', method: 'get' });
}

/** 检查应用收藏状态 */
export function checkFavoriteStatus(appId: number) {
  return request<boolean>({ url: '/market/app/favorite/check', method: 'get', params: { appId } });
}
