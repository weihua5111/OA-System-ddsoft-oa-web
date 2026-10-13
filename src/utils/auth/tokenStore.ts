/**
 * 会话令牌的内存单一真源
 *
 * access token 不再写入 localStorage：模块级变量不挂在 window 上，注入的脚本拿不到它，
 * XSS 因此无法像读 localStorage 那样一次性窃走长期凭据。代价是刷新页面即丢失，
 * 靠 HttpOnly 的 refresh cookie 静默换发（见 ensureSessionToken）。
 *
 * ===================== 兄弟应用 / 跨应用接入须知 =====================
 *
 * 本应用已停止向 localStorage 写入 sso_token（SSO_KEYS.TOKEN）。如果你在别的前端里
 * 用 localStorage.getItem('sso_token') 取令牌，现在拿到的一定是 null —— 不是 bug，
 * 是刻意改的：令牌落盘等同于把长期凭据交给任何一个注入脚本。
 *
 * 仍会写入 localStorage 的只有非凭据信息，可以照旧读取：
 *   sso_user / sso_backend / login_type / login_app_id
 * 它们只用来判断"哪个用户在哪个后台登过"，不能当令牌用。
 *
 * 需要令牌的兄弟应用请按下面三种方式之一接入，按推荐顺序：
 *   1. 同源部署：直接调 POST /auth/refresh，浏览器会自动带上 HttpOnly 的
 *      refresh_token cookie，响应里就是新的 access token。前端拿不到 cookie 本身，
 *      也就偷不走长期凭据。
 *   2. 跨应用跳转：由 SSO Center 把令牌放在一次性的 ?token= 上跳过来，
 *      落地页的路由守卫读完立刻用 replaceState 抹掉地址栏（见 router/guard/route.ts
 *      的 restoreSSOLoginFromUrl / stripTokenFromUrl），全程不落盘。
 *   3. 过渡期：把环境变量 VITE_AUTH_LEGACY_SSO_TOKEN 设为 'Y'，本模块会退回旧行为
 *      继续写 sso_token。**这只是给未改造应用的缓冲，不是长期方案**，改造完请关掉。
 *
 * 另外：WebSocket / SSE 握手现在用 POST /auth/connection-ticket 换的短时效票据，
 * 不再把令牌拼在 URL 上，靠 URL 传令牌的旧写法同样拿不到值。
 */

/** access token 仅存活于内存 */
let accessToken = '';

/** 令牌交接开关：默认关闭，仅兼容未改造的兄弟应用时开启 */
const LEGACY_SSO_TOKEN = import.meta.env.VITE_AUTH_LEGACY_SSO_TOKEN === 'Y';

export function getSessionToken(): string {
  return accessToken;
}

export function setSessionToken(token: string | null | undefined): void {
  accessToken = token ? String(token) : '';
  if (LEGACY_SSO_TOKEN && accessToken) {
    window.localStorage.setItem('sso_token', accessToken);
  }
}

export function clearSessionToken(): void {
  accessToken = '';
  if (LEGACY_SSO_TOKEN) {
    window.localStorage.removeItem('sso_token');
  }
}

/**
 * refresh bootstrap 的并发合并：多个调用同时进来只发一次续期请求
 *
 * 20261009-chenweihua：原先只有 ensureSessionToken 走这层合并，refreshSessionToken 直接调
 * redeem()。而后端 refresh token 是「一次性消费并轮换」的（redeem 先删旧 Redis 记录、再写新
 * cookie），于是并发换发时后到的那次会查不到记录 → 走 clearCookie() →把先到那次
 * 刚写出的新 cookie 抹掉（Set-Cookie 按响应到达顺序应用）→ 前端换发失败 →判定会话失效
 * 并清登录态。表现就是「已经登录了却偶尔被弹回登录页，刷新一下又好了」。
 *
 * 现在两条入口共用这一个 in-flight Promise，任何路径的并发换发都合并成一次请求。
 */
