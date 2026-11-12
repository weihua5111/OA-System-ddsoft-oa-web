import { beforeEach, describe, expect, it } from 'vitest';
import { createSsoState, verifySsoState } from '@/utils/auth/ssoState';

describe('ssoState 登录 CSRF 防护', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('发起跳转后回调 state 一致才放行', () => {
    const state = createSsoState();
    expect(verifySsoState(state)).toBe(true);
  });

  it('state 不一致拒绝', () => {
    createSsoState();
    expect(verifySsoState('forged-state')).toBe(false);
  });

  it('state 一次性消费，重放拒绝', () => {
    const state = createSsoState();
    expect(verifySsoState(state)).toBe(true);
    expect(verifySsoState(state)).toBe(false);
  });

  it('未发起过跳转（旧式交接）放行，由后端鉴权兜底', () => {
    expect(verifySsoState(undefined)).toBe(true);
    expect(verifySsoState('anything')).toBe(true);
  });

  it('发起过跳转但回调缺失 state 拒绝', () => {
    createSsoState();
    expect(verifySsoState(undefined)).toBe(false);
    expect(verifySsoState('')).toBe(false);
  });
});
