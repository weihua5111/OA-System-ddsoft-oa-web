import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';
import type { AdminMenuNode } from '@/service/api/system/menu';
import type { RoleItem, RoleSearchParams, UserItem, UserSearchParams } from './types';

// ============ 多套菜单授权（admin 侧接口）============
//
// 为什么走 /fe/admin/sys/* 而不是 RuoYi 的 /system/menu/*
// --------------------------------------------------
// 侧栏菜单实际渲染的是「菜单类型(菜单套) + 菜单节点」，数据源是 /fe/sys/menu/*。
// 只有 admin 侧的 SysMenuEntity 暴露了 `typeId`（所属菜单套）字段，
// 而 RuoYi 的 /system/menu/roleMenuTreeselect 不带 typeId，无法按「菜单套」分组勾选。
// 三张表是同一套物理表（sys_role / sys_menu / sys_role_menu），
// 所以用 admin 接口授权，结果同样体现在 sys_role_menu，与 RuoYi 侧权限校验互通。
//
// SysMenuEntity 关键字段：
//   menuId / parentId / menuName / typeId(菜单套) / menuType(M=目录 C=菜单 F=按钮) / perms

// 菜单节点类型统一放在 @/service/api/system/menu（sys_menu 表），此处再导出以保持本模块 API 面不变。

/**
 * 角色管理 API
 *
 * 注意：后端实际提供角色 CRUD 的控制器是
 *   flowengine-modules/flowengine-system/.../system/SysRoleController.java
 * 其类级 @RequestMapping 为 "/system/role"（RuoYi-Vue-Plus 风格，列表返回 {rows,total}）。
 * 这里全部对接 /system/role/*，不要再使用 /admin/role/*（该前缀后端没有对应控制器）。
 *
 * 【2026-10-15 修复】本文件原先用 `http.createRequest(url, config)`，但全仓**根本不存在**
 * `http` 这个标识符（既非 import 也非全局变量，vue-tsc 一直报 TS2304 "Cannot find name 'http'"），
 * 运行时一调用就抛 `ReferenceError: http is not defined`，导致角色列表/菜单授权全部拿不到数据。
 * 统一改为项目标准的 `request`（@/service/request 的 createFlatRequest，返回 { data, error, response }）。
 */

/** 获取角色列表（分页） */
export function fetchGetRoleList(params: RoleSearchParams) {
  return request<Api.Common.PaginatingQueryRecord<RoleItem>>({
    url: '/system/role/list',
    method: 'GET',
    params
  });
}

/** 新增角色 */
export function fetchCreateRole(data: Partial<RoleItem>) {
  return request({
    url: '/system/role',
    method: 'POST',
    data
  });
}

/** 编辑角色 */
export function fetchUpdateRole(data: Partial<RoleItem>) {
  return request({
    url: '/system/role',
    method: 'PUT',
    data
  });
}

/** 删除角色 */
export function fetchDeleteRole(roleId: CommonType.IdType) {
  return request({
    url: `/system/role/${roleId}`,
    method: 'DELETE'
  });
}

/** 批量删除角色 */
export function fetchBatchDeleteRole(roleIds: CommonType.IdType[]) {
  return request({
    url: `/system/role/${roleIds.join(',')}`,
    method: 'DELETE'
  });
}

/** 修改角色状态 */
export function fetchUpdateRoleStatus(params: { roleId: CommonType.IdType; status: Api.Common.EnableStatus }) {
  return request({
    url: '/system/role/changeStatus',
    method: 'PUT',
    data: params
  });
}

/** 修改角色数据权限 */
export function fetchUpdateRoleDataScope(data: {
  roleId: CommonType.IdType;
  dataScope: string;
  deptIds?: CommonType.IdType[];
  menuIds?: CommonType.IdType[];
}) {
  return request({
    url: '/system/role/dataScope',
    method: 'PUT',
    data
  });
}

/** 获取角色部门树（数据范围=按明细设置时使用） */
export function fetchGetRoleDeptTreeSelect(roleId: CommonType.IdType) {
  return request<{ checkedKeys: CommonType.IdType[]; depts: any[] }>({
    url: `/system/role/deptTree/${roleId}`,
    method: 'GET'
  });
}

/** 获取角色下分配的用户列表 */
export function fetchGetRoleAssignUserList(params: {
  roleId: CommonType.IdType;
  pageNum?: number;
  pageSize?: number;
  userName?: string;
  loginName?: string;
}) {
  return request<Api.Common.PaginatingQueryRecord<UserItem>>({
    url: '/system/role/authUser/allocatedList',
    method: 'GET',
    params
  });
}

/** 角色分配用户 */
export function fetchAssignUsersToRole(params: { roleId: CommonType.IdType; userIds: CommonType.IdType[] }) {
  return request({
    url: '/system/role/authUser/selectAll',
    method: 'PUT',
    params,
    // 后端 Spring @RequestParam List<Long> userIds 不识别 userIds[] 带方括号的参数名，
    // indexes: null 让它输出 userIds=1&userIds=2（同 user.ts 的修复）。
    paramsSerializer: {
      indexes: null
    }
  });
}

