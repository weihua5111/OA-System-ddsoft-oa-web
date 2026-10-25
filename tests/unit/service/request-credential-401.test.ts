/**
 * 回归测试：凭据接口（/auth/refresh）自身的 401 不得再进入「换发 → 重试」
 *
 * 20261025-chenweihua
 *
 * 【实测症状】浏览器控制台反复出现
 *   POST http://localhost:9527/dev-api/auth/refresh 401 (Unauthorized)
 * 同时整站卡在「正在加载应用」的加载动画上，连登录页都出不来；每刷新一次多一条 401。
 *
 * 【死锁链路】
 *   R1 = POST /auth/refresh（冷启动探测），后端判凭据失效 → 401
 *   P1 = tokenStore.redeem() 在等 R1 的响应
 *   R1 的响应拦截器 → onError → handleUnauthorized → handleExpiredRequest
 *     → refreshSessionToken() → redeemOnce() → 「已有换发在飞」→ 交回 P1
 *   ⇒ P1 等 R1，R1 等 P1，互等，Promise 永远不 settle。
 *
 * 后果：redeem() 不返回 ⇒ ensureSessionToken() 永远 pending ⇒ 路由守卫卡在
 *   `await ensureSessionToken()` 上、永远不调 next() ⇒ 整站停在加载动画；
 *   同时 redeemOnce 的 .then 不执行 ⇒ 登录标记不被清除 ⇒ 每刷新一次多打一条 401。
 *
 * 【修法】凭据接口的 401 不进「换发 + 重试」（与 onRequest 侧 CREDENTIAL_URLS 同一原则）：
 *   /auth/refresh 的 401 本身就是「换发失败」的结论，直接落到「会话确实失效 → 清会话」。
 *
 * 本组用例锁四件事：
 *   ① 换发接口（/auth/refresh）401 时换发必须**自行收敛**（旧代码永远不返回 ⇒ 死锁）；
 *   ② 判定凭据失效后要清掉登录标记 ⇒ 下次冷启动彻底静默，不再白吃一条 401；
 *   ③ 普通业务请求 401 仍然走「换发 → 重发原请求」（修死锁不能把正常续期一起修没）；
 *   ④ /auth/connection-ticket 的 401 **也**要照常换发重试 —— 它是长连接票据，
 *      不是换发本身；把它一并排除会让「令牌刚过期」变成「直接清登录态」。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

// 请求层在 401 时会按需 import 用户 store（清会话）；这里替身即可，
// 避免把整站依赖图（路由表 / IM WebSocket）拖进单测。
const resetStore = vi.fn();
vi.mock('@/store/modules/auth', () => ({
  useAuthStore: () => ({ resetStore })
}));

// ==================== 登录标记 cookie 测试辅助 ====================
// key 与生产代码 tokenStore 的 SESSION_MARKER_KEY 一致，改动需两处同步。

const MARKER_KEY = 'oa_session_marker';

/** 写入标记（模拟「曾登录过、但 refresh cookie 已失效」的浏览器） */
function seedMarker(): void {
  document.cookie = `${MARKER_KEY}=1; path=/`;
}

