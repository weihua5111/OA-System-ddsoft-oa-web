/**
 * 右键菜单管理 API
 */
import { request } from '@/service/request';

/** 右键菜单项操作类型 */
export type ContextMenuActionType = 'route' | 'link' | 'event' | 'iframe';

/** 右键菜单项 */
export interface ContextMenuItem {
  id?: number;
  menuId: number;
  name: string;
  icon?: string;
  actionType: ContextMenuActionType;
  actionValue?: string;
  orderNum: number;
  status: number;
  createTime?: string;
  updateTime?: string;
}

/** 右键菜单 */
export interface ContextMenu {
  id: number;
  name: string;
  code: string;
  description?: string;
  status: number;
  items?: ContextMenuItem[];
  createTime: string;
  updateTime: string;
}

/** 右键菜单列表查询参数 */
export interface ContextMenuSearchParams {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  code?: string;
  status?: number | null;
}

/** 右键菜单操作参数 */
export interface ContextMenuOperateParams {
  id?: number;
  name: string;
  code: string;
  description?: string;
  status: number;
}

/** 右键菜单项操作参数 */
export interface ContextMenuItemOperateParams {
  menuId?: number;
  name: string;
  icon?: string;
  actionType: ContextMenuActionType;
  actionValue?: string;
  orderNum: number;
  status: number;
}

/** 右键菜单列表响应 */
export type ContextMenuListResponse = {
  rows: ContextMenu[];
  total: number;
  pageNum: number;
};

/** 获取右键菜单列表 */
export function fetchGetContextMenuList(params?: ContextMenuSearchParams) {
  return request<ContextMenuListResponse>({
    url: '/system/menu/context-menu/list',
    method: 'get',
    params
  });
}

/** 获取右键菜单详情 */
export function fetchGetContextMenuDetail(id: number) {
  return request<ContextMenu>({
    url: `/system/menu/context-menu/${id}`,
    method: 'get'
  });
}

/** 创建右键菜单 */
export function fetchCreateContextMenu(data: ContextMenuOperateParams) {
  return request<ContextMenu>({
    url: '/system/menu/context-menu',
    method: 'post',
    data
  });
}

/** 更新右键菜单 */
export function fetchUpdateContextMenu(id: number, data: ContextMenuOperateParams) {
  return request<boolean>({
    url: `/system/menu/context-menu/${id}`,
    method: 'put',
    data
  });
}

/** 删除右键菜单 */
export function fetchDeleteContextMenu(id: number) {
  return request<boolean>({
    url: `/system/menu/context-menu/${id}`,
    method: 'delete'
  });
}

/** 批量删除右键菜单 */
export function fetchBatchDeleteContextMenu(ids: number[]) {
  return request<boolean>({
    url: `/system/menu/context-menu/batch/${ids.join(',')}`,
    method: 'delete'
  });
}

/** 获取右键菜单项列表 */
export function fetchGetContextMenuItems(menuId: number) {
  return request<ContextMenuItem[]>({
    url: `/system/menu/context-menu/${menuId}/items`,
    method: 'get'
  });
}

/** 创建右键菜单项 */
export function fetchCreateContextMenuItem(menuId: number, data: ContextMenuItemOperateParams) {
  return request<ContextMenuItem>({
    url: `/system/menu/context-menu/${menuId}/items`,
    method: 'post',
    data
  });
}

/** 更新右键菜单项 */
export function fetchUpdateContextMenuItem(itemId: number, data: ContextMenuItemOperateParams) {
  return request<boolean>({
    url: `/system/menu/context-menu/items/${itemId}`,
    method: 'put',
    data
  });
}

/** 删除右键菜单项 */
export function fetchDeleteContextMenuItem(itemId: number) {
  return request<boolean>({
    url: `/system/menu/context-menu/items/${itemId}`,
    method: 'delete'
  });
}

/** 更新右键菜单项排序 */
export function fetchUpdateContextMenuItemOrder(menuId: number, itemIds: number[]) {
  return request<boolean>({
    url: `/system/menu/context-menu/${menuId}/items/order`,
    method: 'put',
    data: itemIds
  });
}
