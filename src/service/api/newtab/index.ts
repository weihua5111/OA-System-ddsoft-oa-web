/**
 * 应用管理API
 * 20260515-陈伟华-应用管理功能前端API对接
 */

import { request } from '@/service/request';
import type {
  AppBadge,
  MyApp,
  PermissionConfig,
  PermissionSaveRequest,
  QuickApp,
  RecentApp
} from './types';

/** ==================== 快捷应用API ==================== */

/**
 * 查询快捷应用列表
 * @param source 来源：pc/mobile
 */
export function getQuickAppList(source: string = 'pc') {
  return request<QuickApp[]>({
    url: '/newtab/quick-app/list',
    method: 'get',
    params: { source }
  });
}

/**
 * 批量保存快捷应用
 * @param list 快捷应用列表
 * @param source 来源：pc/mobile
 */
export function batchSaveQuickApp(list: QuickApp[], source: string = 'pc') {
  return request({
    url: '/newtab/quick-app/batch-save',
    method: 'post',
    data: list,
    params: { source }
  });
}

/**
 * 添加快捷应用
 * @param appId 应用ID
 * @param source 来源：pc/mobile
 */
export function addQuickApp(appId: number, source: string = 'pc') {
  return request({
    url: '/newtab/quick-app/add',
    method: 'post',
    data: { appId, source }
  });
}

/**
 * 删除快捷应用
 * @param id 快捷应用ID
 */
export function deleteQuickApp(id: number) {
  return request({
    url: '/newtab/quick-app/delete',
    method: 'delete',
    params: { id }
  });
}

/**
 * 更新快捷应用排序
 * @param list 快捷应用列表
 */
export function updateQuickAppSort(list: QuickApp[]) {
  return request({
    url: '/newtab/quick-app/update-sort',
    method: 'put',
    data: list
  });
}

/** ==================== 最近使用应用API ==================== */

/**
 * 查询最近使用应用列表
 * @param source 来源：pc/mobile
 * @param limit 返回数量限制
 */
export function getRecentAppList(source: string = 'pc', limit: number = 20) {
  return request<RecentApp[]>({
    url: '/newtab/recent-app/list',
    method: 'get',
    params: { source, limit }
  });
}

/**
 * 记录应用使用
 * @param appId 应用ID
 * @param source 来源：pc/mobile
 */
export function recordAppUse(appId: number, source: string = 'pc') {
  return request({
    url: '/newtab/recent-app/record',
    method: 'post',
    params: { appId, source }
  });
}

/**
 * 清空最近使用
 * @param source 来源：pc/mobile
 */
export function clearRecentApps(source: string = 'pc') {
  return request({
    url: '/newtab/recent-app/clear',
    method: 'delete',
    params: { source }
  });
}

/** ==================== 应用角标API ==================== */

/**
 * 批量获取应用角标
 * @param appIds 应用ID列表
 */
export function getBatchAppBadge(appIds: number[]) {
  return request<AppBadge>({
    url: '/newtab/app-badge/batch',
    method: 'get',
    params: { appIds: appIds.join(',') }
  });
}

/**
 * 获取单个应用角标
 * @param appId 应用ID
 */
export function getSingleAppBadge(appId: number) {
  return request<number>({
    url: '/newtab/app-badge/single',
    method: 'get',
    params: { appId }
  });
}

/** ==================== 我的应用API ==================== */

/**
 * 查询我的应用列表
 */
export function getMyAppList() {
  return request<MyApp[]>({
    url: '/newtab/my-app/list',
    method: 'get'
  });
}

/**
 * 收藏应用
 * @param appId 应用ID
 */
export function collectApp(appId: number) {
  return request({
    url: '/newtab/my-app/collect',
    method: 'post',
    params: { appId }
  });
}

/**
 * 取消收藏
 * @param appId 应用ID
 */
export function uncollectApp(appId: number) {
  return request({
    url: '/newtab/my-app/uncollect',
    method: 'delete',
    params: { appId }
  });
}

/**
 * 检查是否已收藏
 * @param appId 应用ID
 */
export function isAppCollected(appId: number) {
  return request<boolean>({
    url: '/newtab/my-app/is-collected',
    method: 'get',
    params: { appId }
  });
}

/**
 * 置顶应用
 * @param appId 应用ID
 */
export function setAppTop(appId: number) {
  return request({
    url: '/newtab/my-app/set-top',
    method: 'put',
    params: { appId }
  });
}

/**
 * 取消置顶
 * @param appId 应用ID
 */
export function cancelAppTop(appId: number) {
  return request({
    url: '/newtab/my-app/cancel-top',
    method: 'put',
    params: { appId }
  });
}

/** ==================== 应用权限API ==================== */

/**
 * 保存应用权限
 * @param data 权限配置
 */
export function saveAppPermission(data: PermissionSaveRequest) {
  return request({
    url: '/newtab/app-permission/save',
    method: 'post',
    data
  });
}

/**
 * 删除应用权限
 * @param appId 应用ID
 */
export function deleteAppPermission(appId: number) {
  return request({
    url: '/newtab/app-permission/delete',
    method: 'delete',
    params: { appId }
  });
}

/**
 * 查询应用权限
 * @param appId 应用ID
 */
export function getAppPermission(appId: number) {
  return request<PermissionConfig>({
    url: '/newtab/app-permission/get',
    method: 'get',
    params: { appId }
  });
}

/**
 * 检查应用权限
 * @param appId 应用ID
 */
export function hasAppPermission(appId: number) {
  return request<boolean>({
    url: '/newtab/app-permission/has-permission',
    method: 'get',
    params: { appId }
  });
}