/** 角色取消分配用户 */
export function fetchUnassignUserFromRole(params: { roleId: CommonType.IdType; userId: CommonType.IdType }) {
  return request({
    url: '/system/role/authUser/cancel',
    method: 'PUT',
    data: params
  });
}

/** 获取用户列表（用于选择） */
export function fetchGetUserListForSelect(params: UserSearchParams) {
  return request<Api.Common.PaginatingQueryRecord<UserItem>>({
    url: '/admin/user/page',
    method: 'GET',
    params
  });
}

/** 获取上下级用户关系列表 */
export function fetchGetLevelUserList() {
  return request<LevelUserConfig[]>({
    url: '/admin/user/level/list',
    method: 'GET'
  });
}

/** 保存上下级用户配置 */
export function fetchSaveLevelUser(data: LevelUserConfig) {
  return request({
    url: '/admin/user/level',
    method: 'POST',
    data
  });
}

/** 删除上下级用户配置 */
export function fetchDeleteLevelUser(id: CommonType.IdType) {
  return request({
    url: '/admin/user/level',
    method: 'DELETE',
    params: { id }
  });
}

export interface LevelUserConfig {
  id?: CommonType.IdType;
  userId: CommonType.IdType;
  userName: string;
  photo?: string;
  levelType: number;
  children: UserItem[];
  userList: UserItem[];
}

export type { AdminMenuNode };

// ==================== 菜单节点数据源（20261015 切换为 menu-admin 接口） ====================
//
// 【背景】角色授权树原先读 /fe/admin/sys/menu/all（若依默认菜单 sys_menu 全量）。
//   用户要求改用「菜单管理(/menu-admin/home)」那套数据源，以支持多套菜单多选。
//
// 事实澄清：两者**读的是同一张物理表 sys_menu**（/fe/sys/menu/getMenuByMenuType
//   执行 SELECT * FROM sys_menu WHERE del_flag='0' AND CAST(type AS TEXT)=?），
//   区别只在「取数方式」：
//     - /fe/admin/sys/menu/all  ：一次取全表，前端再按 typeId 分组，套数多时冗余。
//     - /fe/sys/menu/getMenuType + getMenuByMenuType：按「菜单套」逐套取，
//       并且返回体带 routeName 驼峰别名与 ext_data 扩展字段，与侧栏/菜单管理同源。
//   切换后授权树看到的就是「菜单管理里配置的那几套菜单」，天然支持多选。
//
// 列名映射：compat 接口返回的是 sys_menu 原始蛇形列名（menu_id/parent_id/menu_name/
//   menu_type/type/path/component/perms/...），另补了 id/parentId/name/routeName 别名。
//   这里统一 normalize 成 AdminMenuNode，避免上层到处判两种命名。

/** compat 接口的菜单行（sys_menu 原始列 + 驼峰别名） */
interface RawMenuRow {
  [key: string]: unknown;
  menu_id?: unknown;
  parent_id?: unknown;
  menu_name?: unknown;
  menu_type?: unknown;
  type?: unknown;
  route_name?: unknown;
}

/** 取第一个非空值 */
function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    const v = obj[k];
    if (v !== null && v !== undefined && v !== '') return v;
  }
  return undefined;
}