/** 清除标记。用 expires=epoch 而非 max-age=0：假时钟冻结 Date.now 时后者过期判定不确定 */
function wipeMarker(): void {
  document.cookie = `${MARKER_KEY}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

/** 标记当前是否存在（判据与生产代码 hasSessionMarker 一致） */
function hasMarker(): boolean {
  return document.cookie.split('; ').includes(`${MARKER_KEY}=1`);
}

// ==================== axios adapter 替身 ====================

type AdapterConfig = { url?: string; headers?: unknown };

/** 造一个「后端说凭据失效」的 401（与 AuthController#refresh 实际返回一致） */
function unauthorized(axiosMod: typeof import('axios'), config: AdapterConfig) {
  const response = {
    data: { code: 401, msg: '认证失败，无法访问系统资源', data: null },
    status: 401,
    statusText: 'Unauthorized',
    headers: {},
    // request 必须存在：请求层的 transform 会读 response.request.responseType
    request: { responseType: 'json' },
    config
  };
  return new axiosMod.AxiosError(
    'Request failed with status code 401',
    axiosMod.AxiosError.ERR_BAD_REQUEST,
    config,
    {},
    response
  );
}

/** 造一个「换发成功」的响应 */
function refreshed(config: AdapterConfig) {
  return {
    data: { code: 200, msg: 'ok', data: { access_token: 'tok-new' } },
    status: 200,
    statusText: 'OK',
    headers: {},
    request: { responseType: 'json' },
    config
  };
}

/**
 * 载入真实的应用请求层 + 真实 tokenStore，并把 axios 的 adapter 换成测试替身。
 *
 * 关键：adapter 必须在 `@/service/request` 被 import **之前**写进 axios.defaults ——
 * axios.create() 在创建实例时拷贝 defaults，晚一步就换不掉（实例已经建好了）。
 */
async function loadApp(adapter: (axiosMod: typeof import('axios'), config: AdapterConfig) => unknown) {
  vi.resetModules();
  const axiosMod = await import('axios');
  // 约定：helper 返回 Error 实例 ⇒ 以 reject 交付（模拟 HTTP 4xx/5xx 的 reject 语义）；
  // 返回普通对象 ⇒ 以 resolve 交付（模拟 2xx）。
  axiosMod.default.defaults.adapter = (config: AdapterConfig) => {
    const result = adapter(axiosMod, config);
    return (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)) as never;
  };

  const requestMod = await import('@/service/request');
  const tokenStore = await import('@/utils/auth/tokenStore');

  return { request: requestMod.request, tokenStore, axiosMod };
}

/** 给可能永不 settle 的 Promise 加一道超时闸（死锁时用它把「永不返回」变成「测试失败」） */
function withTimeout<T>(promise: Promise<T>, ms = 2000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(`等待 ${ms}ms 仍未 settle —— 死锁未解除`)), ms);
    })
  ]);
}

describe('请求层：换发接口 401 的处理', () => {
  beforeEach(() => {
    resetStore.mockClear();
    wipeMarker();
  });

  it('换发接口 401：换发必须自行收敛，不得自等待死锁', async () => {
    const calls: string[] = [];
    const { tokenStore } = await loadApp((axiosMod, config) => {
      calls.push(String(config.url));
      return unauthorized(axiosMod, config);
    });
    seedMarker();

    // 旧实现在这里永远不返回（整站卡在「正在加载应用」），用例会以超时失败
    const ok = await withTimeout(tokenStore.ensureSessionToken());
    expect(ok).toBe(false);

    // 且只该打一次后端：401 的响应侧不能再发一次换发
    expect(calls.filter(url => url.includes('/auth/refresh'))).toHaveLength(1);
  });

  it('换发接口 401：会话被判定失效后清掉登录标记，下次冷启动彻底静默（不再白吃 401）', async () => {
    const { tokenStore } = await loadApp((axiosMod, config) => unauthorized(axiosMod, config));
    seedMarker();

    await withTimeout(tokenStore.ensureSessionToken());

    expect(hasMarker()).toBe(false);
    expect(resetStore).toHaveBeenCalled();
  });

  it('普通业务请求 401：仍然走「换发 → 重发原请求」，不能被这次修复一起修没', async () => {
    const businessCalls: number[] = [];
    const { request, tokenStore } = await loadApp((axiosMod, config) => {
      const url = String(config.url);
      if (url.includes('/auth/refresh')) {
        return refreshed(config);
      }
      businessCalls.push(1);
      // 第一次业务请求用陈旧令牌 → 401；换发成功后重发 → 200
      if (businessCalls.length === 1) {
        return unauthorized(axiosMod, config);
      }
      return {
        data: { code: 200, msg: 'ok', data: { value: 'ok' } },
        status: 200,
        statusText: 'OK',
        headers: {},
        request: { responseType: 'json' },
        config
      };
    });

    // 内存里放一个「已存在但后端不认」的令牌：onRequest 会短路，业务请求直接裸发 → 401
    tokenStore.setSessionToken('stale-token');

    const res = await withTimeout(request({ url: '/some/api', method: 'get' }));

    expect(res.error).toBeNull();
    expect(businessCalls).toHaveLength(2); // 401 一次 + 换发后重发一次
    // 换发确实换到了新令牌（而不是沿用那个被后端拒绝的旧令牌）
    expect(tokenStore.getSessionToken()).toBe('tok-new');
  });

  it('长连接票据 401：仍要换发后重试（它是票据接口，不是换发本身）', async () => {
    const ticketCalls: number[] = [];
    const { request, tokenStore } = await loadApp((axiosMod, config) => {
      const url = String(config.url);
      if (url.includes('/auth/refresh')) {
        return refreshed(config);
      }
      ticketCalls.push(1);
      if (ticketCalls.length === 1) {
        return unauthorized(axiosMod, config);
      }
      return {
        data: { code: 200, msg: 'ok', data: { ticket: 'tk-1' } },
        status: 200,
        statusText: 'OK',
        headers: {},
        request: { responseType: 'json' },
        config
      };
    });

    tokenStore.setSessionToken('stale-token');

    const res = await withTimeout(request({ url: '/auth/connection-ticket', method: 'post' }));

    expect(res.error).toBeNull();
    expect(ticketCalls).toHaveLength(2); // 401 一次 + 换发后重发一次
    expect(tokenStore.getSessionToken()).toBe('tok-new');
  });
});
