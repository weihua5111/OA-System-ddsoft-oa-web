/**
 * 认证存储共享工具
 * 功能：统一设计器与主应用的 token 存储
 *
 * 【存储结构】
 * - 模块内存：access token 的唯一真源，刷新页面即丢失，靠 refresh cookie 静默换发
 * - localStorage：只保留 sso_user / sso_backend / login_type 等非凭据信息，
 *   供跨应用识别登录方式，不再落任何 token
 *
 * 【为什么不再写 localStorage】
 * localStorage 里的 token 对所有脚本可读，一次 XSS 就能被整体窃走并长期复用；
 * 内存里的模块级变量不挂在 window 上，注入脚本无法读取。
 */

import { clearSessionToken, getSessionToken, setSessionToken } from '@/utils/auth/tokenStore';

/** 统一取 access token（design 和 main 共用同一份内存值） */
export function getToken(): string {
  return getSessionToken();
}

/** 统一写 access token（只进内存） */
export function setToken(token: string) {
  setSessionToken(token);
}

/**
 * 清理认证存储
 * 说明：凭据只清内存，localStorage 侧的 sso_* 只是非敏感的登录方式标记，一并清掉
 * 保证任何登录方式的登出都能完全清理状态
 */
export function clearAuthStorage() {
  clearSessionToken();
  localStorage.removeItem('sso_token');
  localStorage.removeItem('sso_user');
  localStorage.removeItem('sso_backend');
  localStorage.removeItem('login_type');
  localStorage.removeItem('login_app_id');
  window.localStorage.removeItem('access_token');
}
