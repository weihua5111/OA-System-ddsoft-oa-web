/**
 * 会话令牌的内存单一真源
 *
 * access token 不再写入 localStorage：模块级变量不挂在 window 上，注入的脚本拿不到它，
 * XSS 因此无法像读 localStorage 那样一次性窃走长期凭据。代价是刷新页面即丢失，
 * 靠 HttpOnly 的 refresh cookie 静默换发（见 ensureSessionToken）。
 *
 * ===================== 兄弟应用 / 跨应用接入须知 =====================
 *
 * 本应用已停止向 localStorage 写入 sso_token（SSO_KEYS.TOKEN）。如果你在别的前端里
 * 用 localStorage.getItem('sso_token') 取令牌，现在拿到的一定是 null —— 不是 bug，
 * 是刻意改的：令牌落盘等同于把长期凭据交给任何一个注入脚本。
 *
 * 仍会写入 localStorage 的只有非凭据信息，可以照旧读取：
 *   sso_user / sso_backend / login_type / login_app_id
 * 它们只用来判断"哪个用户在哪个后台登过"，不能当令牌用。
 *
 * 需要令牌的兄弟应用请按下面三种方式之一接入，按推荐顺序：
 *   1. 同源部署：直接调 POST /auth/refresh，浏览器会自动带上 HttpOnly 的
 *      refresh_token cookie，响应里就是新的 access token。前端拿不到 cookie 本身，
 *      也就偷不走长期凭据。
 *   2. 跨应用跳转：由 SSO Center 把令牌放在一次性的 ?token= 上跳过来，
 *      落地页的路由守卫读完立刻用 replaceState 抹掉地址栏（见 router/guard/route.ts
 *      的 restoreSSOLoginFromUrl / stripTokenFromUrl），全程不落盘。
 *   3. 过渡期：把环境变量 VITE_AUTH_LEGACY_SSO_TOKEN 设为 'Y'，本模块会退回旧行为
 *      继续写 sso_token。**这只是给未改造应用的缓冲，不是长期方案**，改造完请关掉。
 *
 * 另外：WebSocket / SSE 握手现在用 POST /auth/connection-ticket 换的短时效票据，
 * 不再把令牌拼在 URL 上，靠 URL 传令牌的旧写法同样拿不到值。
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

/**
 * 换一张长连接票据（WebSocket / SSE 握手用）
 *
 * 握手请求发不出自定义请求头，早前只能把 access token 拼在 URL 上；URL 会落到
 * 浏览历史、Referer 与网关日志里，等于公开长期凭据。改为先换一张短时效票据，
 * 服务端凭票换回真正的令牌，令牌本身不出现在 URL 上。
 *
 * @returns 票据明文；未登录或换票失败时返回 null
 */
export async function issueConnectionTicket(): Promise<string | null> {
  // 票据必须由已登录会话签发，先确保内存里有可用令牌
  if (!(await ensureSessionToken())) {
    return null;
  }
  try {
    const { fetchConnectionTicket } = await import('@/service/api/session');
    const { error, data } = await fetchConnectionTicket();
    if (error || !data?.ticket) {
      return null;
    }
    return data.ticket;
  } catch {
    return null;
  }
}
