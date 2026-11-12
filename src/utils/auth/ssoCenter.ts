/**
 * 依赖：utils/auth/tokenStore（内存令牌）
 * 被依赖：hooks/common/router.ts redirectFromLogin（登录成功统一出口）
 * 约束：center 模式与客户端模式互斥——本部署带 ?redirect=&appId= 访问登录页时充当
 *       统一登录中心；redirect 目标必须过来源白名单（防开放重定向）。
 *
 * 20261113-chenweihua（oa-web 安全审计 M1/A 收尾）：SSO center 票据化。
 * 原 9000 center 登录成功后把 ?token= 直接拼进回跳 URL（令牌进网关日志/浏览历史，
 * 登录 CSRF/会话固定面）。现改为：center 登录成功 → 调本后端 /sso/createTicket
 * 签一次性票（绑定 clientId）→ 回跳只带 ?ticket=&state=，客户端调 /sso/exchangeTicket
 * 原子消费换令牌。9000 center 源码不在本仓——把本构建部署到 center 地址即完成切换
 * （center 部署须 VITE_SSO_AUTO_REDIRECT=N，避免自跳循环）。
 */

import { getSessionToken } from '@/utils/auth/tokenStore';

/** center 模式上下文：请求方回跳地址 + 客户端 state（原样回传供客户端校验） */
export interface CenterContext {
  redirect: string;
  state: string;
  clientId: string;
}

/**
 * 判定当前登录页是否处于 center 模式。
 * 判据：?redirect= 为绝对 http(s) URL 且带 ?appId=（内部路由跳转的 redirect 是路径，不会命中）。
 */
export function readCenterContext(): CenterContext | null {
  const url = new URL(window.location.href);
  const redirect = url.searchParams.get('redirect') || '';
  const appId = url.searchParams.get('appId') || '';
  if (!redirect || !appId) return null;
  try {
    const target = new URL(redirect);
    if (target.protocol !== 'http:' && target.protocol !== 'https:') return null;
    return {
      redirect,
      state: url.searchParams.get('state') || '',
      clientId: url.searchParams.get('clientId') || ''
    };
  } catch {
    return null;
  }
}

/**
 * redirect 来源白名单：默认仅同源；跨源兄弟应用须显式配置
 * VITE_SSO_ALLOWED_REDIRECT_ORIGINS（空格分隔的 origin 列表）。
 * 票据虽一次性，但回跳 URL 带票，开放重定向会把票送给攻击者域。
 */
export function isAllowedCenterRedirect(redirect: string): boolean {
  try {
    const target = new URL(redirect);
    if (target.origin === window.location.origin) return true;
    const extra = String(import.meta.env.VITE_SSO_ALLOWED_REDIRECT_ORIGINS || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return extra.includes(target.origin);
  } catch {
    return false;
  }
}

/**
 * 登录成功后尝试以 center 身份完成票据回跳。
 * 返回 true 表示已发起回跳（调用方不再做内部导航）；false 表示非 center 模式或未完成，
 * 调用方继续正常登录导航。
 */
export async function tryCompleteCenterLogin(): Promise<boolean> {
  const center = readCenterContext();
  if (!center) return false;

  const token = getSessionToken();
  if (!token) return false;

  if (!isAllowedCenterRedirect(center.redirect)) {
    console.warn('[SSO Center] redirect 来源不在白名单，已拒绝回跳:', center.redirect);
    return false;
  }

  try {
    // createTicket 响应是 AjaxJson {success,msg,body}（非 R 包装），用裸 fetch 自行解析；
    // 走本部署的 API 前缀（/dev-api）到达本后端，不走 VITE_SSO_URL 代理
    const apiBase = import.meta.env.VITE_APP_BASE_API || '';
    const params = new URLSearchParams();
    if (center.clientId) params.set('clientId', center.clientId);
    const resp = await fetch(`${apiBase}/sso/createTicket?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include'
    });
    const json = (await resp.json()) as { success?: boolean; body?: { ticket?: string } };
    const ticket = json?.body?.ticket;
    if (!json?.success || !ticket) {
      console.warn('[SSO Center] createTicket 失败，回退普通导航');
      return false;
    }
    const target = new URL(center.redirect);
    target.searchParams.set('ticket', ticket);
    // state 原样回传：客户端 verifySsoState 校验一致性（防登录 CSRF）
    if (center.state) target.searchParams.set('state', center.state);
    window.location.replace(target.toString());
    return true;
  } catch (e) {
    console.warn('[SSO Center] 票据回跳异常，回退普通导航:', e instanceof Error ? e.message : e);
    return false;
  }
}
