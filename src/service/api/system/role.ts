/**
 * 角色管理 API
 * 对接 RuoYi-Vue-Plus 后台 /system/role/* 接口
 * 基于 Vue 3 + Naive UI + TypeScript
 */
import { request } from '@/service/request';

/** 角色信息 */
export interface RoleInfo {
  roleId?: string | number;
  roleName?: string; // 角色名称
  roleKey?: string; // 权限字符
  roleSort?: number; // 显示顺序
  dataScope?: DataScope | number; // 数据范围
  menuCheckStrictly?: boolean; // 菜单树严格显示
  deptCheckStrictly?: boolean; // 部门树严格显示
  status?: string; // 状态
  remark?: string; // 备注
  /**
   * 授权的菜单/按钮节点 ID。
   * 后端 SysRoleBo 有该字段（PUT/POST /system/role 会一并写入 sys_role_menu），
   * 此前前端类型漏声明，导致调用方传 menuIds 时报 TS2353。
   */
  menuIds?: (string | number)[];
  /** 数据范围=按明细设置时的部门 ID（后端 SysRoleBo.deptIds） */
  deptIds?: (string | number)[];
  createTime?: string;
  updateTime?: string;
}

/** 角色查询参数 */
export interface RoleSearchParams {
  pageNum?: number;
  pageSize?: number;
  roleName?: string;
  roleKey?: string;
  status?: string;
}

/** 角色用户信息 */
export interface RoleUserInfo {
  userId?: string | number;
  userName?: string;
  nickName?: string;
  deptName?: string;
  email?: string;
  phonenumber?: string;
  status?: string;
  createTime?: string;
}

/** 菜单权限树节点 */
export interface MenuTreeNode {
  menuId?: string | number;
  menuName?: string;
  parentId?: string | number;
  children?: MenuTreeNode[];
  [key: string]: any;
}

/** 角色菜单树选择 */
export interface RoleMenuTreeSelect {
  checkedKeys?: (string | number)[];
  menus?: MenuTreeNode[];
}

/** 数据范围枚举 */
export enum DataScope {
  ALL_DATA = 1, // 全部数据权限
  COMPANY_FOLLOWING = 2, // 公司及以下数据权限
  COMPANY = 3, // 公司数据权限
  DEPT_FOLLOWING = 4, // 部门及以下数据权限
  DEPT = 5, // 部门数据权限
  PERSONAL = 8, // 仅本人数据权限
  CUSTOM = 9 // 按明细设置数据权限
}

/**
 * 获取角色列表（分页）
 */
export function fetchGetRoleList(params?: RoleSearchParams) {
  return request<{ rows: RoleInfo[]; total: number }>({
    url: '/system/role/list',
    method: 'get',
    params
  });
}

/**
 * 获取所有角色列表（不分页）
 */
export function fetchGetAllRoleList() {
  return request<RoleInfo[]>({
    url: '/system/role/list',
    method: 'get',
    params: { pageNum: 1, pageSize: 9999 }
  });
}

/**
 * 获取角色详情
 */
export function fetchGetRoleDetail(roleId: string | number) {
  return request<RoleInfo>({
    url: `/system/role/${roleId}`,
    method: 'get'
  });
}

/**
 * 新增角色
 */
export function fetchCreateRole(data: Partial<RoleInfo>) {
  return request<RoleInfo>({
    url: '/system/role',
    method: 'post',
    data
  });
}

/**
 * 修改角色
 */
export function fetchUpdateRole(data: Partial<RoleInfo>) {
  return request<RoleInfo>({
    url: '/system/role',
    method: 'put',
    data
  });
}

/**
 * 删除角色
 */
export function fetchDeleteRole(roleId: string | number) {
  return request<void>({
    url: `/system/role/${roleId}`,
    method: 'delete'
  });
}

/**
 * 批量删除角色
 */
export function fetchBatchDeleteRole(roleIds: (string | number)[]) {
  return request<void>({
    url: `/system/role/${roleIds.join(',')}`,
    method: 'delete'
  });
}

/**
 * 修改角色状态
 */
export function fetchUpdateRoleStatus(data: { roleId: string | number; status: string }) {
  return request<void>({
    url: '/system/role/changeStatus',
    method: 'put',
    data
  });
}

/**
 * 获取角色已分配用户列表
 */
export function fetchGetAssignUserList(params: { roleId: string | number } & { pageNum?: number; pageSize?: number }) {
  return request<{ rows: RoleUserInfo[]; total: number }>({
    url: `/system/role/authUser/allocatedList`,
    method: 'get',
    params
  });
}

/**
 * 取消授权用户
 */
export function fetchRemoveRoleUser(data: { roleId: string | number; userId: string | number }) {
  return request<void>({
    url: '/system/role/authUser/cancel',
    method: 'put',
    data
  });
}

/**
 * 批量选择用户授权
 */
export function fetchBatchAuthUser(data: { roleId: string | number; userIds: (string | number)[] }) {
  return request<void>({
    url: '/system/role/authUser/selectAll',
    method: 'put',
    params: { roleId: data.roleId, userIds: data.userIds.join(',') }
  });
}

/**
 * 获取角色部门树
 */
export function fetchGetRoleDeptTree(roleId: string | number) {
  return request<{ checkedKeys: (string | number)[]; depts: any[] }>({
    url: `/system/role/deptTree/${roleId}`,
    method: 'get'
  });
}

/**
 * 修改数据权限
 */
export function fetchUpdateDataScope(data: {
  roleId: string | number;
  dataScope: number;
  deptIds?: (string | number)[];
}) {
  return request<void>({
    url: '/system/role/dataScope',
    method: 'put',
    data
  });
}

/**
 * 获取角色选择框列表
 */
export function fetchGetRoleOptionselect() {
  return request<RoleInfo[]>({
    url: '/system/role/optionselect',
    method: 'get'
  });
}

// 别名：兼容旧调用方式
export const fetchGetRoleSelect = fetchGetRoleOptionselect;
