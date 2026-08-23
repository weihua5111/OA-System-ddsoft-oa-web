/**
 * 20260328-陈伟华-认证存储共享工具
 * 功能：统一设计器与主应用的 token 存储
 *
 * 【存储结构】
 * - access_token：design 和 main 共用，设计器 axios 直接读此 key
 * - sso_token：跨应用感知，其他后端 SSO 回调写此 key
 * - localStg('token')：历史兼容，VITE_STORAGE_PREFIX 为空时等同于 token
 *
 * 【统一登录机制】
 * - setToken()：登录时写入 access_token + sso_token，同时兼容设计器和跨应用场景
 * - getToken()：读 access_token，设计器和主应用路由守卫通用
 * - clearAuthStorage()：清除所有存储，保证登出一致性
 */

/**
 * 20260328-陈伟华-统一取 access_token（design 和 main 共用同一 key）
 */
import { localStg } from '@/utils/storage';

export function getToken(): string {
  return window.localStorage.getItem('access_token') || '';
}

/** 20260328-陈伟华-统一写 access_token + sso_token（兼容设计器 + 跨应用感知） */
export function setToken(token: string) {
  // 1. 主应用 axios（getAuthorization）和 soybean 路由守卫用 localStg
  //    localStg 底层 = localStorage.setItem('token', JSON.stringify(token))，读取时自动 JSON.parse
  localStg.set('token', token);
  // 2. 设计器 axios（resolveDesignAuthToken）和 SSO 统一存储用 raw string
  window.localStorage.setItem('access_token', token);
  window.localStorage.setItem('sso_token', token);
}

/**
 * 20260325-陈伟华-清理认证存储
 * 说明：同时清除 SSO 统一存储，保证任何登录方式的登出都能完全清理状态
 */
export function clearAuthStorage() {
  localStg.remove('token');
  localStg.remove('refreshToken');
  localStorage.removeItem('sso_token');
  localStorage.removeItem('sso_user');
  localStorage.removeItem('sso_backend');
  localStorage.removeItem('login_type');
  localStorage.removeItem('login_app_id');
  window.localStorage.removeItem('access_token');
}
