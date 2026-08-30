import { request } from '../request';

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
      url: '/resource/sse/close',
      method: 'get'
    });
  }
  return request({
    url: '/auth/logout',
    method: 'post'
  });
}
