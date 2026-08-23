/**
 * 流程权限配置 - 类型定义
 */

// ==================== 权限类型 ====================

/** 权限类型枚举 */
export type PermissionType =
  | 'user'
  | 'role'
  | 'dept'
  | 'expression'
  | 'initiator'
  | 'prevStep';

/** 会签模式 */
export type CounterSignMode = 'normal' | 'or' | 'and';

// ==================== 权限配置 ====================

/** 权限配置 */
export interface PermissionConfig {
  /** 权限类型 */
  type: PermissionType;

  /** 指定用户 */
  userIds?: number[];
  userNames?: string[];

  /** 指定角色 */
  roleIds?: number[];
  roleNames?: string[];

  /** 指定部门 */
  deptIds?: number[];
  deptNames?: string[];
  /** 包含下级部门 */
  includeChildren?: boolean;

  /** 表达式 */
  expression?: string;

  /** 多选 */
  multiple?: boolean;

  /** 必选 */
  required?: boolean;

  /** 会签模式 */
  counterSign?: CounterSignMode;
}

// ==================== 权限选项 ====================

/** 权限类型选项 */
export const PERMISSION_TYPE_OPTIONS: Array<{
  label: string;
  value: PermissionType;
  description?: string;
}> = [
  { label: '指定用户', value: 'user', description: '选择特定用户' },
  { label: '指定角色', value: 'role', description: '选择特定角色' },
  { label: '指定部门', value: 'dept', description: '选择特定部门' },
  { label: '表达式', value: 'expression', description: '使用表达式配置' },
  { label: '发起人', value: 'initiator', description: '流程发起人' },
  { label: '上一步办理人', value: 'prevStep', description: '上一步的办理人' },
];

/** 会签模式选项 */
export const COUNTER_SIGN_OPTIONS: Array<{
  label: string;
  value: CounterSignMode;
  description?: string;
}> = [
  { label: '普通', value: 'normal', description: '单人办理' },
  { label: '或签', value: 'or', description: '任一人办理即可' },
  { label: '与签', value: 'and', description: '所有人必须办理' },
];

// ==================== 用户/角色/部门选项 ====================

/** 用户选项 */
export interface UserOption {
  userId: number;
  userName: string;
  nickName: string;
  deptId?: number;
  deptName?: string;
}

/** 角色选项 */
export interface RoleOption {
  roleId: number;
  roleName: string;
  roleKey: string;
}

/** 部门选项 */
export interface DeptOption {
  deptId: number;
  deptName: string;
  parentId?: number;
  children?: DeptOption[];
}

// ==================== 用户选择器 ====================

/** 用户选择器配置 */
export interface UserSelectConfig {
  /** 是否多选 */
  multiple?: boolean;
  /** 是否显示部门信息 */
  showDept?: boolean;
  /** 过滤条件 */
  filterCondition?: Record<string, unknown>;
}

// ==================== 表达式配置 ====================

/** 表达式变量 */
export interface ExpressionVariable {
  key: string;
  label: string;
  insertValue: string;
  description?: string;
}

/** 表达式模板 */
export interface ExpressionTemplate {
  label: string;
  value: string;
  variables?: ExpressionVariable[];
}

/** 常用表达式模板 */
export const EXPRESSION_TEMPLATES: ExpressionTemplate[] = [
  { label: '发起人部门', value: '${initiator.deptId}' },
  { label: '发起人角色', value: '${initiator.roleIds}' },
  { label: '发起人上级', value: '${initiator.leaderId}' },
  { label: '指定部门负责人', value: '${dept.leader}' },
  { label: '指定角色用户', value: '${role.users}' },
  { label: '上一步办理人', value: '${prev.assignee}' },
];

// ==================== 默认配置 ====================

/** 获取默认权限配置 */
export function getDefaultPermissionConfig(): PermissionConfig {
  return {
    type: 'user',
    userIds: [],
    multiple: false,
    required: true,
    counterSign: 'normal',
  };
}
