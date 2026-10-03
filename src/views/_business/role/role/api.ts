import type { RoleItem, RoleSearchParams, UserItem, UserSearchParams } from './types';

/** 获取角色列表 */
export function fetchGetRoleList(params: RoleSearchParams) {
  return http.createRequest<Api.Common.PaginatingResultData<RoleItem>>('/admin/role/page', {
    method: 'GET',
    params
  });
}

/** 新增角色 */
export function fetchCreateRole(data: RoleItem) {
  return http.createRequest('/admin/role', {
    method: 'POST',
    data
  });
}

/** 编辑角色 */
export function fetchUpdateRole(data: RoleItem) {
  return http.createRequest('/admin/role', {
    method: 'PUT',
    data
  });
}

/** 删除角色 */
export function fetchDeleteRole(roleId: CommonType.IdType) {
  return http.createRequest('/admin/role/delete', {
    method: 'DELETE',
    params: { roleId }
  });
}

/** 批量删除角色 */
export function fetchBatchDeleteRole(roleIds: CommonType.IdType[]) {
  return http.createRequest('/admin/role/delete', {
    method: 'DELETE',
    data: roleIds
  });
}

/** 修改角色状态 */
export function fetchUpdateRoleStatus(params: { roleId: CommonType.IdType; status: Api.Common.EnableStatus }) {
  return http.createRequest('/admin/role/updateStatus', {
    method: 'PUT',
    params
  });
}

/** 修改角色数据权限 */
export function fetchUpdateRoleDataScope(data: {
  roleId: CommonType.IdType;
  dataScope: string;
  deptIds?: CommonType.IdType[];
}) {
  return http.createRequest('/admin/role/dataScope', {
    method: 'PUT',
    data
  });
}

/** 获取角色下分配的用户列表 */
export function fetchGetRoleAssignUserList(params: { roleId: CommonType.IdType } & Api.Common.PagingParams) {
  return http.createRequest<Api.Common.PaginatingResultData<UserItem>>('/admin/role/authUser/page', {
    method: 'GET',
    params
  });
}

/** 角色分配用户 */
export function fetchAssignUsersToRole(params: { roleId: CommonType.IdType; userIds: CommonType.IdType[] }) {
  return http.createRequest('/admin/role/authUser', {
    method: 'POST',
    params
  });
}

/** 角色取消分配用户 */
export function fetchUnassignUserFromRole(params: { roleId: CommonType.IdType; userId: CommonType.IdType }) {
  return http.createRequest('/admin/role/authUser/cancel', {
    method: 'POST',
    params
  });
}

/** 获取用户列表（用于选择） */
export function fetchGetUserListForSelect(params: UserSearchParams) {
  return http.createRequest<Api.Common.PaginatingResultData<UserItem>>('/admin/user/page', {
    method: 'GET',
    params
  });
}

/** 获取上下级用户关系列表 */
export function fetchGetLevelUserList() {
  return http.createRequest<{ data: LevelUserConfig[] }>('/admin/user/level/list', {
    method: 'GET'
  });
}

/** 保存上下级用户配置 */
export function fetchSaveLevelUser(data: LevelUserConfig) {
  return http.createRequest('/admin/user/level', {
    method: 'POST',
    data
  });
}

/** 删除上下级用户配置 */
export function fetchDeleteLevelUser(id: CommonType.IdType) {
  return http.createRequest('/admin/user/level', {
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
