import { request } from '@/service/request';

export interface MenuTypeParams {
  type?: number;
  parentId?: number;
}

export interface MenuType {
  id: string;
  name: string;
  parentId: number;
  children?: MenuType[];
}

/** 获取菜单类型列表 */
export function fetchGetMenuTypeList(params?: Record<string, any>) {
  return request<MenuType[]>({
    url: '/menu/type/list',
    method: 'get',
    params
  });
}

/** 根据类型获取菜单列表 */
export function fetchGetMenuByType(params: MenuTypeParams) {
  return request<MenuType[]>({
    url: '/menu/by-type',
    method: 'get',
    params
  });
}
