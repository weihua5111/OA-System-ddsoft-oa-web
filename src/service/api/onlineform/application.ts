/**
 * 业务应用模块 API
 * @description 提供业务应用的 CRUD、分组管理、我的应用等功能
 */
import { request } from '@/service/request';
import type {
  FormApplication,
  FormApplicationQuery,
  FormApplicationGroup,
  FormApplicationGroupTreeNode
} from './application-types';

// ============================================================
// 应用管理
// ============================================================

/** 查询应用列表 */
export function fetchApplicationList(params?: FormApplicationQuery) {
  return request<FormApplication[]>({
    url: '/fe/formApplication/list',
    method: 'get',
    params
  });
}

/** 获取应用详情 */
export function fetchApplicationDetail(id: string) {
  return request<FormApplication>({
    url: `/fe/formApplication/${id}`,
    method: 'get'
  });
}

/** 分页查询应用 */
export function fetchApplicationPage(params: FormApplicationQuery) {
  return request<{ records: FormApplication[]; total: number }>({
    url: '/fe/formApplication/page',
    method: 'post',
    data: params
  });
}

/** 创建应用 */
export function createApplication(data: FormApplication) {
  return request<FormApplication>({
    url: '/fe/formApplication',
    method: 'post',
    data
  });
}

/** 更新应用 */
export function updateApplication(data: FormApplication) {
  return request<FormApplication>({
    url: `/fe/formApplication/${data.id}`,
    method: 'put',
    data
  });
}

/** 删除应用 */
export function deleteApplication(id: string) {
  return request<void>({
    url: `/fe/formApplication/${id}`,
    method: 'delete'
  });
}

/** 批量删除应用 */
export function deleteApplicationBatch(ids: string[]) {
  return request<void>({
    url: '/fe/formApplication/batchDelete',
    method: 'post',
    data: ids
  });
}

/** 更新排序号 */
export function updateApplicationSortNo(params: { ids: string[]; sortNos: number[] }) {
  return request<void>({
    url: '/fe/formApplication/updateSortNo',
    method: 'post',
    data: params
  });
}

// ============================================================
// 最近使用应用
// ============================================================

/** 查询最近使用应用 */
export function fetchUsedApplication(source?: string) {
  return request<FormApplication[]>({
    url: '/fe/formApplication/findUsedApplication',
    method: 'get',
    params: { source }
  });
}

/** 插入最近使用应用 */
export function insertUsedApplication(appId: string) {
  return request<void>({
    url: '/fe/formApplication/insertUsedApplication',
    method: 'post',
    params: { appId }
  });
}

// ============================================================
// 我的应用
// ============================================================

/** 获取我的应用列表 */
export function fetchMyAppList() {
  return request<FormApplication[]>({
    url: '/fe/formApplication/myAppList',
    method: 'get'
  });
}

/** 保存我的应用 */
export function saveMyApp(appId: string) {
  return request<void>({
    url: '/fe/formApplication/saveMyApp',
    method: 'post',
    params: { appId }
  });
}

/** 删除我的应用 */
export function deleteMyApp(appId: string) {
  return request<void>({
    url: `/fe/formApplication/myApp/${appId}`,
    method: 'delete'
  });
}

// ============================================================
// 徽标管理
// ============================================================

/** 批量获取应用徽标 */
export function fetchApplicationBadgeCount(appIds: string[]) {
  return request<Record<string, number>>({
    url: '/fe/formApplication/badgeCount',
    method: 'get',
    params: { appIds }
  });
}

/** 获取单个应用徽标 */
export function fetchApplicationBadge(id: string) {
  return request<number>({
    url: `/fe/formApplication/badge/${id}`,
    method: 'get'
  });
}

// ============================================================
// 应用分组管理
// ============================================================

/** 获取分组树形结构 */
export function fetchApplicationGroupTree(params?: {
  groupName?: string;
  source?: string;
  typeStatus?: string;
}) {
  return request<FormApplicationGroupTreeNode[]>({
    url: '/fe/formApplication/group/treeData',
    method: 'get',
    params
  });
}

/** 获取分组详情 */
export function fetchApplicationGroupDetail(id: string) {
  return request<FormApplicationGroup>({
    url: `/fe/formApplication/group/${id}`,
    method: 'get'
  });
}

/** 创建分组 */
export function createApplicationGroup(data: FormApplicationGroup) {
  return request<FormApplicationGroup>({
    url: '/fe/formApplication/group',
    method: 'post',
    data
  });
}

/** 更新分组 */
export function updateApplicationGroup(data: FormApplicationGroup) {
  return request<FormApplicationGroup>({
    url: `/fe/formApplication/group/${data.id}`,
    method: 'put',
    data
  });
}

/** 删除分组 */
export function deleteApplicationGroup(id: string) {
  return request<void>({
    url: `/fe/formApplication/group/${id}`,
    method: 'delete'
  });
}
