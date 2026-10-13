/**
 * tokenStore 换发合并 + 失败冷却（C）单测
 *
 * 20261013-chenweihua：`redeemOnce()` 的并发合并只对**在飞**的请求有效。
 * 后端判定 refresh 无效只要 0–1ms ⇒ 请求立刻返回、`bootstrapping` 马上被清空
 * ⇒ 自动保存每 1.5 秒排期一轮，每轮 401 都触发一次「全新」换发，合并层一次都没生效。
 *
 * 实测：一次「保存点不动」的时间窗内 `/auth/refresh` 被调 61 次（每次 0–1ms 业务失败），
 * 同期 `/studio/page` 401 共 24 次、成功 0 次。
 *
 * 本组用例锁定「失败后冷却、串行重试不再打后端」这条语义。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockFetchRefreshToken = vi.fn();

vi.mock('@/service/api/session', () => ({
  fetchRefreshToken: () => mockFetchRefreshToken()
}));

/** 每个用例都拿到全新的模块级状态（accessToken / bootstrapping / 冷却时间戳） */
async function freshTokenStore() {
  vi.resetModules();
  return import('../tokenStore');
}

/**
 * 构造一次「后端明确说凭据无效」的换发错误。
 *
 * 后端实际返回：HTTP 200 + `{"code":500,"msg":"登录状态已失效，请重新登录"}`
 * —— 业务码 500 是 R.fail 的默认值，与「HTTP 500 服务器故障」是两回事，
 * 只能靠 msg 区分（这条判据见 tokenStore 的 CREDENTIAL_INVALID_MSG）。
 */
function credentialInvalidError(): { response: { status: number; data: { code: number; msg: string } } } {
  return { response: { status: 200, data: { code: 500, msg: '登录状态已失效，请重新登录' } } };
}

describe('tokenStore 换发失败冷却', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockFetchRefreshToken.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /**
   * 后端连续拒绝（0–1ms 返回），模拟真实后端：Promise 立刻 resolve。
   * 这里刻意**不**用 flushPromises 之外的手动排期，让「串行多次调用」自然发生。
   */
  function mockBackendRejects(): void {
    mockFetchRefreshToken.mockImplementation(async () => {
      throw credentialInvalidError();
    });
  }

  it('后端连续拒绝时，串行多次换发只打后端一次（冷却生效）', async () => {
    mockBackendRejects();
    const { refreshSessionToken } = await freshTokenStore();

    const first = await refreshSessionToken();
    expect(first).toBe('unauthorized');

    // 模拟自动保存的连续重试：每次都发一次换发请求
    await refreshSessionToken();
    await refreshSessionToken();
    await refreshSessionToken();

    // 关键断言：4 次调用，冷却期内只应打到后端 1 次
    expect(mockFetchRefreshToken).toHaveBeenCalledTimes(1);
  });

  it('冷却窗口过后允许重新换发（否则会永久卡死在「不尝试」）', async () => {
    mockBackendRejects();
    const { refreshSessionToken } = await freshTokenStore();

    await refreshSessionToken();
    expect(mockFetchRefreshToken).toHaveBeenCalledTimes(1);

    // 推进超过冷却窗口（5s）
    vi.advanceTimersByTime(6000);

    await refreshSessionToken();
    expect(mockFetchRefreshToken).toHaveBeenCalledTimes(2);
  });

  it('冷却期内复用上一次结论，不重复消耗一次性 refresh token', async () => {
    mockBackendRejects();
    const { refreshSessionToken } = await freshTokenStore();

    const first = await refreshSessionToken();
    const second = await refreshSessionToken();

    // 结论一致，且期间零额外请求
    expect(second).toBe(first);
    expect(mockFetchRefreshToken).toHaveBeenCalledTimes(1);
  });

  it('换发成功后立即解除冷却（正常续期必须能连续进行）', async () => {
    mockFetchRefreshToken.mockResolvedValue({ error: null, data: { access_token: 'tok-1' } });
    const { refreshSessionToken } = await freshTokenStore();

    expect(await refreshSessionToken()).toBe('ok');
    // 成功后紧接着再换发：不应被冷却挡住
    expect(await refreshSessionToken()).toBe('ok');
    expect(mockFetchRefreshToken).toHaveBeenCalledTimes(2);
  });

  it('会话失效判据：内存无令牌且后端明确拒绝时才认定凭据失效', async () => {
    mockBackendRejects();
    const { refreshSessionToken, isSessionCredentialInvalid } = await freshTokenStore();

    expect(isSessionCredentialInvalid()).toBe(false);
    await refreshSessionToken();
    expect(isSessionCredentialInvalid()).toBe(true);
  });

  it('后端暂时不可达不算凭据失效（绝不能把网络抖动当掉登录）', async () => {
    // 网络层异常：无 response ⇒ classifyRedeemFailure 判为 unavailable
    mockFetchRefreshToken.mockImplementation(async () => {
      throw new Error('Network Error');
    });
    const { refreshSessionToken, isSessionCredentialInvalid, wasLastRedeemUnavailable } = await freshTokenStore();

    expect(await refreshSessionToken()).toBe('unavailable');
    expect(wasLastRedeemUnavailable()).toBe(true);
    expect(isSessionCredentialInvalid()).toBe(false);
  });

  it('已有令牌时 ensureSessionToken 直接短路，不打后端', async () => {
    mockFetchRefreshToken.mockResolvedValue({ error: null, data: { access_token: 'tok-1' } });
    const { ensureSessionToken, setSessionToken } = await freshTokenStore();

    setSessionToken('existing-token');
    expect(await ensureSessionToken()).toBe(true);
    expect(mockFetchRefreshToken).not.toHaveBeenCalled();
  });
});