/**
 * 换发结果
 *
 * 20261009-chenweihua：原先 redeem() 只返回 boolean，把「后端明确说这个 refresh 令牌无效」
 * 与「网络抖了/后端重启了/超时」一律吞成 false，上层据此直接 resetStore() 清登录态。
 * 这跟 20261009 那轮 getUserInfo 的毛病同源 —— 后端一次抖动就把已登录用户踢出登录。
 * 两者必须分开：只有前者才代表会话真的没了。
 */
export type RedeemResult =
  /** 换到新令牌 */
  | 'ok'
  /** 后端明确拒绝：这个 refresh 令牌已失效（过期/被吊销/已登出）—— 只有这里才该清登录态 */
  | 'unauthorized'
  /** 暂时拿不到：网络不可达、超时、后端重启、5xx —— 会话可能仍然有效，**绝不能**据此清登录态 */
  | 'unavailable';
let bootstrapping: Promise<RedeemResult> | null = null;

/**
 * 真正的续期动作
 * 动态 import 是有意为之：session api 依赖 request，request 又依赖本模块的取值函数，
 * 静态 import 会形成初始化环，模块求值顺序可能导致拿到未初始化的绑定。
 */
async function redeem(): Promise<RedeemResult> {
  try {
    const { fetchRefreshToken } = await import('@/service/api/session');
    const { error, data } = await fetchRefreshToken();
    if (data?.access_token) {
      setSessionToken(data.access_token);
      return 'ok';
    }
    if (!error) {
      // HTTP 200 且是统一 R 外壳，却没有 access_token —— 契约被改坏了，不是凭据问题，
      // 也不能当成「会话没了」：不清登录态，下个周期重试有机会自愈。
      console.error('[tokenStore] 换发响应缺少 access_token，判定为契约异常（保留登录态）');
      return 'unavailable';
    }
    return isAuthFailureResponse(error) ? 'unauthorized' : 'unavailable';
  } catch (e) {
    // 🔴 这里必须和上面走同一套分类，不能一律按 unavailable 处理。
    // 业务码非 0/200 时后端返回的是标准 R 外壳（如 {"code":500,"msg":"登录状态已失效..."}），
    // 但请求层 isBackendSuccess 判失败 → 抛 AxiosError(BACKEND_ERROR_CODE) →
    // `flatRequest` 对该 code **主动 re-throw**（packages/axios/src/index.ts 的 catch，
    // 20260729 为让调用方 .catch 能捕获业务错误而改）⇒ 这里是**唯一**能拿到它的地方。
    // 若在这里无差别 return 'unavailable'，「refresh cookie 真的没了」就会被当成网络抖动，
    // 留着一个已经死掉的登录态 —— 与后端语义相反，且永远不会自愈。
    return classifyRedeemFailure(e, '换发请求异常');
  }
}

/**
 * 对换发失败做二分类：凭据真的失效（unauthorized）vs 暂时拿不到（unavailable）。
 *
 * error 侧的判据见 {@link isAuthFailureResponse}；这里只是把两条入口（返回的 error 与
 * 抛出的异常）收敛到同一套判定，避免「同一个 500 在两条路径上被判成两种结果」。
 */
function classifyRedeemFailure(e: unknown, label: string): RedeemResult {
  if (isAuthFailureResponse(e)) {
    console.error(`[tokenStore] ${label}：凭据已失效（将清除登录态）:`, e);
    return 'unauthorized';
  }
  console.error(`[tokenStore] ${label}，按暂时不可用处理（保留登录态）:`, e);
  return 'unavailable';
}

/**
 * 后端在凭据失效时固定使用的文案（AuthController#refresh / #connectionTicket 均同源）。
 * 命中即代表 refresh cookie 已过期/被吊销/已登出 —— 会话确实没了。
 */
const CREDENTIAL_INVALID_MSG = /登录状态已失效|登录已过期|未登录|请重新登录|Token无效|令牌无效/;

