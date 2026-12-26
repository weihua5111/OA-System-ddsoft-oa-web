import { getServiceBaseURL } from '@/utils/service';
import { request } from '../request';
import { getAuthorization } from '../request/shared';

/** Get tenant list */
export function fetchTenantList() {
  return request<Api.Auth.LoginTenant>({
    url: '/auth/tenant/list',
    method: 'get'
  });
}

/** Get image code */
export function fetchCaptchaCode() {
  return request<Api.Auth.CaptchaCode>({
    url: '/auth/code',
    method: 'get'
  });
}

/**
 * Login
 *
 * 20261113-chenweihua：isEncrypt 头已随接口加密链路退役移除（审计 E4，
 * 后端 api-decrypt.enabled=false + @ApiEncrypt 摘除），传输安全交 TLS。
 *
 * @param username User name
 * @param password Password
 */
export function fetchLogin(data: Api.Auth.PwdLoginForm) {
  return request<Api.Auth.LoginToken>({
    url: '/auth/login',
    method: 'post',
    headers: {
      isToken: false,
      repeatSubmit: false
    },
    data
  });
}

/** social login callback */
export function fetchSocialLoginCallback(data: Api.Auth.SocialLoginForm) {
  return request({
    url: '/auth/social/callback',
    method: 'post',
    data
  });
}

/**
 * SSO 一次性票据交换 access token（20261113-chenweihua，审计 M1 彻底修复）。
 * 替代 ?token= URL 直信交接：票据 GETDEL 原子消费、绑定 clientId/redirectUri，
 * 后端同时下发 HttpOnly refresh cookie，令牌不再经 URL 传递。
 */
export function fetchSsoTicketExchange(data: { ticket: string; clientId: string; redirectUri: string }) {
  return request<Api.Auth.LoginToken>({
    url: '/sso/exchangeTicket',
    method: 'post',
    headers: {
      isToken: false,
      repeatSubmit: false
    },
    data
  });
}

/**
 * Register
 *
 * 20261113-chenweihua：isEncrypt 头已随接口加密链路退役移除（审计 E4）。
 */
export function fetchRegister(data: Api.Auth.RegisterForm) {
  return request<Api.Auth.LoginToken>({
    url: '/auth/register',
    method: 'post',
    headers: {
      isToken: false,
      repeatSubmit: false
    },
    data
  });
}

/** Get user info */
export function fetchGetUserInfo() {
  return request<Api.Auth.UserInfo>({ url: '/system/user/getInfo' });
}

/** Logout */
export function fetchLogout() {
  if (import.meta.env.VITE_APP_SSE === 'Y') {
    request({
      url: '/api/sse/close',
      method: 'get'
    });
  }
  return request({
    url: '/auth/logout',
    method: 'post'
  });
}

/**
 * 20261020-陈伟华-补发刷新凭据（HttpOnly cookie）
 *
 * 背景：本服务的 /auth/login 是唯一签发 refresh_token cookie 的入口，而统一登录中心（SSO）
 * 走的是「直接把 access token 交给前端」（?token= 交接、SSO API 登录），根本没执行过它。
 * 浏览器因此从来没有这张 cookie，而 access token 只活在内存里 —— 页面一刷新就丢，
 * 冷启动只能去探测 /auth/refresh，没有 cookie 必然 401。
 * 登录态确立后调一次本接口补票，把静默续期接回正常链路。
 *
 * 刻意用裸 fetch 而非统一的 request 封装：这是一次「锦上添花」的补发，失败了顶多让下次
 * 冷启动需要重新登录；若走 request 封装，一旦返回 401 会进入统一的 401 恢复流程，
 * 在刚登录成功时把会话直接清掉 —— 那才是真正的灾难。这里失败一律静默忽略。
 *
 * 幂等：后端发现当前 cookie 已对应有效票据时直接返回，普通账密登录不会重复轮换。
 */
export function establishRefreshCredential(): void {
  const authorization = getAuthorization();
  if (!authorization) return;
  fetch(`${getServiceBaseURL(import.meta.env as Env.ImportMeta).baseURL}/auth/refresh/establish`, {
    method: 'POST',
    // 与 axios 拦截器实际发送的头保持一致：后端一旦启用 clientid 绑定校验
    // （flowengine.auth.enforce-clientid），缺这个头会直接 403，补发静默失败
    headers: {
      Authorization: authorization,
      clientid: import.meta.env.VITE_APP_CLIENT_ID
    },
    credentials: 'include'
  }).catch(() => {
    // 静默：补发失败不影响本次登录，仅影响下次冷启动能否静默续期
  });
}
