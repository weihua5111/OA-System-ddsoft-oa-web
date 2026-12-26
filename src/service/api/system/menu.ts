import { request } from '@/service/request';
import type { MenuList, TenantPackageMenuTreeSelect } from './types';

/**
 * 菜单节点（admin 侧 SysMenuEntity，对应 sys_menu 表）
 *
 * 与 RuoYi 侧 /system/menu/* 指向同一张物理表，但多了 `typeId`（菜单套，映射到 sys_menu.type 列）
 * 与 `routeName`，因此「按菜单套勾选 + 按路由名收敛前端路由」只能走 admin 侧数据。
 * menuType：M=目录 / C=菜单 / F=按钮（F 带 perms）。
 */
export interface AdminMenuNode {
  /**
   * 菜单 ID —— 一律用 string。
   * 20261016-陈伟华：sys_menu.menu_id 是 19 位雪花 ID，超出 JS 安全整数范围；
   * 后端 SysMenuEntity 已对 menuId/parentId/typeId 加 ToStringSerializer，下发的就是字符串，
   * 这里类型上直接禁止 number，避免任何一环数值化后把变形 ID 提交回库。
   */
  menuId: string;
  parentId?: string;
  menuName?: string;
  /** 所属菜单套（菜单类型）ID */
  typeId?: number | string;
  menuType?: string;
  perms?: string;
  /** vue router 路由名，与 elegant-router 生成的 route.name 对齐 */
  routeName?: string;
  path?: string;
  component?: string;
  children?: AdminMenuNode[];
  [key: string]: unknown;
}

/**
 * 获取当前登录用户「已授权」的菜单（sys_user_role → sys_role_menu → sys_menu）
 *
 * 后端：GET /fe/admin/sys/menu/user/{userId}
 * 用于菜单维度的路由/侧栏收敛（见 store/modules/route 的 filterAuthRoutesByUserMenus）。
 */
export function fetchGetAdminUserMenus(userId: CommonType.IdType) {
  return request<AdminMenuNode[]>({
    url: `/fe/admin/sys/menu/user/${userId}`,
    method: 'get'
  });
}

/**
 * 获取菜单列表（RuoYi 只读兼容端点，存活调用方：menu-admin MenuBadgeManager、代码生成 MenuTreeSelect）
 *
 * 20261116 去重：RuoYi 菜单管理写端点（新增/修改/删除/级联/复制）与 roleMenuTreeselect
 * 前端零调用，已连同后端端点一并删除。
 */
export function fetchGetMenuList(params?: Api.System.MenuSearchParams, signal?: AbortSignal) {
  return request<MenuList>({
    url: '/system/menu/list',
    method: 'get',
    params,
    signal
  });
}

/** 获取菜单树（租户套餐抽屉 MenuTree 存活调用） */
export function fetchGetMenuTreeSelect() {
  return request<MenuList>({
    url: 'system/menu/treeselect',
    method: 'get'
  });
}

/** 获取租户套餐关联菜单（租户套餐抽屉存活调用） */
export function fetchGetTenantPackageMenuTreeSelect(packageId: CommonType.IdType) {
  return request<TenantPackageMenuTreeSelect>({
    url: `/system/menu/tenantPackageMenuTreeselect/${packageId}`,
    method: 'get'
  });
}
