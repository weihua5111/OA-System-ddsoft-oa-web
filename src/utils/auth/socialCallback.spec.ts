/**
 * 20261114（审计 B4 / L1）：第三方登录回调 state 解析与跨域名白名单回归测试。
 * 核心断言：state 里的 domain 不能把 code 带到未配置的域名。
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseSocialCallbackState, resolveSocialCallbackHost } from '@/utils/auth/socialCallback';

const ORIGINAL_ALLOWED = import.meta.env.VITE_SSO_ALLOWED_REDIRECT_ORIGINS;

function setAllowedOrigins(value?: string) {
  if (value === undefined) {
    delete (import.meta.env as Record<string, unknown>).VITE_SSO_ALLOWED_REDIRECT_ORIGINS;
  } else {
    (import.meta.env as Record<string, unknown>).VITE_SSO_ALLOWED_REDIRECT_ORIGINS = value;
  }
}

const b64 = (obj: unknown) => btoa(JSON.stringify(obj));

beforeEach(() => {
  setAllowedOrigins(undefined);
});

afterEach(() => {
  setAllowedOrigins(ORIGINAL_ALLOWED);
});

describe('parseSocialCallbackState', () => {
  it('未提供 state 时返回默认值且不跨域', () => {
    expect(parseSocialCallbackState(undefined)).toEqual({ tenantId: '000000', requestedHost: '' });
  });

  it('正常解析 tenantId 与 domain', () => {
    expect(parseSocialCallbackState(b64({ tenantId: 'tenant_a', domain: 'oa.example.com' }))).toEqual({
      tenantId: 'tenant_a',
      requestedHost: 'oa.example.com'
    });
  });

  it('畸形 base64 / 非对象 state 返回 null（不再抛异常白屏）', () => {
    expect(parseSocialCallbackState('!!!not-base64!!!')).toBeNull();
    expect(parseSocialCallbackState(b64([1, 2, 3]))).toBeNull();
    expect(parseSocialCallbackState(b64(null))).toBeNull();
  });

  it('非字符串与超长 state 返回 null', () => {
    expect(parseSocialCallbackState(['a', 'b'])).toBeNull();
    expect(parseSocialCallbackState('A'.repeat(5000))).toBeNull();
  });

  it('非法 tenantId 或含注入字符的 domain 直接拒绝', () => {
    expect(parseSocialCallbackState(b64({ tenantId: "000000' OR 1=1--" }))).toBeNull();
    expect(parseSocialCallbackState(b64({ domain: 'evil.example@attacker.com' }))).toBeNull();
    expect(parseSocialCallbackState(b64({ domain: 'https://evil.example.com/path' }))).toBeNull();
  });
});

describe('resolveSocialCallbackHost', () => {
  it('未配置白名单时一律不跨域（安全默认）', () => {
    expect(resolveSocialCallbackHost('evil.example.com', 'oa.example.com')).toBeNull();
  });

  it('仅放行白名单中的 host，且返回白名单侧规范化值', () => {
    setAllowedOrigins('https://sso.example.com https://oa2.example.com');
    expect(resolveSocialCallbackHost('evil.example.com', 'oa.example.com')).toBeNull();
    expect(resolveSocialCallbackHost('sso.example.com', 'oa.example.com')).toBe('sso.example.com');
    expect(resolveSocialCallbackHost('SSO.EXAMPLE.COM', 'oa.example.com')).toBe('sso.example.com');
  });

  it('与当前 host 相同视为无需跳转', () => {
    setAllowedOrigins('https://oa.example.com');
    expect(resolveSocialCallbackHost('oa.example.com', 'oa.example.com')).toBeNull();
  });

  it('忽略白名单中的非 http(s) 配置', () => {
    // 拼接构造，避免源码里出现可被 lint 判为 script-url 的字面量
    setAllowedOrigins(`${['javascript', ':alert(1)'].join('')} https://sso.example.com`);
    expect(resolveSocialCallbackHost('sso.example.com', 'oa.example.com')).toBe('sso.example.com');
  });
});
