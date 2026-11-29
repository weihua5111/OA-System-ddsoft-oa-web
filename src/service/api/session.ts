/**
 * 会话管理 API
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 登录会话信息 */
export interface LoginSession {
  userId?: number;
  userName?: string;
  nickName?: string;
  deptId?: number;
  deptName?: string;
  avatar?: string;
  email?: string;
  phonenumber?: string;
  sex?: string;
  roles?: Array<{ roleId: number; roleName: string }>;
  permissions?: string[];
  expireTime?: string;
  loginTime?: string;
}

/** 登录参数 */
export interface LoginParams {
  username: string;
  password: string;
  code?: string;
  uuid?: string;
}

/** 退出参数 */
export interface LogoutParams {
  token?: string;
}

/** 验证码信息 */
export interface CaptchaInfo {
  uuid?: string;
  img?: string;
}

/** 用户信息 */
export interface UserInfo {
  userId?: number;
  userName?: string;
  nickName?: string;
  email?: string;
  phonenumber?: string;
  sex?: string;
  avatar?: string;
  deptId?: number;
  deptName?: string;
  roles?: Array<{ roleId: number; roleName: string; roleKey?: string }>;
  permissions?: string[];
}

/** 登录结果 */
export interface LoginResult {
  code?: number;
  msg?: string;
  token?: string;
  refreshToken?: string;
  expireTime?: number;
}

/** 用户路由 */
export interface RouteItem {
  path?: string;
  component?: string;
  redirect?: string;
  name?: string;
  meta?: {
    title?: string;
    icon?: string;
    isHide?: boolean;
    isKeepAlive?: boolean;
    isAffix?: boolean;
    isIframe?: boolean;
    roles?: string[];
    auths?: string[];
    keepAliveExclude?: string[];
  };
  children?: RouteItem[];
}

/** 会话信息 */
export interface Session {
  sessionId: string;
  deviceType: 'pc' | 'mobile' | 'tablet' | string;
  deviceName?: string;
  browser?: string;
  os?: string;
  loginLocation?: string;
  ipaddr?: string;
  loginTime?: string;
  lastAccessTime?: string;
  isCurrent?: boolean;
}

/**
 * 获取验证码
 */
export function fetchCaptcha() {
  return request<CaptchaInfo>({
    url: '/captchaImage',
    method: 'get'
  });
}

/**
 * 用户登录 (会话方式)
 */
export function fetchSessionLogin(params: LoginParams) {
  return request<LoginResult>({
    url: '/login',
    method: 'post',
    data: params
  });
}

/**
 * 退出登录（会话层接口，调用 /logout）
 * 20261008-chenweihua：为避免与 auth.ts 的 fetchLogout 命名冲突，
 * 聚合到 @/service/api/index.ts 时统一用 auth.ts 的 fetchLogout。
 * 若需独立使用本接口，请直接从 session.ts 导入 fetchSessionLogout。
 */
export function fetchSessionLogout(params?: LogoutParams) {
  return request<void>({
    url: '/logout',
    method: 'post',
    data: params
  });
}

/**
 * 获取当前用户信息
 */
export function fetchUserInfo() {
  return request<UserInfo>({
    url: '/getInfo',
    method: 'get'
  });
}

/**
 * 获取用户路由
 */
export function fetchUserRoutes() {
  return request<RouteItem[]>({
    url: '/getRouters',
    method: 'get'
  });
}

/**
 * 获取登录会话信息
 */
export function fetchLoginSession() {
  return request<LoginSession>({
    url: '/session/info',
    method: 'get'
  });
}

/**
 * 刷新令牌
 *
 * 不接收也不回传 refresh_token 参数：续期凭据只存在于 HttpOnly cookie，
 * 由浏览器自动携带，前端读不到它，也就不会被脚本窃走。
 *
 * 20261114（审计 M8）：cookie 型换发天然带 CSRF 面。加自定义头后，跨站表单 /
 * 跨源 fetch 必须先过 CORS 预检，无法静默携带 cookie 触发换发。
 * 这是前端侧的纵深防御；后端仍须保证 cookie 为 SameSite=Lax/Strict; Secure
 * 并校验 Origin/该头，否则单靠前端头不构成完整防护。
 */
export function fetchRefreshToken() {
  return request<Api.Auth.LoginToken>({
    url: '/auth/refresh',
    method: 'post',
    withCredentials: true,
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      'X-CSRF-Protection': '1'
    }
  });
}

/** 长连接票据：WebSocket / SSE 握手时放在 URL 上的短时效凭据 */
export interface ConnectionTicket {
  ticket: string;
  expiresIn: number;
}

/**
 * 换取长连接票据
 *
 * 令牌走 Authorization 头，票据走响应体：握手请求发不出自定义请求头，
 * 只能把凭据拼在 URL 上，所以用一个 60 秒失效、随时可作废的替身顶替长期令牌。
 *
 * 20261113-chenweihua（审计 C）：scope 标识票据用途（im/sse/websocket/redis/studio），
 * 后端按用途签发、握手侧验用途，防一票跨用途复用。
 */
export function fetchConnectionTicket(scope: string) {
  return request<ConnectionTicket>({
    url: '/auth/connection-ticket',
    method: 'post',
    // 20261128-chenweihua：票据换取是 IM/SSE 重连风暴的高频打点（sys_slow_log 里
    // 2164 条 CLIENT_TIMEOUT，avg 33s），失败由 tokenStore.issueConnectionTicketInfo
    // catch 后返回 null、上层走重连降级链路，不该弹全局「10s 未返回」红 toast。
    // 保持默认 10s 超时即可：票据是短时效凭证，取不到就重试，等更久没有意义。
    skipGlobalError: true,
    params: { scope }
  });
}

/**
 * 修改密码
 */
export function fetchUpdatePassword(data: { oldPassword: string; newPassword: string }) {
  return request<void>({
    url: '/user/updatePassword',
    method: 'put',
    data
  });
}

/**
 * 修改用户信息
 */
export function fetchUpdateUserInfo(data: {
  nickName?: string;
  email?: string;
  phonenumber?: string;
  sex?: string;
  avatar?: string;
}) {
  return request<void>({
    url: '/user/updateInfo',
    method: 'put',
    data
  });
}

/**
 * 获取第三方登录配置
 */
export function fetchSocialLoginConfig() {
  return request<{
    enabled: boolean;
    providers: Array<{
      provider: string;
      name: string;
      icon: string;
      enabled: boolean;
    }>;
  }>({
    url: '/social/config',
    method: 'get'
  });
}

/**
 * 获取第三方登录授权URL
 */
export function fetchSocialLoginUrl(provider: string) {
  return request<string>({
    url: '/social/loginUrl',
    method: 'get',
    params: { provider }
  });
}

/**
 * 绑定第三方账号
 */
export function fetchBindSocialAccount(data: { provider: string; code: string; state: string }) {
  return request<void>({
    url: '/social/bind',
    method: 'post',
    data
  });
}

/**
 * 解除第三方账号绑定
 */
export function fetchUnbindSocialAccount(provider: string) {
  return request<void>({
    url: '/social/unbind',
    method: 'delete',
    params: { provider }
  });
}

/**
 * 获取会话列表
 */
export function fetchSessionList() {
  return request<{ list: Session[] }>({
    url: '/session/list',
    method: 'get'
  });
}

/**
 * 强制下线指定会话
 */
export function fetchKickoutSession(sessionId: string) {
  return request<void>({
    url: `/session/kickout/${sessionId}`,
    method: 'delete'
  });
}
