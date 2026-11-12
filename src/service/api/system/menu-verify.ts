/**
 * 菜单验证配置 API
 */
import { request } from '@/service/request';

/** 验证类型枚举 */
export enum VerifyType {
  NONE = 0, // 无需验证
  PASSWORD = 1, // 密码验证
  PHONE = 2, // 手机验证（预留）
  USER = 3, // 用户验证
  DEPT = 4, // 部门验证
  ROLE = 5 // 角色验证
}

/** 验证类型名称映射 */
export const VerifyTypeName: Record<VerifyType, string> = {
  [VerifyType.NONE]: 'page.system.menu.verify.type.none',
  [VerifyType.PASSWORD]: 'page.system.menu.verify.type.password',
  [VerifyType.PHONE]: 'page.system.menu.verify.type.phone',
  [VerifyType.USER]: 'page.system.menu.verify.type.user',
  [VerifyType.DEPT]: 'page.system.menu.verify.type.dept',
  [VerifyType.ROLE]: 'page.system.menu.verify.type.role'
};

/** 菜单验证配置 */
export interface MenuVerifyConfig {
  menuId: string | number;
  verifyType: VerifyType;
  verifyPassword?: string;
  verifyUsers?: (string | number)[];
  verifyDepts?: (string | number)[];
  verifyRoles?: (string | number)[];
  verifyCacheMinutes?: number;
}

/** 菜单验证状态 */
export interface MenuVerifyStatus {
  menuId: string | number;
  verifyType: VerifyType;
  isVerified: boolean;
  verifiedAt?: string;
  expiredAt?: string;
  message?: string;
}

/** 密码验证请求 */
export interface PasswordVerifyRequest {
  menuId: string | number;
  password: string;
}

/** 密码验证响应 */
export interface PasswordVerifyResponse {
  success: boolean;
  message?: string;
  expiredAt?: string;
}

/** 批量验证状态请求 */
export interface BatchVerifyStatusRequest {
  menuIds: (string | number)[];
}

/**
 * 获取菜单验证状态
 * @param menuId 菜单ID
 */
export function fetchGetVerifyStatus(menuId: string | number) {
  return request<MenuVerifyStatus>({
    url: `/system/menu/verify/status/${menuId}`,
    method: 'get'
  });
}

/**
 * 批量获取验证状态
 * @param menuIds 菜单ID列表
 */
export function fetchBatchVerifyStatus(menuIds: (string | number)[]) {
  return request<MenuVerifyStatus[]>({
    url: '/system/menu/verify/batch-status',
    method: 'post',
    data: menuIds
  });
}

/**
 * 密码验证
 * @param data 包含 menuId 和 password
 */
export function fetchPasswordVerify(data: PasswordVerifyRequest) {
  return request<PasswordVerifyResponse>({
    url: '/system/menu/verify/password',
    method: 'post',
    data
    // 20261113-chenweihua：isEncrypt 头已随接口加密链路退役移除（审计 E4）
  });
}

/**
 * 清除单个验证缓存
 * @param menuId 菜单ID
 */
export function fetchClearVerifyCache(menuId: string | number) {
  return request<boolean>({
    url: `/system/menu/verify/cache/${menuId}`,
    method: 'delete'
  });
}

/**
 * 清除所有验证缓存
 */
export function fetchClearAllVerifyCache() {
  return request<boolean>({
    url: '/system/menu/verify/cache-all',
    method: 'delete'
  });
}

/**
 * 获取菜单验证配置
 * @param menuId 菜单ID
 */
export function fetchGetMenuVerifyConfig(menuId: string | number) {
  return request<MenuVerifyConfig>({
    url: `/system/menu/verify/config/${menuId}`,
    method: 'get'
  });
}

/**
 * 保存菜单验证配置
 * @param data 验证配置数据
 */
export function fetchSaveMenuVerifyConfig(data: MenuVerifyConfig) {
  return request<boolean>({
    url: '/system/menu/verify/config',
    method: 'post',
    data
  });
}
