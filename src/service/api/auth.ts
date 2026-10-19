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
 * 20260830-陈伟华-修复登录参数校验异常：
 * 【根因】isEncrypt 被硬编码为 true，但项目 .env 中 VITE_APP_ENCRYPT=N，且后端 api-decrypt 密钥对为空。
 * 后端 CryptoFilter 检测到加密标头后尝试解密请求体，解密失败导致 body 变为空/乱码，
 * JsonUtils.parseObject 解析出的 PasswordLoginBody 所有字段为 null，
 * ValidatorUtils.validate() 触发 "用户名不能为空，用户密码不能为空"。
 * 【修复】isEncrypt 改为读取环境变量 import.meta.env.VITE_APP_ENCRYPT === 'Y'，与配置对齐。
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
      isEncrypt: import.meta.env.VITE_APP_ENCRYPT === 'Y',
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
 * Register
 *
 * 20260830-陈伟华-修复注册参数校验异常（与 fetchLogin 同源问题）：
 * 【根因】isEncrypt 被硬编码为 true，但项目 .env 中 VITE_APP_ENCRYPT=N，后端解密失败导致请求体为空，
 * ValidatorUtils.validate() 触发 "用户名不能为空，用户密码不能为空"。
 * 【修复】isEncrypt 改为读取环境变量 import.meta.env.VITE_APP_ENCRYPT === 'Y'。
 */
export function fetchRegister(data: Api.Auth.RegisterForm) {
  return request<Api.Auth.LoginToken>({
    url: '/auth/register',
    method: 'post',
    headers: {
      isToken: false,
      isEncrypt: import.meta.env.VITE_APP_ENCRYPT === 'Y',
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
  fetch(`${getServiceBaseURL(import.meta.env).baseURL}/auth/refresh/establish`, {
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
