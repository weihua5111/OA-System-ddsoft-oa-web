/**
 * 第三方登录回调（social-callback）的 state 解析与跨域名回跳守卫。
 *
 * 背景（20261113 开源前独立安全审计 B4 / L1）：
 * 旧实现直接 `JSON.parse(atob(state))`，并把解析出的 `domain` 拿去改写
 * `window.location.host`。state 是无签名、无白名单的客户端输入，攻击者构造
 * `?state=base64({"domain":"evil.example"})&code=<授权码>` 即可把保留了
 * code 的完整 URL 重定向到自己的域名，造成 OAuth 授权码外带。
 *
 * 修复策略：
 * 1. state 解析全程 try-catch + 长度上限 + 类型校验，畸形输入返回 null（不再白屏）；
 * 2. `domain` 不再被直接信任——只有命中部署方**显式配置**的
 *    `VITE_SSO_ALLOWED_REDIRECT_ORIGINS` 白名单才允许跨 host 回跳；
 *    未配置白名单（默认）时一律不跨域；
 * 3. host 先过严格格式校验（拒绝 userinfo / 路径 / 协议 / 端口注入）；
 * 4. tenantId 同样来自 state，做字符集与长度收敛，避免把任意字符串透传给后端。
 */

/** 允许的 state 最大长度，防超长 base64 造成解析开销 */
const MAX_STATE_LENGTH = 4096;
const DEFAULT_TENANT_ID = '000000';
/** tenantId 只允许字母数字与 _ -，最长 64 */
const TENANT_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
/** 合法 host：域名或 IP + 可选端口，不含协议、userinfo(@)、路径、query */
const HOST_RE = /^[A-Za-z0-9.-]{1,253}(?::\d{1,5})?$/;

export interface SocialCallbackState {
  tenantId: string;
  /** state 中请求的跨域名 host；空串表示没有跨域诉求 */
  requestedHost: string;
}

/**
 * 解析并校验第三方登录回调的 state。
 *
 * @returns 解析成功返回归一化结果；未提供 state 时返回空结果（向后兼容）；
 *          state 存在但畸形/非法时返回 null，调用方应走登录失败分支。
 */
export function parseSocialCallbackState(raw: unknown): SocialCallbackState | null {
  const empty: SocialCallbackState = { tenantId: DEFAULT_TENANT_ID, requestedHost: '' };
  if (raw === undefined || raw === null || raw === '') return empty;
  if (typeof raw !== 'string' || raw.length > MAX_STATE_LENGTH) return null;

  let decoded: unknown;
  try {
    // 兼容 base64 与 base64url；atob 要求长度是 4 的倍数
    const normalized = raw.trim().replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    decoded = JSON.parse(atob(padded));
  } catch {
    return null;
  }

  if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) return null;
  const obj = decoded as Record<string, unknown>;

  const rawTenantId = typeof obj.tenantId === 'string' ? obj.tenantId.trim() : '';
  // 有值但格式非法 → 视为伪造 state，直接拒绝，而不是悄悄回落到默认租户
  if (rawTenantId && !TENANT_ID_RE.test(rawTenantId)) return null;

  const rawHost = typeof obj.domain === 'string' ? obj.domain.trim() : '';
  if (rawHost && !HOST_RE.test(rawHost)) return null;

  return {
    tenantId: rawTenantId || DEFAULT_TENANT_ID,
    requestedHost: rawHost
  };
}

/**
 * 判定跨域名回跳是否允许，并返回**来自白名单**的可信 host。
 *
 * @param rawHost   state 中请求的 host（未经验证）
 * @param currentHost 当前页面 host
 * @returns 允许跳转时返回可信 host；无需跳转或不在白名单时返回 null
 */
export function resolveSocialCallbackHost(rawHost: string, currentHost: string): string | null {
  if (!rawHost || rawHost.toLowerCase() === currentHost.toLowerCase()) return null;

  const allowed = String(import.meta.env.VITE_SSO_ALLOWED_REDIRECT_ORIGINS || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!allowed.length) return null;

  for (const origin of allowed) {
    try {
      const url = new URL(origin);
      const isHttp = url.protocol === 'http:' || url.protocol === 'https:';
      if (isHttp && url.host.toLowerCase() === rawHost.toLowerCase()) {
        // 返回白名单侧规范化后的 host，而不是攻击者提供的原始字符串
        return url.host;
      }
    } catch {
      // 白名单里的坏配置忽略
    }
  }
  return null;
}
