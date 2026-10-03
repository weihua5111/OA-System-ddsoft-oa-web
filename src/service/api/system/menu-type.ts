import { request } from '@/service/request';

/** 菜单类型列表参数 */
export interface MenuTypeListParams {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  code?: string;
  status?: number;
}

/** 菜单类型操作参数 */
export interface MenuTypeOperateParams {
  typeId?: number;
  name: string;
  code: string;
  layout: number;
  structure: number;
  level: number;
  isDefault?: number;
  status?: number;
  remark?: string;
}

/** 菜单类型数据模型 */
export interface MenuType {
  typeId: number;
  name: string;
  code: string;
  layout: number;
  structure: number;
  level: number;
  isDefault: number;
  status: number;
  remark: string;
  createTime: string;
  updateTime: string;
  createBy?: string;
  updateBy?: string;
}

/** 菜单类型列表响应 */
export interface MenuTypeListResponse {
  rows: MenuType[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 获取菜单类型列表 */
export function fetchGetMenuTypeList(params?: MenuTypeListParams) {
  return request<MenuTypeListResponse>({
    url: '/sys/menu/type/list',
    method: 'get',
    params
  });
}

/** 获取所有菜单类型 */
export function fetchGetAllMenuTypes() {
  return request<MenuType[]>({
    url: '/sys/menu/type/all',
    method: 'get'
  });
}

/** 获取默认菜单类型 */
export function fetchGetDefaultMenuType() {
  return request<MenuType>({
    url: '/sys/menu/type/default',
    method: 'get'
  });
}

/** 新增菜单类型 */
export function fetchCreateMenuType(data: MenuTypeOperateParams) {
  return request<boolean>({
    url: '/sys/menu/type',
    method: 'post',
    data
  });
}

/** 修改菜单类型 */
export function fetchUpdateMenuType(data: MenuTypeOperateParams) {
  return request<boolean>({
    url: '/sys/menu/type',
    method: 'put',
    data
  });
}

/** 删除菜单类型 */
export function fetchDeleteMenuType(typeId: number) {
  return request<boolean>({
    url: `/sys/menu/type/${typeId}`,
    method: 'delete'
  });
}

/** 批量删除菜单类型 */
export function fetchBatchDeleteMenuTypes(typeIds: number[]) {
  return request<boolean>({
    url: '/sys/menu/type/batch',
    method: 'delete',
    data: typeIds
  });
}

/** 设置默认菜单类型 */
export function fetchSetDefaultMenuType(typeId: number) {
  return request<boolean>({
    url: `/sys/menu/type/default/${typeId}`,
    method: 'put'
  });
}

/** 复制菜单类型参数 */
export interface CopyMenuTypeParams {
  typeId: number;
  newTypeName: string;
}

/** 复制菜单类型 */
export function fetchCopyMenuType(params: CopyMenuTypeParams) {
  return request<MenuType>({
    url: `/sys/menu/type/copy/${params.typeId}`,
    method: 'post',
    params: { newTypeName: params.newTypeName }
  });
}
