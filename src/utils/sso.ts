// 20260324-陈伟华-SSO 统一存储工具
// 功能：提供跨项目共享的登录数据存储，支持多后台切换
import { getSessionToken } from '@/utils/auth/tokenStore';

// ==================== 统一 Key 定义 ====================
// 20260324-陈伟华-【关键】所有项目必须使用相同的 Key，确保跨项目登录数据共享
//
// ⚠️ TOKEN(sso_token) 已不再写入：本应用把 access token 收进内存单一真源
// （见 utils/auth/tokenStore.ts），localStorage 里再也读不到它。
// 兄弟应用若仍 getItem('sso_token')，拿到的恒为 null。
// 迁移方式（详见 tokenStore.ts 顶部注释）：
//   1) 同源：调 POST /auth/refresh，浏览器自动带 HttpOnly refresh cookie 换新令牌；
//   2) 跨应用：由 SSO Center 用一次性 ?token= 跳转，落地页读完立刻抹掉地址栏；
//   3) 过渡：给本应用设 VITE_AUTH_LEGACY_SSO_TOKEN=Y 可临时恢复写盘，改造完请关掉。
export const SSO_KEYS = {
  /** 已废弃：不再作为令牌来源保留，仅用于清理历史残留数据 */
  TOKEN: 'sso_token',
  USER: 'sso_user', // 用户信息 JSON（非凭据，仍可跨应用读）
  LOGIN_TYPE: 'login_type', // 登录方式: 'sso' | 'local'
  LOGIN_APP: 'login_app_id', // 登录来源应用 ID
  BACKEND: 'sso_backend' // 20260324-陈伟华-当前使用哪个后台: 'srjeeping' | 'ruoyi'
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

// 20260324-陈伟华-后台类型
export type BackendType = 'srjeeping' | 'ruoyi';

// 20260324-陈伟华-后台配置
export const BACKEND_CONFIG: Record<BackendType, { name: string; apiBase: string }> = {
  srjeeping: {
    name: import.meta.env.VITE_BACKEND_SRJEEPING_NAME || '老系统(Jeespring)',
    apiBase: import.meta.env.VITE_BACKEND_SRJEEPING_API || '/api'
  },
  ruoyi: {
    name: import.meta.env.VITE_BACKEND_RUOYI_NAME || '新系统(RuoYi)',
    apiBase: import.meta.env.VITE_BACKEND_RUOYI_API || '/dev-api'
  }
};

// ==================== 存储操作 ====================

/**
 * 20260324-陈伟华-保存登录数据到 localStorage
 */
export function saveLoginData(token: string, user: SSOUser, loginType: 'sso' | 'local', backend?: BackendType): void {
  // 令牌不再落盘：由调用方写入内存单一真源，跨应用交接走一次性 URL 令牌。
  // 写进 localStorage 等于让任何注入脚本都能一次性窃走会话凭据，
  // 也意味着兄弟应用不能再从这里取令牌（sso_token 恒为空，迁移方式见 SSO_KEYS 注释）。
  void token;
  localStorage.setItem(SSO_KEYS.USER, JSON.stringify(user));
  localStorage.setItem(SSO_KEYS.LOGIN_TYPE, loginType);
  localStorage.setItem(SSO_KEYS.LOGIN_APP, import.meta.env.VITE_APP_ID || 'ruoyi-plus-soybean');
  localStorage.setItem(SSO_KEYS.BACKEND, backend || 'srjeeping');

  console.log(`[SSO] 登录数据已保存 (${loginType}, ${backend || 'srjeeping'}):`, { user: user.username });
}

/**
 * 20260324-陈伟华-清除登录数据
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
 * 20260324-陈伟华-获取登录用户信息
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
 * 20260324-陈伟华-获取登录 Token
 *
 * 只从内存真源取，不读 localStorage：兄弟应用若直接 getItem('sso_token') 会拿到 null。
 * 令牌要么在内存里（刚登录/刚从 URL 交接），要么靠 POST /auth/refresh 用
 * HttpOnly cookie 换发（见 utils/auth/tokenStore.ts）。
 */
export function getLoginToken(): string | null {
  return getSessionToken() || null;
}

/**
 * 20260324-陈伟华-获取登录方式
 */
export function getLoginType(): 'sso' | 'local' | null {
  return localStorage.getItem(SSO_KEYS.LOGIN_TYPE) as 'sso' | 'local' | null;
}

/**
 * 20260324-陈伟华-获取当前后台
 */
export function getCurrentBackend(): BackendType {
  return (localStorage.getItem(SSO_KEYS.BACKEND) as BackendType) || 'srjeeping';
}

/**
 * 20260324-陈伟华-检查是否已登录
 */
export function isLoggedIn(): boolean {
  return Boolean(getSessionToken());
}

/**
 * 20260324-陈伟华-获取认证请求头
 */
export function getAuthHeaders(): Record<string, string> {
  const token = getLoginToken();
  const loginType = getLoginType();
  const backend = getCurrentBackend();

  return {
    'Content-Type': 'application/json',
    'X-App-Id': import.meta.env.VITE_APP_ID || 'ruoyi-plus-soybean',
    'X-Backend': backend,
    ...(token && { Authorization: `Bearer ${token}` }),
    ...(loginType && { 'X-Login-Type': loginType })
  };
}
