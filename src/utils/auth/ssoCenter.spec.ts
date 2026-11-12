import { afterEach, describe, expect, it } from 'vitest';
import { isAllowedCenterRedirect, readCenterContext } from '@/utils/auth/ssoCenter';

/**
 * 20261113-chenweihua（审计 A）：SSO center 模式判定与回跳白名单回归。
 * center 模式判据：?redirect= 为绝对 http(s) URL 且带 ?appId=；
 * 内部路由跳转的 redirect 是路径，不得误判为 center 模式。
 */
describe('ssoCenter center 模式判定', () => {
  const originalHref = window.location.href;

  afterEach(() => {
    window.history.replaceState({}, '', originalHref);
  });

  function setLoginUrl(query: string) {
    window.history.replaceState({}, '', `/login?${query}`);
  }

  it('绝对 URL + appId 命中 center 模式', () => {
    setLoginUrl('redirect=http%3A%2F%2Flocalhost%3A9527%2Flogin&appId=ddsoft-web&state=abc&clientId=cid');
    const ctx = readCenterContext();
    expect(ctx).not.toBeNull();
    expect(ctx!.redirect).toBe('http://localhost:9527/login');
    expect(ctx!.state).toBe('abc');
    expect(ctx!.clientId).toBe('cid');
  });

  it('内部路径 redirect 不命中（普通登录后导航）', () => {
    setLoginUrl('redirect=%2Fhome&appId=ddsoft-web');
    expect(readCenterContext()).toBeNull();
  });

  it('缺 appId 不命中', () => {
    setLoginUrl('redirect=http%3A%2F%2Flocalhost%3A9527%2Flogin');
    expect(readCenterContext()).toBeNull();
  });

  it('javascript: 协议不命中', () => {
    setLoginUrl('redirect=javascript%3Aalert(1)&appId=ddsoft-web');
    expect(readCenterContext()).toBeNull();
  });
});

describe('ssoCenter 回跳来源白名单', () => {
  it('同源放行', () => {
    expect(isAllowedCenterRedirect(`${window.location.origin}/login`)).toBe(true);
  });

  it('跨源默认拒绝（防开放重定向）', () => {
    expect(isAllowedCenterRedirect('https://evil.example.com/login')).toBe(false);
  });

  it('非法 URL 拒绝', () => {
    expect(isAllowedCenterRedirect('not a url')).toBe(false);
  });
});