/** toNumber：字符串/数字统一转 number，非法返回 undefined（menuId 是主键，不能 NaN） */
function toNum(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/** 把 compat 返回的原始菜单行规整为 AdminMenuNode */
function normalizeMenuRow(raw: RawMenuRow): AdminMenuNode {
  const o = raw as Record<string, unknown>;
  const menuId = toNum(pick(o, ['menuId', 'menu_id', 'id']));
  return {
    menuId: menuId ?? 0,
    parentId: toNum(pick(o, ['parentId', 'parent_id'])),
    menuName: (pick(o, ['menuName', 'menu_name', 'name']) as string) ?? '',
    typeId: (pick(o, ['typeId', 'type']) as number | string) ?? undefined,
    menuType: (pick(o, ['menuType', 'menu_type']) as string) ?? undefined,
    perms: (pick(o, ['perms']) as string) ?? undefined,
    routeName: (pick(o, ['routeName', 'route_name']) as string) ?? undefined,
    path: (pick(o, ['path']) as string) ?? undefined,
    component: (pick(o, ['component']) as string) ?? undefined
  };
}

/** getMenuByMenuType 的返回体 */
interface MenuByTypeResponse {
  menuType?: string | number;
  menuList?: RawMenuRow[];
}

/**
 * 按菜单套 ID 拉取该套下的全部菜单节点（含 F 按钮节点），已规整为 AdminMenuNode。
 *
 * 后端：GET /fe/sys/menu/getMenuByMenuType?type=<菜单套ID>
 * 注意 type 传**字符串**（后端把大数 ID 当字符串比较；menu-admin 侧同样如此）。
 */
export function fetchGetMenusByType(type: string | number) {
  return request<MenuByTypeResponse>({
    url: '/fe/sys/menu/getMenuByMenuType',
    method: 'GET',
    params: { type: String(type) }
  }).then((res: FlatResponseData<unknown, MenuByTypeResponse | undefined>) => {
    const rows = (res.data as MenuByTypeResponse | undefined)?.menuList;
    const list: AdminMenuNode[] = Array.isArray(rows) ? rows.map(normalizeMenuRow) : [];
    // 覆写 data 为规整后的 AdminMenuNode[]，上层直接消费（保留 error/response 结构）
    return { ...res, data: list };
  });
}

/** 获取角色已授权的菜单 */
export function fetchGetAdminRoleMenus(roleId: CommonType.IdType) {
  return request<AdminMenuNode[]>({
    url: `/fe/admin/sys/role/${roleId}/menus`,
    method: 'GET'
  });
}

// ==================== 以下为「若依默认菜单」旧数据源，已停用（保留备查） ====================
//
// 【20261015 停用说明】
// 原因：用户要求角色授权的菜单源改用「菜单管理(/menu-admin/home)」那套（多套菜单多选），
//   而本函数返回的是 sys_menu 全表平铺（不区分菜单套取数），与侧栏菜单管理不同源。
//   保留代码是为了万一需要回滚时可直接恢复；新代码请勿再引用。
//
// /** 获取全部菜单节点（平铺，含各菜单套与按钮节点） */
// export function fetchGetAdminMenuList() {
//   return request<AdminMenuNode[]>({
//     url: '/fe/admin/sys/menu/all',
//     method: 'GET'
//   });
// }

/** 角色保存/更新载荷（对齐后端 SysRoleSaveDTO） */
export interface AdminRoleSavePayload {
  roleId?: CommonType.IdType;
  roleName: string;
  roleKey: string;
  roleSort?: number;
  dataScope?: string;
  menuCheckStrictly?: string;
  deptCheckStrictly?: string;
  status?: string;
  remark?: string;
  /** 授权的菜单/按钮节点 ID */
  menuIds?: CommonType.IdType[];
  /** 授权的部门 ID */
  deptIds?: CommonType.IdType[];
}

/**
 * 新建角色（可同时带 menuIds / deptIds，后端返回带 roleId 的角色实体）
 *
 * 后端：POST /fe/admin/sys/role  SysRoleSaveDTO -> R<SysRoleEntity>
 */
export function fetchCreateAdminRole(data: AdminRoleSavePayload) {
  return request<{ roleId: CommonType.IdType }>({
    url: '/fe/admin/sys/role',
    method: 'POST',
    data
  });
}

/** 更新角色（可同时带 menuIds / deptIds） */
export function fetchUpdateAdminRole(roleId: CommonType.IdType, data: AdminRoleSavePayload) {
  return request<{ roleId: CommonType.IdType }>({
    url: `/fe/admin/sys/role/${roleId}`,
    method: 'PUT',
    data: { ...data, roleId }
  });
}

/**
 * 角色授权（菜单 + 部门）
 *
 * 后端：PUT /fe/admin/sys/role/{roleId}/authorize?menuIds=..&deptIds=..
 * 注意：Spring @RequestParam List<Long> 不识别 menuIds[] 这种带方括号的参数名，
 *      paramsSerializer: { indexes: null } 让它输出 menuIds=1&menuIds=2（见 user.ts 同款修复）。
 */
export function fetchAuthorizeAdminRole(
  roleId: CommonType.IdType,
  payload: { menuIds?: CommonType.IdType[]; deptIds?: CommonType.IdType[] }
) {
  return request({
    url: `/fe/admin/sys/role/${roleId}/authorize`,
    method: 'PUT',
    params: payload,
    paramsSerializer: {
      indexes: null
    }
  });
}

// ==================== 虚拟按钮节点注册（P2，见 docs/20261015-按钮权限开发规范.md §4） ====================
// 背景：代码里的 hasAuth 权限点在 sys_menu 里没有对应 F 节点时，
// 授权树上看不到、也无法勾选。前端在授权树里把这些「代码有、菜单无」的权限点渲染成
// 灰色虚拟节点；用户勾选后，保存角色前先调本接口把它们真正落库成 F 节点，再授权。
//
// 后端：POST /fe/admin/sys/menu（SysMenuSaveDTO）
//   - 必须传 type（菜单套 ID），否则落库后归属丢失（20261015 已给 DTO 补该字段，
//     并支持从 parentId 继承）。
//   - perms 唯一：后端 checkPermsUnique 会拒重复，故注册前需先去重（见 AddRoleModal）。

/** 新建菜单/按钮节点的载荷（对齐 SysMenuSaveDTO） */
export interface AdminMenuCreatePayload {
  menuName: string;
  parentId: number;
  /** 所属菜单套 ID，对应 sys_menu.type */
  type: number;
  /** F = 按钮 */
  menuType?: string;
  /** 权限标识，F 节点必填 */
  perms?: string;
  sort?: number;
  status?: string;
  visible?: string;
  icon?: string;
  remark?: string;
}

/** 新建菜单/按钮节点，返回落库后的实体（含生成的 menuId） */
export function fetchCreateAdminMenu(data: AdminMenuCreatePayload) {
  return request<AdminMenuNode>({
    url: '/fe/admin/sys/menu',
    method: 'POST',
    data
  });
}
