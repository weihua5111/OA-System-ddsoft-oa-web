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

/* ==================== 菜单访问校验（/fe/sys/menu 兼容入口） ==================== */

/**
 * 服务端判定的验证类型（数据源 sys_menu_extend.verify_type）。
 *
 * 与配置管理接口（/system/menu/verify/config）的区别：
 *   - config 接口用于菜单管理页读写配置；
 *   - 本组接口用于「用户打开菜单时」的运行时判定与口令校验。
 */
export interface MenuVerifyTypeResult {
  verifyType: VerifyType;
  needVerify: boolean;
  cacheMinutes?: number;
}

/** 菜单访问密码校验结果 */
export interface MenuPasswordVerifyResult {
  verified: boolean;
  menuId: string | number;
  verifyType?: VerifyType;
  message?: string;
}

/**
 * 读取菜单访问验证类型
 * @param menuId 菜单ID
 */
export function fetchGetMenuVerifyType(menuId: string | number) {
  return request<MenuVerifyTypeResult>({
    url: '/fe/sys/menu/verify/type',
    method: 'get',
    params: { menuId }
  });
}

/**
 * 提交菜单访问密码
 * @param menuId 菜单ID
 * @param password 用户输入的口令
 */
export function fetchVerifyMenuPassword(menuId: string | number, password: string) {
  return request<MenuPasswordVerifyResult>({
    url: '/fe/sys/menu/verify/pwd',
    method: 'get',
    params: { menuId, password }
  });
}

/**
 * 回跳域名 / IP 列表
 *
 * 后端当前返回空数组（无配置来源），保留接口以便后续接入白名单校验时前端无需再改。
 */
export function fetchGetMenuBackUris() {
  return request<string[]>({
    url: '/fe/sys/menu/uris/back',
    method: 'get'
  });
}

/** 菜单准入校验结果（非密码类：手机/用户/部门/角色） */
export interface MenuAccessResult {
  verified: boolean;
  menuId: string | number;
  verifyType?: VerifyType;
  /** verifyType=1 时为 true，表示需走口令校验（/fe/sys/menu/verify/pwd） */
  needPassword?: boolean;
  message?: string;
}

/**
 * 菜单准入校验
 *
 * 按 verify_type 判定当前登录用户能否打开该菜单：
 *   0 直接放行；1 返回 needPassword=true 交给口令接口；2 手机验证（未开通，不放行）；
 *   3/4/5 比对当前用户的用户/部门/角色是否在菜单配置的名单内。
 * @param menuId 菜单ID
 */
export function fetchCheckMenuAccess(menuId: string | number) {
  return request<MenuAccessResult>({
    url: '/fe/sys/menu/verify/access',
    method: 'get',
    params: { menuId }
  });
}