/**
 * 判定换发失败是否源于「凭据无效」。
 *
 * 后端 refresh 失效时走两条路（见 AuthController#refresh）：
 *   · HTTP 200 + `R.fail("登录状态已失效，请重新登录")` —— **业务码是 500，不是 401**
 *   · HTTP 401/403 —— 鉴权层直接拒绝
 * 网络错误、5xx 状态码、超时都不算：那说明「不知道」，而不知道 ≠ 失效。
 *
 * 20261009-chenweihua：原先只认 401/403，被后端实际返回的 500 判成了 unavailable，
 * 于是「refresh cookie 真的没了」被当成「后端抖了一下」→ 保留了一个已经死掉的登录态，
 * 用户看到的是页面卡在登录态却什么都做不了。实测响应体：
 *   {"code":500,"data":null,"msg":"登录状态已失效，请重新登录"}
 *
 * 判据不能只看数字大小 —— 后端 R.fail 的默认码就是 500（R.FAIL = 500），
 * 与「HTTP 500 服务器内部错误」是两回事，必须靠 msg 文案区分：
 *   · msg 命中凭据失效语义 → unauthorized（该清登录态）
 *   · code 500 且 msg 是服务器故障语义 → unavailable（保留登录态）
 * 只有拿不到任何线索（无响应体）才一律按 unavailable 处理 —— 不知道 ≠ 失效。
 */
function isAuthFailureResponse(error: unknown): boolean {
  const resp = (error as { response?: { status?: number; data?: { code?: unknown; msg?: unknown } } } | null)?.response;
  if (!resp) {
    return false;
  }
  // HTTP 状态码：明确的鉴权拒绝
  if (resp.status === 401 || resp.status === 403) {
    return true;
  }
  const code = Number(resp.data?.code);
  if (code === 401 || code === 403) {
    return true;
  }
  // 业务码 500（R.fail 默认码）：只能靠 msg 文案判断是「凭据失效」还是「服务器故障」
  const msg = typeof resp.data?.msg === 'string' ? resp.data.msg : '';
  return CREDENTIAL_INVALID_MSG.test(msg);
}

/**
 * 换发的唯一并发入口：已有请求在飞就复用它的结果，不重复打后端。
 *
 * 20261009-chenweihua：这是修「偶发掉登录」的关键 —— 合并必须在最底层做，只在某一两个
 * 调用点加 Promise 缓存的话，其余路径仍会并发，彼此看不见。
 */
/**
 * 最近一次换发的结果，供请求层区分「会话真的没了」与「后端暂时不可达」。
 *
 * 20261009-chenweihua：handleExpiredRequest 的返回只有 boolean，调用方看到 false
 * 时无法分辨该清登录态还是该重试，于是「后端重启一次 = 全员掉登录」。
 * 这里留一份最近结果作为判据。
 */
let lastRedeemResult: RedeemResult | null = null;

/**
 * 换发失败后的冷却窗口（毫秒）。
 *
 * 20261013-chenweihua：实测后端日志里一次「保存点不动」的时间窗内，
 * `/auth/refresh` 被调了 **61 次**（08:26:03–08:26:26，每次 0–1ms 业务失败），
 * 同期 `/studio/page` 401 共 24 次。
 *
 * 根因：`redeemOnce()` 的合并只对**并发在飞**的调用有效，而后端判定 refresh
 * 无效只要 0–1ms —— 请求早返回、`bootstrapping` 立刻被 `.finally` 清空，
 * 于是自动保存每 1.5 秒排期一轮、每轮 401 都触发一次「全新」的换发：
 * 合并层一次都没生效，串行重试完全没被抑制。
 *
 * 冷却期内**不再打后端**，直接复用上一次结果。这既止住风暴，也避免
 * 「一次性消费的 refresh token」被这些注定失败的请求继续消耗。
 *
 * 只在失败后冷却：成功换到令牌说明凭据健康，必须立刻允许再次换发（正常续期）。
 */
