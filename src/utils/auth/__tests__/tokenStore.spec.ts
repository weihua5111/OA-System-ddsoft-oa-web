/**
 * tokenStore 换发合并 + 失败冷却（C）+ 登录标记门控 单测
 *
 * 20261013-chenweihua：`redeemOnce()` 的并发合并只对**在飞**的请求有效。
 * 后端判定 refresh 无效只要 0–1ms ⇒ 请求立刻返回、`bootstrapping` 马上被清空
 * ⇒ 自动保存每 1.5 秒排期一轮，每轮 401 都触发一次「全新」换发，合并层一次都没生效。
 *
 * 实测：一次「保存点不动」的时间窗内 `/auth/refresh` 被调 61 次（每次 0–1ms 业务失败），
 * 同期 `/studio/page` 401 共 24 次、成功 0 次。
 *
 * 本组用例锁定「失败后冷却、串行重试不再打后端」这条语义。
 *
 * 20261018-chenweihua：新增「登录标记门控」—— 从未登录/已登出/凭据失效的浏览器
 * 冷启动**完全不打** POST /auth/refresh（根治登录页控制台仅剩的那条 401）。
 * 冷却组用例因此在 beforeEach 预置标记，模拟「曾登录过的浏览器」，
 * 让换发请求能穿过门控真正打到后端。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockFetchRefreshToken = vi.fn();

vi.mock('@/service/api/session', () => ({
  fetchRefreshToken: () => mockFetchRefreshToken()
}));

// ==================== 登录标记 cookie 测试辅助 ====================
// key 与生产代码 tokenStore 的 SESSION_MARKER_KEY 一致，改动需两处同步。

const MARKER_KEY = 'oa_session_marker';

/** 写入标记（模拟曾登录过的浏览器；不带 max-age 的会话 cookie 在 jsdom 里即时可读） */
function seedMarker(): void {
  document.cookie = `${MARKER_KEY}=1; path=/`;
}

