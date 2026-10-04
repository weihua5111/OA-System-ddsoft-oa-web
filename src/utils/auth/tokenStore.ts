/**
 * 会话令牌的内存单一真源
 *
 * access token 不再写入 localStorage：模块级变量不挂在 window 上，注入的脚本拿不到它，
 * XSS 因此无法像读 localStorage 那样一次性窃走长期凭据。代价是刷新页面即丢失，
 * 靠 HttpOnly 的 refresh cookie 静默换发（见 ensureSessionToken）。
 *
 * 跨应用 SSO 的令牌交接走 URL（?token=），由路由守卫消费后立即抹掉地址栏，不做持久化。
 * 若存在尚未改造的兄弟应用仍依赖 localStorage 里的 sso_token，
 * 可将 VITE_AUTH_LEGACY_SSO_TOKEN 置为 Y 临时保留写入。
 */

/** access token 仅存活于内存 */
let accessToken = '';

/** 令牌交接开关：默认关闭，仅兼容未改造的兄弟应用时开启 */
const LEGACY_SSO_TOKEN = import.meta.env.VITE_AUTH_LEGACY_SSO_TOKEN === 'Y';

export function getSessionToken(): string {
  return accessToken;
}

export function setSessionToken(token: string | null | undefined): void {
  accessToken = token ? String(token) : '';
  if (LEGACY_SSO_TOKEN && accessToken) {
    window.localStorage.setItem('sso_token', accessToken);
  }
}

export function clearSessionToken(): void {
  accessToken = '';
  if (LEGACY_SSO_TOKEN) {
    window.localStorage.removeItem('sso_token');
  }
}

/** 刷新 bootstrap 的并发合并：多个调用同时进来只发一次续期请求 */
let bootstrapping: Promise<boolean> | null = null;

/**
 * 真正的续期动作
 * 动态 import 是有意为之：session api 依赖 request，request 又依赖本模块的取值函数，
 * 静态 import 会形成初始化环，模块求值顺序可能导致拿到未初始化的绑定。
 */
async function redeem(): Promise<boolean> {
  try {
    const { fetchRefreshToken } = await import('@/service/api/session');
    const { error, data } = await fetchRefreshToken();
    if (error || !data?.access_token) {
      return false;
    }
    setSessionToken(data.access_token);
    return true;
  } catch {
    return false;
  }
}

export async function ensureSessionToken(): Promise<boolean> {
  if (accessToken) return true;
  if (bootstrapping) return bootstrapping;

  bootstrapping = redeem().finally(() => {
    bootstrapping = null;
  });

  return bootstrapping;
}

/** 主动续期：供 axios 在收到 token 过期响应时调用 */
export async function refreshSessionToken(): Promise<boolean> {
  return redeem();
}