const REDEEM_FAILURE_COOLDOWN_MS = 5000;

/** 上一次换发失败的时刻（0 = 从未失败过） */
let lastFailureAt = 0;

/** 冷却是否生效：距上次失败不足一个窗口 */
function inFailureCooldown(): boolean {
  return lastFailureAt > 0 && Date.now() - lastFailureAt < REDEEM_FAILURE_COOLDOWN_MS;
}

function redeemOnce(): Promise<RedeemResult> {
  // 冷却期内直接复用上次结论：一个注定失败的请求不该再消耗一次轮换机会。
  // 注意这里返回的是**已确定**的结果而非在飞 Promise，因此不会与 bootstrapping 竞争。
  if (inFailureCooldown() && lastRedeemResult !== 'ok') {
    return Promise.resolve(lastRedeemResult ?? 'unavailable');
  }
  if (!bootstrapping) {
    bootstrapping = redeem()
      .then(result => {
        lastRedeemResult = result;
        // 成功即解除冷却（正常续期必须能立刻再次换发）；失败则起算冷却窗口
        lastFailureAt = result === 'ok' ? 0 : Date.now();

        return result;
      })
      .finally(() => {
        bootstrapping = null;
      });
  }
  return bootstrapping;
}

/** 上一次换发是否因「后端暂时不可达」而失败（true 表示会话可能仍然有效，不该清登录态） */
export function wasLastRedeemUnavailable(): boolean {
  return lastRedeemResult === 'unavailable';
}

/**
 * 当前是否**确定**处于「登录态已失效」状态。
 *
 * 20261013-chenweihua：给调用方一个明确的判据，用来把「登录态断了」与
 * 「内容没存上」区分开。典型场景是 Studio 保存失败 —— 真实原因是令牌失效，
 * 但提示只说「当前页面未保存到服务器，请重试」，用户会反复点重试，
 * 而只要登录态没恢复，点多少次都不会成功（实测：保存 401 共 24 次、0 次成功）。
 *
 * 判据：内存里没有令牌，且最近一次换发后端**明确**答复凭据无效。
 * 只有 'unauthorized' 算数 —— 'unavailable'（网络抖/后端重启）不代表会话没了。
 */
export function isSessionCredentialInvalid(): boolean {
  return !accessToken && lastRedeemResult === 'unauthorized';
}

/** 冷启动：只在内存无令牌时换发一次（有令牌直接返回，不打后端） */
export async function ensureSessionToken(): Promise<boolean> {
  if (accessToken) return true;
  return (await redeemOnce()) === 'ok';
}

/**
 * 主动续期：供 axios 401 重试与 App.vue 定时器调用。
 *
 * 无条件换一张新令牌（即使内存里已有旧的），但仍参与并发合并。
 *
 * 20261009-chenweihua：返回细粒度结果而非 boolean，让调用方能区分
 * 「会话真的没了」（该清登录态）与「后端抖了一下」（必须保留登录态）。
 */
export async function refreshSessionToken(): Promise<RedeemResult> {
  return redeemOnce();
}

/**
 * 换一张长连接票据（WebSocket / SSE 握手用）
 *
 * 握手请求发不出自定义请求头，早前只能把 access token 拼在 URL 上；URL 会落到
 * 浏览历史、Referer 与网关日志里，等于公开长期凭据。改为先换一张短时效票据，
 * 服务端凭票换回真正的令牌，令牌本身不出现在 URL 上。
 *
 * @returns 票据明文；未登录或换票失败时返回 null
 */
export async function issueConnectionTicket(): Promise<string | null> {
  // 票据必须由已登录会话签发，先确保内存里有可用令牌
  if (!(await ensureSessionToken())) {
    return null;
  }
  try {
    const { fetchConnectionTicket } = await import('@/service/api/session');
    const { error, data } = await fetchConnectionTicket();
    if (error || !data?.ticket) {
      return null;
    }
    return data.ticket;
  } catch {
    return null;
  }
}
