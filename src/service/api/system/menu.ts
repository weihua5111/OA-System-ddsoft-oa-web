import { request } from '@/service/request';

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

/** 获取菜单列表 */
export function fetchGetMenuList(params?: Api.System.MenuSearchParams, signal?: AbortSignal) {
  return request<Api.System.MenuList>({
    url: '/system/menu/list',
    method: 'get',
    params,
    signal
  });
}

/** 新增菜单 */
export function fetchCreateMenu(data: Api.System.MenuOperateParams) {
  return request<boolean>({
    url: '/system/menu',
    method: 'post',
    data
  });
}

/** 修改菜单 */
export function fetchUpdateMenu(data: Api.System.MenuOperateParams) {
  return request<boolean>({
    url: '/system/menu',
    method: 'put',
    data
  });
}

/** 删除菜单 */
export function fetchDeleteMenu(menuId: CommonType.IdType) {
  return request<boolean>({
    url: `/system/menu/${menuId}`,
    method: 'delete'
  });
}

/** 获取菜单树 */
export function fetchGetMenuTreeSelect() {
  return request<Api.System.MenuList>({
    url: 'system/menu/treeselect',
    method: 'get'
  });
}

/** 获取角色菜单权限 */
export function fetchGetRoleMenuTreeSelect(roleId: CommonType.IdType) {
  return request<Api.System.RoleMenuTreeSelect>({
    url: `/system/menu/roleMenuTreeselect/${roleId}`,
    method: 'get'
  });
}

/** 获取租户套餐关联菜单 */
export function fetchGetTenantPackageMenuTreeSelect(packageId: CommonType.IdType) {
  return request<Api.System.TenantPackageMenuTreeSelect>({
    url: `/system/menu/tenantPackageMenuTreeselect/${packageId}`,
    method: 'get'
  });
}

/** 级联删除菜单 */
export function fetchCascadeDeleteMenu(menuIds: CommonType.IdType[]) {
  return request<boolean>({
    url: `/system/menu/cascade/${menuIds.join(',')}`,
    method: 'delete'
  });
}

/** 复制菜单请求参数 */
export interface CopyMenuParams {
  newName?: string;
}

/** 复制菜单 */
export function fetchCopyMenu(menuId: CommonType.IdType, params?: CopyMenuParams) {
  return request<Api.System.Menu>({
    url: `/system/menu/copy/${menuId}`,
    method: 'post',
    data: params
  });
}
