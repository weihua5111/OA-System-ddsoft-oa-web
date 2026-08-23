/** 角色数据 */
export interface RoleItem {
  id?: CommonType.IdType;
  roleId?: CommonType.IdType;
  roleName: string;
  roleKey: string;
  roleSort: number;
  dataScope?: string;
  menuCheckStrictly?: boolean;
  status: Api.Common.EnableStatus;
  remark?: string;
  menuIds?: CommonType.IdType[];
  officeId?: CommonType.IdType;
  officeName?: string;
  roleType?: string;
  deptIds?: CommonType.IdType[];
  sysData?: string;
}

/** 角色搜索参数 */
export interface RoleSearchParams extends Api.Common.PagingParams {
  roleName?: string;
  roleKey?: string;
  status?: Api.Common.EnableStatus | null;
  params?: Record<string, string>;
}

/** 用户数据 */
export interface UserItem {
  id?: CommonType.IdType;
  userId?: CommonType.IdType;
  userName: string;
  loginName: string;
  phone?: string;
  mobile?: string;
  email?: string;
  photo?: string;
  companyName?: string;
  officeName?: string;
  companyId?: CommonType.IdType;
  officeId?: CommonType.IdType;
}

/** 用户搜索参数 */
export interface UserSearchParams extends Api.Common.PagingParams {
  userName?: string;
  loginName?: string;
  phonenumber?: string;
  status?: Api.Common.EnableStatus | null;
}

/** 角色类型选项 */
export const roleTypeOptions: Array<{ value: string; label: string }> = [
  { value: 'assignment', label: '任务分配' },
  { value: 'security-role', label: '管理角色' },
  { value: 'user', label: '普通角色' }
];

/** 数据范围选项 */
export const dataScopeOptions: Array<{ value: string; label: string }> = [
  { value: '1', label: '全部数据' },
  { value: '2', label: '公司及以下数据' },
  { value: '3', label: '公司数据' },
  { value: '4', label: '部门及以下数据' },
  { value: '5', label: '部门数据' },
  { value: '8', label: '仅本人数据' },
  { value: '9', label: '按明细设置' }
];

/** 上下级类型 */
export enum LevelType {
  /** 同级用户 */
  Equal = 3,
  /** 下级用户 */
  Subordinate = 2,
  /** 上级用户 */
  Superior = 1
}