/** 清除标记。用 expires=epoch 而非 max-age=0：假时钟冻结 Date.now 时后者过期判定不确定 */
function wipeMarker(): void {
  document.cookie = `${MARKER_KEY}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

/** 标记当前是否存在（判据与生产代码 hasSessionMarker 一致：精确匹配值 '1'，空值残留视为无标记） */
function hasMarker(): boolean {
  return document.cookie.split('; ').includes(`${MARKER_KEY}=1`);
}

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

/**
 * 构造「后端明确说凭据无效」的连续拒绝。
 *
 * 后端实际 0–1ms 返回：Promise 立刻 resolve 再抛错，模拟真实时序 ——
 * 刻意不用手动排期，让「串行多次调用」自然发生，才能暴露冷却门是否生效。
 */
function mockBackendRejects(): void {
  mockFetchRefreshToken.mockImplementation(async () => {
    throw credentialInvalidError();
  });
}

describe('tokenStore 换发失败冷却', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockFetchRefreshToken.mockReset();
    // 预置登录标记：本组验证的是「冷却/并发」语义，需要换发请求能穿过
    // 20261018 新增的门控、真正打到后端（模拟曾登录过的浏览器）。
    seedMarker();
  });

  afterEach(() => {
    vi.useRealTimers();
    // jsdom 的 cookie 罐在同一测试文件内共享，逐个用例清干净防串扰
    wipeMarker();
  });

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
    // 20261018：改用「网络错误」而非「后端拒绝」来验证冷却释放 ——
    // 后端拒绝（unauthorized）会被门控逻辑顺手清除登录标记（自愈设计），
    // 第二次调用就不再打后端，测不到「冷却窗口打开后恢复探测」这条语义。
    // 网络错误（unavailable）**不清**标记，探测资格保留，窗口过后自然重新发起。
    mockFetchRefreshToken.mockImplementation(async () => {
      throw new Error('Network Error');
    });
    const { refreshSessionToken } = await freshTokenStore();

    expect(await refreshSessionToken()).toBe('unavailable');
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

/**
 * 20261018-chenweihua：登录标记门控。
 *
 * 根治「登录页冷启动必打一次 POST /auth/refresh → 控制台 401」：
 * 从未登录 / 已登出 / 凭据已失效的浏览器，内存无令牌且无登录标记时，
 * 所有换发入口（守卫 / 拦截器 / 菜单短路 / 票据 / 定时器）在 redeemOnce
 * 最前端被统一拦下，零网络直接判定 unauthorized。
 */
describe('tokenStore 登录标记门控', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockFetchRefreshToken.mockReset();
    // 默认模拟「从未在这台浏览器登录过」的干净环境
    wipeMarker();
  });

  afterEach(() => {
    vi.useRealTimers();
    wipeMarker();
  });

  it('无标记且无令牌：零网络判失效，上层短路语义保持', async () => {
    const { refreshSessionToken, ensureSessionToken, isSessionCredentialInvalid } = await freshTokenStore();

    expect(await ensureSessionToken()).toBe(false);
    expect(await refreshSessionToken()).toBe('unauthorized');
    // 核心断言：全程一个请求都没打 —— 登录页控制台那条 401 就死在这一步
    expect(mockFetchRefreshToken).not.toHaveBeenCalled();
    // 门控刻意同时置 lastRedeemResult：menu-admin 短路等判据语义与真实探测被拒不变
    expect(isSessionCredentialInvalid()).toBe(true);
  });

  it('setSessionToken 写标记 / clearSessionToken 与置空同步清标记', async () => {
    const { setSessionToken, clearSessionToken } = await freshTokenStore();

    setSessionToken('tok-1');
    expect(hasMarker()).toBe(true);

    clearSessionToken();
    expect(hasMarker()).toBe(false);

    setSessionToken('tok-2');
    expect(hasMarker()).toBe(true);

    // setSessionToken(null) 与 clearSessionToken 同义：显式置空也清标记
    setSessionToken(null);
    expect(hasMarker()).toBe(false);
  });

  it('后端明确拒绝后标记被清除，此后门控接管、永不再探测（自愈）', async () => {
    mockBackendRejects();
    seedMarker(); // 曾登录过、但 HttpOnly refresh cookie 实际已失效的浏览器
    const { refreshSessionToken } = await freshTokenStore();

    expect(await refreshSessionToken()).toBe('unauthorized');
    expect(mockFetchRefreshToken).toHaveBeenCalledTimes(1); // 首次探测确实打了后端
    expect(hasMarker()).toBe(false); // 被拒 ⇒ 顺手清标记

    // 推进过冷却窗口：此后静默的职责移交给门控（而非冷却），依旧零请求
    vi.advanceTimersByTime(6000);
    expect(await refreshSessionToken()).toBe('unauthorized');
    expect(mockFetchRefreshToken).toHaveBeenCalledTimes(1);
  });

  it('网络不可达不清标记（保留自愈探测）；换发成功标记延续', async () => {
    seedMarker();
    mockFetchRefreshToken.mockImplementation(async () => {
      throw new Error('Network Error');
    });
    const store = await freshTokenStore();

    expect(await store.refreshSessionToken()).toBe('unavailable');
    // 关键：unavailable 绝不能清标记 —— 后端抖动/重启时会话可能仍然有效，
    // 标记是「继续探测的资格」而不是结论
    expect(hasMarker()).toBe(true);

    // 后端恢复：窗口过后重新探测成功，标记经 setSessionToken 延续存在
    mockFetchRefreshToken.mockResolvedValue({ error: null, data: { access_token: 'tok-9' } });
    vi.advanceTimersByTime(6000);
    expect(await store.refreshSessionToken()).toBe('ok');
    expect(mockFetchRefreshToken).toHaveBeenCalledTimes(2);
    expect(hasMarker()).toBe(true);
  });
});
