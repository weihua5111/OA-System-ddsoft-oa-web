/**
 * 应用管理API类型定义
 * 20260515-陈伟华-应用管理功能前端类型定义
 */

/** 快捷应用 */
export interface QuickApp {
  id?: number;
  appId: number;
  appName?: string;
  appUrl?: string;
  appIcon?: string;
  sortNo?: number;
  source?: string;
}

/** 最近使用应用 */
export interface RecentApp {
  id?: number;
  appId: number;
  appName?: string;
  appUrl?: string;
  appIcon?: string;
  useCount?: number;
  lastUseTime?: string;
  source?: string;
}

/** 我的应用 */
export interface MyApp {
  id?: number;
  appId: number;
  appName?: string;
  appUrl?: string;
  appIcon?: string;
  sortNo?: number;
}

/** 应用角标 */
export interface AppBadge {
  [appId: string]: number;
}

/** 应用权限配置 */
export interface PermissionConfig {
  userIds: number[];
  deptIds: number[];
  roleIds: number[];
}

/** 权限保存请求 */
export interface PermissionSaveRequest {
  appId: number;
  userIds: number[];
  deptIds: number[];
  roleIds: number[];
}
