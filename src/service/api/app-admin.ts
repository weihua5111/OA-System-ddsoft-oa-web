/**
 * 应用管理 API
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 应用信息 */
export interface AppInfo {
  id?: number;
  appName?: string;
  appKey?: string;
  appSecret?: string;
  appType?: string;
  appIcon?: string;
  appUrl?: string;
  description?: string;
  status?: string;
  orderNum?: number;
  remark?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 应用分组 */
export interface AppGroup {
  id?: number;
  groupName?: string;
  groupCode?: string;
  parentId?: number;
  orderNum?: number;
  status?: string;
  children?: AppGroup[];
}

/** 应用查询参数 */
export interface AppQuery {
  keyword?: string;
  appType?: string;
  status?: string;
  groupId?: number;
  pageNum?: number;
  pageSize?: number;
}

// ==================== 应用管理 API ====================

/** 获取应用列表 */
export function fetchAppList(params?: AppQuery) {
  return request<{ rows: AppInfo[]; total: number }>({ url: '/admin/app/list', method: 'get', params });
}

/** 获取应用详情 */
export function fetchAppDetail(id: number) {
  return request<AppInfo>({ url: `/admin/app/${id}`, method: 'get' });
}

/** 新增应用 */
export function addApp(data: AppInfo) {
  return request<void>({ url: '/admin/app', method: 'post', data });
}

/** 修改应用 */
export function updateApp(data: AppInfo) {
  return request<void>({ url: '/admin/app', method: 'put', data });
}

/** 删除应用 */
export function deleteApp(id: number) {
  return request<void>({ url: `/admin/app/${id}`, method: 'delete' });
}

/** 修改应用状态 */
export function changeAppStatus(id: number, status: string) {
  return request<void>({ url: `/admin/app/${id}/status`, method: 'put', params: { status } });
}

/** ========== 应用分组 API ========== */

/** 获取应用分组列表 */
export function fetchAppGroupList(params?: { groupName?: string; status?: string }) {
  return request<AppGroup[]>({ url: '/admin/app/group/list', method: 'get', params });
}

/** 获取应用分组树 */
export function fetchAppGroupTree() {
  return request<AppGroup[]>({ url: '/admin/app/group/tree', method: 'get' });
}

/** 获取应用分组详情 */
export function fetchAppGroupDetail(id: number) {
  return request<AppGroup>({ url: `/admin/app/group/${id}`, method: 'get' });
}

/** 新增应用分组 */
export function addAppGroup(data: AppGroup) {
  return request<void>({ url: '/admin/app/group', method: 'post', data });
}

/** 修改应用分组 */
export function updateAppGroup(data: AppGroup) {
  return request<void>({ url: '/admin/app/group', method: 'put', data });
}

/** 删除应用分组 */
export function deleteAppGroup(id: number) {
  return request<void>({ url: `/admin/app/group/${id}`, method: 'delete' });
}

/** ========== 应用其他 API ========== */

/** 根据ID列表查询应用 */
export function fetchAppsByIds(ids: string) {
  return request<AppInfo[]>({ url: '/admin/app/findByIds', method: 'get', params: { ids } });
}

/** 获取最近使用的应用 */
export function fetchRecentApps() {
  return request<AppInfo[]>({ url: '/admin/app/findUsedApplication', method: 'get' });
}

/** 获取应用分组树形数据 */
export function fetchAppGroupTreeData(params?: { groupName?: string; typeStatus?: number }) {
  return request<AppGroup[]>({ url: '/admin/app/groupTreeData', method: 'get', params });
}

/** 根据分组获取应用列表 */
export function fetchAppsByGroup(appGroup: string | number) {
  return request<AppInfo[]>({ url: '/admin/app/findList', method: 'get', params: { appGroup } });
}

/** 获取应用菜单 */
export function fetchAppMenus(appId: number) {
  return request<any[]>({ url: `/admin/app/${appId}/menus`, method: 'get' });
}

/** 分配应用菜单 */
export function assignAppMenus(appId: number, menuIds: number[]) {
  return request<void>({ url: `/admin/app/${appId}/menus`, method: 'put', data: menuIds });
}

/** 获取应用权限 */
export function fetchAppPermissions(appId: number) {
  return request<string[]>({ url: `/admin/app/${appId}/permissions`, method: 'get' });
}

/** 分配应用权限 */
export function assignAppPermissions(appId: number, permissionIds: number[]) {
  return request<void>({ url: `/admin/app/${appId}/permissions`, method: 'put', data: permissionIds });
}
