/**
 * loginCompat - 登录状态兼容工具
 * 20260326-阙道友添加:在 App.vue 中引用 RuoYi/trunk 登录成功判定与降级兜底
 * 用于设计器模板与主应用的 SSO 登录状态统一处理
 */

import { localStg } from '@/utils/storage';

/** 从登录响应中提取用户信息 */
export function getDesignLoginUserPayload(response: any): any {
  // 支持多种响应格式：{ data: { user: {...} } } 或 { user: {...} }
  const data = response?.data ?? response;
  const user = data?.user ?? data;
  return user || null;
}

/** 判断是否为成功的登录 API 响应 */
export function isDesignLoginApiSuccess(response: any): boolean {
  if (!response) return false;
  const data = response?.data ?? response;
  // RuoYi 标准：code === 200 或 code === 0 表示成功
  return data?.code === 200 || data?.code === 0 || data?.success === true;
}

/** 获取 token（从 SSO 或本地存储） */
export function getDesignToken(): string | null {
  // 优先从SSO统一存储获取
  const ssoToken = window.localStorage.getItem('sso_token');
  if (ssoToken) return ssoToken;
  // 降级到本地存储
  return localStg.get('token');
}

/** 存储 token */
export function setDesignToken(token: string): void {
  localStg.set('token', token);
  window.localStorage.setItem('access_token', token);
  window.localStorage.setItem('sso_token', token);
}

/** 清除登录状态 */
export function clearDesignLogin(): void {
  localStg.remove('token');
  window.localStorage.removeItem('access_token');
  window.localStorage.removeItem('sso_token');
  window.localStorage.removeItem('sso_user');
}
