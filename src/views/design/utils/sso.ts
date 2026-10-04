/**
 * 20260324-修复：SSO 统一存储工具 (V2)
 * 功能：提供跨项目共享的登录数据存储，支持多端切换。
 * 重要：所有前端项目必须使用完全相同的 Key，才能实现跨项目登录共享。
 */

import { getSessionToken } from '@/utils/auth/tokenStore';

// ==================== 统一 Key 定义 ====================
// 20260324-修复：所有项目必须使用相同的 Key，确保跨项目登录数据共享
export const SSO_KEYS = {
  TOKEN: 'sso_token', // JWT Token
  USER: 'sso_user', // 用户信息 JSON
  LOGIN_TYPE: 'login_type', // 登录方式: 'sso' | 'local'
  LOGIN_APP: 'login_app_id', // 登录来源应用 ID
  BACKEND: 'sso_backend' // 20260324-修复：当前使用哪个后台: 'srjeeping' | 'ruoyi'
} as const;

// ==================== 类型定义 ====================
export interface SSOUser {
  userId: string;
  username: string;
  name: string;
  avatar?: string;
  roles: string[];
  perms: string[];
  [key: string]: any;
}

export interface SSOResult {
  success: boolean;
  token?: string;
  user?: SSOUser;
  error?: string;
}

// 20260324-修复：后台类型
export type BackendType = 'srjeeping' | 'ruoyi';

// 20260324-修复：后台配置
export const BACKEND_CONFIG: Record<BackendType, { name: string; apiBase: string }> = {
  srjeeping: {
    name: import.meta.env.VITE_BACKEND_SRJEEPING_NAME || '旧jees-系统 (Jeespring)',
    apiBase: import.meta.env.VITE_BACKEND_SRJEEPING_API || '/api'
  },
  ruoyi: {
    name: import.meta.env.VITE_BACKEND_RUOYI_NAME || '新系统 (RuoYi)',
    apiBase: import.meta.env.VITE_BACKEND_RUOYI_API || '/dev-api'
  }
};

// ==================== 存储操作 ====================

/**
 * 20260324-修复：保存登录数据到 localStorage
 * @param token JWT Token
 * @param user 用户信息
 * @param loginType 登录方式 'sso' | 'local'
 * @param backend 后台类型 'srjeeping' | 'ruoyi'
 */
export function saveLoginData(token: string, user: SSOUser, loginType: 'sso' | 'local', backend?: BackendType): void {
  // 令牌不再落盘：改为调用方写入内存单一真源，跨应用交接走一次性 URL 令牌
  void token;
  localStorage.setItem(SSO_KEYS.USER, JSON.stringify(user));
  localStorage.setItem(SSO_KEYS.LOGIN_TYPE, loginType);
  localStorage.setItem(SSO_KEYS.LOGIN_APP, import.meta.env.VITE_APP_ID);
  // 20260324-修复：保存当前后台
  localStorage.setItem(SSO_KEYS.BACKEND, backend || 'srjeeping');

  console.log(`[SSO] 登录数据已保存 (${loginType}, ${backend || 'srjeeping'}):`, { user: user.username });
}

/**
 * 20260324-修复：清除登录数据
 */
export function clearLoginData(): void {
  localStorage.removeItem(SSO_KEYS.TOKEN);
  localStorage.removeItem(SSO_KEYS.USER);
  localStorage.removeItem(SSO_KEYS.LOGIN_TYPE);
  localStorage.removeItem(SSO_KEYS.LOGIN_APP);
  localStorage.removeItem(SSO_KEYS.BACKEND);

  console.log('[SSO] 登录数据已清除');
}

/**
 * 20260324-修复：获取登录用户信息
 */
export function getLoginUser(): SSOUser | null {
  const userStr = localStorage.getItem(SSO_KEYS.USER);
  if (!userStr) return null;

  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
}

/**
 * 20260324-修复：获取登录 Token
 */
export function getLoginToken(): string | null {
  return getSessionToken() || null;
}

/**
 * 20260324-修复：获取登录方式
 */
export function getLoginType(): 'sso' | 'local' | null {
  return localStorage.getItem(SSO_KEYS.LOGIN_TYPE) as 'sso' | 'local' | null;
}

/**
 * 20260324-修复：获取当前后台
 */
export function getCurrentBackend(): BackendType {
  return (localStorage.getItem(SSO_KEYS.BACKEND) as BackendType) || 'srjeeping';
}

/**
 * 20260324-修复：检查是否已登录
 */
export function isLoggedIn(): boolean {
  return Boolean(getSessionToken());
}

/**
 * 20260324-修复：获取认证请求头
 */
export function getAuthHeaders(): Record<string, string> {
  const token = getLoginToken();
  const loginType = getLoginType();
  const backend = getCurrentBackend();

  return {
    'Content-Type': 'application/json',
    'X-App-Id': import.meta.env.VITE_APP_ID,
    'X-Backend': backend,
    ...(token && { Authorization: `Bearer ${token}` }),
    ...(loginType && { 'X-Login-Type': loginType })
  };
}
