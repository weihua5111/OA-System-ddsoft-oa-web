import type { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { BACKEND_ERROR_CODE, createAxiosConfig, createFlatRequest } from '@sa/axios';
// 20261006-chenweihua：这里刻意不静态 import 用户 store。
// 请求封装是全站所有请求的必经之路，一旦静态依赖它，用户 store 就会把整站 API、
// 路由表、IM WebSocket 一起拖进每个页面的依赖图——实测只读预览为此多加载
// 225 个模块 / 4.03MB（占 45%）。需要清会话时改为按路径动态引入（见下方三处），
// 那时应用早已加载完毕，模块已在内存，取用没有额外等待。
import { getToken } from '@/store/modules/auth/shared';
import { localStg, sessionStg } from '@/utils/storage';
import { getServiceBaseURL } from '@/utils/service';
import { getLoginUser } from '@/utils/sso';
import { ensureSessionToken, wasLastRedeemUnavailable } from '@/utils/auth/tokenStore';
// 20261014-chenweihua：登录落地页判据。本模块零依赖（只用 window.localStorage），
// 静态引入不会把 store / 路由表拖进依赖图 —— 与文件头的体积约束不冲突。
import { isLoginLandingPathname } from '@/utils/auth/customLoginEntryCore';
import { decryptBase64, decryptWithAes, encryptBase64, encryptWithAes, generateAesKey } from '@/utils/crypto';
import { decrypt, encrypt } from '@/utils/jsencrypt';
import { getAuthorization, handleExpiredRequest, showBackendUnreachableOnce, showErrorMsg } from './shared';
import type { RequestInstanceState } from './type';

const encryptHeader = import.meta.env.VITE_HEADER_FLAG || 'encrypt-key';
const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
const { baseURL } = getServiceBaseURL(import.meta.env, isHttpProxy);

/** HTTP 状态码 → 中文短语，让提示一眼能看懂是哪一类失败 */
const HTTP_STATUS_HINT: Record<number, string> = {
  400: '请求参数有误',
  403: '无权限访问，后端已拒绝',
  404: '接口不存在',
  405: '请求方法不被允许',
  406: '响应格式不被接受',
  408: '请求超时',
  412: '配置已被他人修改，请刷新后重试',
  415: '请求体格式不支持',
  429: '请求过于频繁',
  500: '后端服务异常',
  502: '网关不可用',
  503: '服务暂不可用',
  504: '网关超时'
};

/** HTTP 错误里只用得到这几个字段，单独声明避免依赖 axios 的具体类型 */
interface HttpErrorLike {
  config?: { method?: string; url?: string; timeout?: number };
  response?: { data?: unknown; status?: number; statusText?: string };
  /** axios 错误码：ECONNABORTED / ERR_CANCELED / ERR_NETWORK 等，无响应类失败靠它分类 */
  code?: string;
  message?: string;
}

/**
 * 请求拦截器主动拒绝时打在 Error 上的标记码（由 handleRepeatSubmit 抛出）。
 *
 * 20261029-chenweihua：这类错误「从未离开浏览器」——既没有 HTTP 状态码，也不是网络失败。
 * 不打标记的话 onError 会把它归进「一个响应都没拿到」那一支，由 describeTransportFailure
 * 用兜底值拼出 `[request] GET  -> no response ... 后端未返回任何响应`：
 * 裸 Error 没有 config，方法被兜底成 GET、url 是空串，白白把排障方向带去超时和断网。
 * 有了这个码就能在描述之前前置分流，输出真实方法、真实接口和真实原因。
 */
const REPEAT_SUBMIT_ERROR_CODE = 'ERR_REPEAT_SUBMIT';

/** 是否是需要改写提示的 HTTP 错误（业务码错误走 HTTP 200，不在此列） */
function isHttpErrorStatus(status: unknown): status is number {
  return typeof status === 'number' && status >= 400;
}

/**
 * 凭据接口白名单：这些请求本身就是在「拿/换令牌」，绝不能等令牌。
 *
 * 20261012-chenweihua：兜底白名单。`isToken: false` 只在 src/service/api/auth.ts
 * 显式标了登录相关接口，其余凭据接口（/auth/refresh、/auth/connection-ticket）
 * 走的是默认分支 —— 一旦在 onRequest 里加等待，它们会等自己把令牌换出来，
 * 形成自等待死锁。
 */
const CREDENTIAL_URLS = ['/auth/refresh', '/auth/connection-ticket', '/auth/login', '/auth/code'];

/**
 * 「换发接口」：自己就是那次「拿令牌」的请求（POST /auth/refresh）。
 *
 * 20261025-chenweihua：与 CREDENTIAL_URLS 分开，因为两边的语义不同：
 *   · CREDENTIAL_URLS（发出侧）：这类请求**不能等令牌**（否则等自己换出来的令牌）；
 *   · REDEEM_URLS（响应侧）：这类请求的 401 **不能再触发换发**（否则自等待死锁）。
 *
 * ⚠️ 不要把 /auth/connection-ticket 也算进来：它的 401 走「换发 → 重发」是**正确**的
 * —— 长连接票据失败时 access token 可能刚好过期，换一张新令牌再取票据完全合理，
 * 把它排除掉会让「令牌刚过期」变成「直接清登录态」。
 */
const REDEEM_URLS = ['/auth/refresh'];

/**
 * 判断某个请求是不是「凭据接口」（自己就是在拿/换令牌的那一类）。
 *
 * 20261025-chenweihua：发出侧与响应侧**必须用同一套路径判据**。
 *
 * 起因是两侧曾经不对称：发出侧（onRequest）早就知道凭据接口不能等自己，
 * 响应侧（401 → 换发 → 重试）却没管 —— 于是 /auth/refresh 自己被后端判为
 * 401 时，响应侧又去换发一次，而换发交回来的正是「正在飞行的、就是这个请求
 * 自己」那个 Promise ⇒ 互等死锁（详见 handleUnauthorized 里的说明）。
 * 判据一旦分成两份写法，迟早再次走偏。
 *
 * 匹配方式刻意只认**路径**：
 *   · 完全相等（'/auth/refresh'）
 *   · 或路径以它结尾（'/dev-api/auth/refresh'、'http://host/auth/refresh'）
 * 查询串里恰好出现 '/auth/refresh' 的普通业务请求不会被误判
 * （先按 '?' 截断再比）。
 */
function isCredentialRequestUrl(url: string | undefined): boolean {
  const path = (url || '').split('?')[0];
  return CREDENTIAL_URLS.some(credential => path === credential || path.endsWith(credential));
}

/**
 * 判断某个请求是不是「换发接口自己」（POST /auth/refresh）。
 *
 * 路径判据与 isCredentialRequestUrl 同源，只是名单更窄 —— 见 REDEEM_URLS 的注释。
 */
function isRedeemRequestUrl(url: string | undefined): boolean {
  const path = (url || '').split('?')[0];
  return REDEEM_URLS.some(redeem => path === redeem || path.endsWith(redeem));
}

/**
 * 该请求是否应当在发出前确保「内存里已有可用access token」。
 *
 * 20261012-chenweihua：冷启动 401 的唯一根因。
 *
 * 时序：硬刷新后access token 只存内存（刻意不落 localStorage 防 XSS），
 * 页面一打开业务组件就会并发打出十几个请求；而路由守卫里的
 * `await ensureSessionToken()` 只保证**守卫自己那条链**等到了令牌，
 * 组件 onMounted 里的请求与它并行，发出时内存仍可能是空的
 * ⇒ 全部裸发 ⇒ 后端「未能读取到有效 token」401
 * ⇒ 靠响应拦截器 401 → 换发 → 重试才回来。
 *
 * 症状与危害：日志里每个接口都有一对「401 + 200」，看起来像鉴权坏了；
 * 而 refresh 换发是**一次性轮换**，并发多个 401 同时触发换发，
 * 后到的请求会踩空（依赖后端 10s 别名兜底），一旦别名过期就真掉登录。
 *
 * 修法：把「等令牌」下沉到 onRequest —— 这是所有请求的唯一必经之路，
 * 在此拦一次即可全局生效，不需要在每个业务组件里各自处理。
 * ensureSessionToken 内部有 `if (accessToken) return true` 短路，
 * 已有令牌时零成本、零额外请求。
 */
async function ensureTokenBeforeSend(config: InternalAxiosRequestConfig): Promise<void> {
  // 显式声明不需要令牌的接口
  if (config.headers?.isToken === false) return;
  // 凭据接口自身不能等自己（否则死锁）
  if (isCredentialRequestUrl(config.url)) return;
  // 已有令牌：立即放行（短路，零成本）
  if (getToken()) return;
  // 20261014-chenweihua：登录落地页（内置登录页族 / 自定义登录入口）上不做静默续期。
  //
  // 这些页面的语义就是「此刻没有会话」—— refresh cookie 要么不存在、要么就是它把用户
  // 送到这里来的，换发必然失败。失败后果有三个，全是纯噪音：
  //   1) 白打一次 POST /auth/refresh；
  //   2) 打出 console.error「换发请求异常：凭据已失效（将清除登录态）」；
  //   3) 清登录态。
  // 而被当作登录页的页面（Studio 只读预览）靠后端动态白名单放行，**裸发即可**，
  // 不需要令牌 —— 续期这件事在这里既做不到也不需要做。
  //
  // 放在 getToken() 短路之后：正常业务请求不会多付这次判定的成本。
  // 放在这里而不是 tokenStore 里：ensureSessionToken 的其它调用方（守卫、定时续期）
  // 各有自己的场景判据，本函数是「所有请求的必经之路」，在此拦一次即可全局生效。
  //
  // ⚠️ 前提（当前成立，改配置时需同步调整这里）：路由是 **history 模式 + 根 base** ——
  // `VITE_ROUTER_HISTORY_MODE` 未设 ⇒ 默认 history；`VITE_BASE_URL` 未设 ⇒
  // createWebHistory(undefined) = '/'。此时 window.location.pathname 与 vue-router 的
  // to.path 同形（见 src/router/index.ts:16-26）。若将来改成非根 base（如 /admin）或切到
  // hash 模式，pathname 会带前缀 / 恒为 '/'，判据将**静默失配** —— 表现就是登录页又开始
  // 刷「换发请求异常」，与本次修的问题一模一样。届时需改为读 `#` 之后或剥离 base 前缀。
  if (isLoginLandingPathname(window.location.pathname)) return;
  try {
    await ensureSessionToken();
  } catch {
    // 换发失败不在此处抛：交给响应拦截器的 401 路径统一处理，
    // 这里抛出只会让业务调用方收到一个与鉴权无关的异常
  }
}

/** 后端统一返回 {code,msg,data}，取 msg；非 JSON 返回空串 */
function backendMsgOf(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const msg = (data as { msg?: unknown }).msg;
  return typeof msg === 'string' ? msg.trim() : '';
}

/** 短纯文本响应体（如网关的 "Invalid CORS request"）；长段 HTML 直接丢弃 */
function plainTextOf(data: unknown): string {
  if (typeof data !== 'string') return '';
  return data.length <= 120 ? data.trim() : '';
}

/** 拼「为什么被拒」：后端 msg → 短纯文本 → HTTP 状态文本 → axios 原文案 */
function errorDetailOf(error: HttpErrorLike, fallback: string): string {
  const msg = backendMsgOf(error.response?.data);
  if (msg) return msg;
  const plain = plainTextOf(error.response?.data);
  if (plain) return plain;
  return error.response?.statusText || fallback;
}

/**
 * 把 HTTP 错误整理成「人话」：中文短语(状态码) + 方法 + 接口 + 后端原因。
 *
 * 背景：axios 自带的文案只有状态码（如「Request failed with status code 403」），
 * 排查时必须再打开 Network 面板翻请求。这里把方法、接口路径和后端 msg 一起带上，
 * 提示本身就能说明是哪个请求被拒、为什么被拒；同时在控制台留一条可复制的完整记录。
 * 非 HTTP 错误原样返回，不改变原有提示。20260929-chenweihua
 */
function describeHttpError(error: HttpErrorLike, fallback: string): string {
  const status = error.response?.status;
  if (!isHttpErrorStatus(status)) return fallback;

  const method = error.config?.method?.toUpperCase() || 'GET';
  const url = error.config?.url || '';
  const hint = HTTP_STATUS_HINT[status] || '请求失败';
  const detail = errorDetailOf(error, fallback);

  // eslint-disable-next-line no-console
  console.error(`[request] ${method} ${url} -> ${status}`, error.response?.data ?? error.message);

  return `${hint}（${status}）：${method} ${url}${detail ? ` — ${detail}` : ''}`;
}

/** 没有 HTTP 响应类失败的中文短语（axios 错误码 → 人话），超时单独拼超时值 */
const TRANSPORT_HINT: Record<string, string> = {
  ERR_CANCELED: '请求已取消',
  ERR_NETWORK: '网络不可达',
  ERR_INTERNET_DISCONNECTED: '网络已断开',
  ERR_BAD_REQUEST: '请求未被处理',
  ECONNREFUSED: '后端拒绝连接'
};

/**
 * 前端拦截器主动拒绝（5 秒内重复提交）的诊断文案。
 *
 * 关键区别：这类请求从未离开浏览器，也就无所谓「后端未响应」，
 * 所以单独成句，并把拦截时记下的真实方法/接口原样打出来。
 */
function describeBlockedRequest(error: HttpErrorLike): string {
  const method = error.config?.method?.toUpperCase() || '';
  const url = error.config?.url || '';
  // eslint-disable-next-line no-console
  console.error(`[request] ${method} ${url} -> blocked-by-client (repeat-submit)`, error.message);
  return `重复提交拦截：${method} ${url} — 同一请求 5 秒内重复发出，前端已拦下，未发送到后端`;
}

/**
 * 请求「一个响应都没拿到」就失败时的中文诊断文案（超时 / 被 abort / 断网）。
 *
 * 20261020-chenweihua-为什么补这一条：全局 axios 默认 10s 超时
 * （packages/axios/src/options.ts 的 TEN_SECONDS），到点会调 xhr.abort()，
 * Chrome 只留一行 `net::ERR_ABORTED http://localhost:9527/dev-api/fe/sys/menu/save`；
 * 而 onError 里原走的 describeHttpError 只处理「有 HTTP 状态码」的错误，
 * 这类无响应失败会原样透出 axios 英文文案（`timeout of 10000ms exceeded`、`canceled`），
 * 使用者分不清是后端慢、被主动取消，还是 dev 下改了不可热更的文件触发整页 reload
 * 把在途请求掐了（表现一模一样）。这里带上方法、接口、超时值和最可能原因，
 * 一次报错就能定位；控制台同步留一条可复制的完整记录。
 */
function describeTransportFailure(error: HttpErrorLike): string {
  const code = error.code || '';

  // 20261029-chenweihua：重复提交是请求拦截器主动拒绝，不能走下面的超时/取消口径，
  // 否则会被谎报成「后端未返回任何响应」，与「请求根本没发出去」的事实完全相反。
  // 抽成独立函数是为了不把本已贴着门禁上限（20）的圈复杂度再抬上去。
  if (code === REPEAT_SUBMIT_ERROR_CODE) {
    return describeBlockedRequest(error);
  }

  // 老版本 axios 超时不带 code，用英文原文兜一下，避免退化成「请求未完成」
  const isTimeout = code === 'ECONNABORTED' || code === 'ETIMEDOUT' || /timeout/i.test(error.message || '');
  const method = error.config?.method?.toUpperCase() || 'GET';
  const url = error.config?.url || '';
  const timeoutMs = error.config?.timeout;
  const hint = isTimeout
    ? `请求超时${timeoutMs ? `（${Math.round(timeoutMs / 1000)}s）` : ''}`
    : TRANSPORT_HINT[code] || '请求未完成';

  // eslint-disable-next-line no-console
  console.error(`[request] ${method} ${url} -> ${isTimeout ? 'timeout' : code || 'no response'}`, error.message);

  return `${hint}：${method} ${url} — 后端未返回任何响应（超时中止，或页面刷新/跳转打断在途请求）`;
}

/**
 * 「上游不可达」的网关类状态码。
 *
 * 20261029-chenweihua：502/503/504 **不是后端应用回的**，而是容器里的 nginx（或任何反代）
 * 发现上游连不上时自己生成的应答 —— 典型的「后端没启动 / 端口不对」。
 * 500 刻意不在此列：能回 500 说明后端活着，那是代码问题，提示成「连不上后台」会误导排查方向。
 */
const GATEWAY_STATUS = new Set([502, 503, 504]);

/**
 * 「一个响应都没拿到」的错误码（断网、DNS 解析失败、拒连、超时）。
 *
 * ECONNABORTED / ETIMEDOUT 也归进来：nginx 挂着等上游时会把请求吊到 axios 的 10s 超时，
 * 现象与后端彻底不可达完全一致，对用户而言同样是「连不上」。
 * ERR_CANCELED 与 ERR_REPEAT_SUBMIT（前端自己拦下）不在其列。
 */
const UNREACHABLE_CODES = new Set([
  'ERR_NETWORK',
  'ERR_INTERNET_DISCONNECTED',
  'ERR_NAME_NOT_RESOLVED',
  'ECONNREFUSED',
  'ECONNABORTED',
  'ETIMEDOUT'
]);

/** 这次失败是不是「连不上后台」（而不是「后台答复说这个请求不合法」） */
function isBackendUnreachable(error: HttpErrorLike): boolean {
  const status = error.response?.status;
  if (typeof status === 'number') return GATEWAY_STATUS.has(status);
  return UNREACHABLE_CODES.has(error.code || '');
}

export const request = createFlatRequest(
  {
    baseURL,
    ...createAxiosConfig(), // 引入大数字精度处理
    'axios-retry': {
      retries: 0,
      retryCondition: (error: any) => {
        // 网络错误/超时/5xx/429 时重试
        // 4xx 客户端错误不重试
        const status = error.response?.status;
        const code = error.code;
        if (!status && !code) return false; // 配置要求忽略的不重试
        return (
          !status || // 网络断开
          status === 429 || // 限流
          (status >= 500 && status < 600) || // 服务器错误
          code === 'ECONNABORTED' || // 超时
          code === 'ERR_NETWORK' // 网络错误
        );
      }
    }
  },
  {
    defaultState: {
      errMsgStack: [],
      refreshTokenPromise: null
    } as RequestInstanceState,
    transform(response: AxiosResponse<App.Service.Response<any>>) {
      // 二进制数据则直接返回
      if (response.request.responseType === 'blob' || response.request.responseType === 'arraybuffer') {
        return response.data;
      }

      // 如果 response.data 有 code 字段，说明是 R 统一响应
      if (response.data && response.data.code !== undefined) {
        // 有 rows 说明是 R 列表响应，直接返回整个 R 对象
        if (response.data.rows) {
          return response.data;
        }
        // 有 total 说明是 Ruoyi 分页格式 {code, msg, data: {total, list}}
        // 返回 inner data (即 {total, list})，统一前端访问方式
        if (response.data.data && response.data.data.total !== undefined) {
          return response.data.data;
        }
        // data 为 null/undefined 时（如保存/删除类无返回体的接口），返回整个 R 对象，保留 code/msg
        if (response.data.data === null || response.data.data === undefined) {
          return response.data;
        }
        // 否则返回 inner data（普通 R 响应如 {code, msg, data: {type, value}}）
        return response.data.data;
      }

      // 兜底：直接返回整个响应
      return response.data;
    },
    async onRequest(config) {
      // 20261012-chenweihua：发出前先把令牌准备好（冷启动首波并发不再裸发 401）
      await ensureTokenBeforeSend(config as InternalAxiosRequestConfig);

      const isToken = config.headers?.isToken === false;
      // 页与 getAuthorization/getToken 一致：只看 localStg 会话分离且只写入 sso_token 的?SSO 场景，导致不添加 Authorization ？401
      if (!isToken) {
        const Authorization = getAuthorization();
        if (Authorization) {
          Object.assign(config.headers, { Authorization });
        }
      }

      // 客户端ID
      // 20260329-陈伟华-统一使用全小写 clientid，与后端配置一致
      config.headers.clientid = import.meta.env.VITE_APP_CLIENT_ID;
      // 对应国际化资源文件后缀
      config.headers['Content-Language'] = (localStg.get('lang') || 'zh-CN').replace('-', '_');

      // 20260710-工作流后端按 X-User-Id 识别发起人；未传则后端存 'SYSTEM'，导致【我的流程】等按 starter 过滤查不到
      // 20260723-增强：fallback 到 sso_user（utils/sso 的 getLoginUser），登录态健壮性兜底。
      // 场景：刚刷新页面 / SSO 异步回填 userInfo 时拦截器可能拿不到 userId，
      // 但 SSO localStorage 里的 sso_user 永远有。
      //
      // 20261006-chenweihua：去掉「先读用户 store」这一路，只保留 sso_user。
      // 本拦截器是同步的，读 store 就必须静态 import 它（连带整站依赖图，见文件头说明）；
      // 而 sso_user 在账密登录与 SSO 登录两条路径都会写入，刷新后仍在，
      // 存的就是同一个 userId，取值结果与原来一致。
      try {
        const loginUserId: unknown = getLoginUser()?.userId;
        // 20260929-chenweihua：原写法 `== null` 一步覆盖 null 与 undefined，语义直观，
        // 但被 eqeqeq/no-eq-null 规则判定为宽松比较，会让本文件卡住提交门禁。
        // 展开成两条严格比较，判定范围与原来完全一致（仅 null、undefined 两种空值）。
        if (loginUserId !== null && loginUserId !== undefined && loginUserId !== '') {
          config.headers['X-User-Id'] = String(loginUserId);
        }
      } catch {
        // 登录态不可用（未登录请求 / localStorage 被禁用）时不送该头，后端按 SYSTEM 处理
      }

      handleRepeatSubmit(config);

      handleEncrypt(config);

      // FormData数据时请求头Content-Type
      if (config.data instanceof FormData) {
        delete config.headers['Content-Type'];
      }

      return config;
    },
    isBackendSuccess(response) {
      // 二进制响应（PNG/Excel/PDF 等）没有 R 统一结构，跳过业务码校验，原样透传
      const respType = response.request?.responseType;
      if (respType === 'blob' || respType === 'arraybuffer' || respType === 'stream') {
        return true;
      }
      // when the backend response code is "0000"(default), it means the request is success
      // to change this logic by yourself, you can modify the `VITE_SERVICE_SUCCESS_CODE` in `.env` file
      // ⚠️ 生产部署前必读（详见 docs/安全部署指南.md 第 2 节）
      // 响应解密用的是「浏览器持有的 RSA 私钥」（utils/jsencrypt 的 decrypt），
      // 该私钥随构建产物分发，攻击者同样可以完成这一步 —— 本分支只防被动抓包的
      // 明文读取，不防主动攻击。**生产开启 VITE_APP_ENCRYPT=Y 前必须先完成密钥轮换
      // 或改为「后端独持私钥 + 请求单向加密」的架构**，否则等于用一把公开的锁。
      if (import.meta.env.VITE_APP_ENCRYPT === 'Y' && response.headers[encryptHeader]) {
        const keyStr = response.headers[encryptHeader];
        const data = String(response.data);
        const base64Str = decrypt(keyStr);
        const aesKey = decryptBase64(base64Str.toString());
        const decryptData = decryptWithAes(data, aesKey);
        response.data = JSON.parse(decryptData);
      }
      // 兼容 0 和 200 两种成功码（严格判断，null/undefined 不视为成功）
      // 注意：response.data 已经是 parse 后的对象，直接取 code 字段
      // R.ok() -> code=200（int），R.fail() -> code=500（int），但 axios 可能按字符串序列化
      const code = response.data && response.data.code !== undefined ? String(response.data.code) : undefined;
      return code === '0' || code === '200';
    },
    async onBackendFail(response, instance) {
      // 只有走到「会话已失效」才需要清用户 store，按需引入，理由见文件头说明
      const { useAuthStore } = await import('@/store/modules/auth');
      const authStore = useAuthStore();
      const responseCode = String(response.data.code);

      function handleLogout() {
        authStore.resetStore();
      }

      function logoutAndCleanup() {
        handleLogout();
        window.removeEventListener('beforeunload', handleLogout);

        request.state.errMsgStack = request.state.errMsgStack.filter(msg => msg !== response.data.msg);
      }

      const isLogin = Boolean(getToken());

      // when the backend response code is in `logoutCodes`, it means the user will be logged out and redirected to login page
      const logoutCodes = import.meta.env.VITE_SERVICE_LOGOUT_CODES?.split(',') || [];
      if (logoutCodes.includes(responseCode) && !isLogin) {
        logoutAndCleanup();
        return null;
      }

      // when the backend response code is in `modalLogoutCodes`, it means the user will be logged out by displaying a modal
      const modalLogoutCodes = import.meta.env.VITE_SERVICE_MODAL_LOGOUT_CODES?.split(',') || [];
      if (modalLogoutCodes.includes(responseCode) && isLogin) {
        const isExist = request.state.errMsgStack?.includes(response.data.msg);
        if (isExist) {
          return null;
        }
        if (window.location.pathname?.startsWith('/login')) {
          logoutAndCleanup();
          return null;
        }

        request.state.errMsgStack = [...(request.state.errMsgStack || []), response.data.msg];

        window.$dialog?.warning({
          title: '系统提示',
          content: '登录状态已过期，请重新登录',
          positiveText: '重新登录',
          maskClosable: false,
          closeOnEsc: false,
          onAfterEnter() {
            // prevent the user from refreshing the page
            window.addEventListener('beforeunload', handleLogout);
          },
          onPositiveClick() {
            logoutAndCleanup();
          },
          onClose() {
            logoutAndCleanup();
          }
        });
        request.cancelAllRequest();
        return null;
      }

      // when the backend response code is in `expiredTokenCodes`, it means the token is expired, and refresh token
      // the api `refreshToken` can not return error code in `expiredTokenCodes`, otherwise it will be a dead loop, should return `logoutCodes` or `modalLogoutCodes`
      const expiredTokenCodes = import.meta.env.VITE_SERVICE_EXPIRED_TOKEN_CODES?.split(',') || [];
      if (expiredTokenCodes.includes(responseCode)) {
        const success = await handleExpiredRequest(request.state);
        if (success) {
          const Authorization = getAuthorization();
          Object.assign(response.config.headers, { Authorization });

          return instance.request(response.config) as Promise<AxiosResponse>;
        }
      }

      return null;
    },

    async onError(error, instance) {
      // when the request is fail, you can show error message

      // 20261029-chenweihua：调用方主动取消（AbortController / signal）不是故障，必须最先早退。
      // 不早退的话，翻月时上一个请求会被 describeTransportFailure 打成
      // console.error + 「请求已取消：… 后端未返回任何响应」并弹窗，
      // 一连点就是满屏红字，把真正的超时淹没掉。取消的判定只能看 code：
      // axios 超时走的是 ECONNABORTED/ETIMEDOUT，与 ERR_CANCELED 不重叠。
      if (error.code === 'ERR_CANCELED') return undefined;

      let message = error.message;
      let backendErrorCode = '';

      // get backend error message and code
      if (error.code === BACKEND_ERROR_CODE) {
        message = error.response?.data?.msg || message;
        backendErrorCode = String(error.response?.data?.code || '');
      }

      // HTTP 401 Unauthorized - token invalid or expired
      if (error.response?.status === 401) {
        return handleUnauthorized(error, instance);
      }

      // 有 HTTP 状态码 → describeHttpError（中文短语 + 方法 + 接口 + 后端 msg）；
      // 一个响应都没拿到（超时/取消/断网）→ describeTransportFailure，否则会只剩 axios 英文原文。
      // 业务码错误(HTTP 200)两支都原样返回。20260929 / 20261020-chenweihua
      message = error.response ? describeHttpError(error, message) : describeTransportFailure(error);

      // the error message is displayed in the modal
      const modalLogoutCodes = import.meta.env.VITE_SERVICE_MODAL_LOGOUT_CODES?.split(',') || [];
      if (modalLogoutCodes.includes(backendErrorCode)) {
        return undefined;
      }

      // when the token is expired, refresh token and retry request, so no need to show error message
      const expiredTokenCodes = import.meta.env.VITE_SERVICE_EXPIRED_TOKEN_CODES?.split(',') || [];
      if (expiredTokenCodes.includes(backendErrorCode)) {
        return undefined;
      }

      // skipGlobalError=true 时跳过全局错误提示，由调用方自行处理
      // 同样需要窄化：AxiosError.config 的静态类型不含该自定义字段
      const skipGlobal = (error.config as (InternalAxiosRequestConfig & { skipGlobalError?: boolean }) | undefined)
        ?.skipGlobalError;
      if (!skipGlobal) notifyRequestFailure(error, message);

      return undefined;
    }
  }
);

/**
 * 全局错误提示的分流。
 *
 * 20261029-chenweihua：「连不上后台」是一类失败，不是 N 条失败。
 * 一次登录页加载会并发打 /auth/tenant/list、/system/loginSettings、/auth/code 等十几个请求，
 * 后端没起来时每条都各自弹一条 `网关不可用（502）：GET xxx — Bad Gateway`，红 toast 叠成一面墙：
 * 文案是排障用的（用户看不懂 502 与自己的关系），数量又制造出「出了很多事」的错觉。
 * 这里把这一类合并成一句可读、可执行的提示（30 秒节流）；方法 / 接口 / 状态码 / 响应体
 * 早已由 describeHttpError、describeTransportFailure 逐条打进控制台，排障信息一条不减。
 *
 * 抽成函数（而不是在 onError 里加 if/else）是因为 onError 的圈复杂度已顶到 ESLint 上限 20。
 */
function notifyRequestFailure(error: HttpErrorLike, message: string) {
  if (isBackendUnreachable(error)) {
    showBackendUnreachableOnce();
    return;
  }
  showErrorMsg(request.state, message);
}

/**
 * HTTP 401 处理：先用 refresh cookie 静默换一张新令牌并重发原请求，
 * 只有换不到（会话真的过期）才清会话。
 *
 * 20261009-chenweihua：这里原来只有「清会话」，是预览页 401 风暴的直接成因。
 * 链路：access token 只存内存（tokenStore），页面刷新 / 新标签打开后靠 refresh cookie
 * 静默换发；而 onBackendFail 里那条「业务码过期 → 续期 → 重试」的路径只对
 * **HTTP 200 + 业务码** 生效，后端 sa-token 鉴权失败返回的是 **HTTP 401**，
 * 根本不经过 onBackendFail。于是任何一个 401 都直接把内存令牌清掉：
 *   · 清完就再也换不回来——App.vue 的续期定时器有 `if (authStore.isLogin)` 守卫，
 *     令牌一没它就永久停摆，只有整页刷新才能救；
 *   · 预览页又挂了 focus/visibilitychange 自动 reload，于是每 300ms 一次
 *     「无令牌请求 → 401 → 清会话」，控制台刷出成片 401（用户实测截图）。
 *
 * 返回重发后的响应，业务代码无需感知这次重试；返回 undefined 表示会话确实已失效。
 * 定义在 request 之后：它要用 request.state 做续期并发合并。
 */
/**
 * 本函数只用到 error.config（重发所需），不读响应体。
 *
 * 20261009-chenweihua：形参刻意声明成结构化的最小契约而非 AxiosError ——
 * 本仓同时装了 axios 1.13.2 与 1.18.1（pnpm 双版本共存），
 * 回调参数的 AxiosError 来自前者、而 AxiosInstance 来自后者，
 * 直接用 AxiosError 形参会因类型来自不同 .d.ts 而报 TS2345。
 */
async function handleUnauthorized(
  error: { config?: InternalAxiosRequestConfig & { retriedAfterRefresh?: boolean } },
  instance: AxiosInstance
): Promise<AxiosResponse | undefined> {
  const config = error.config;
  // 20261025-chenweihua-换发接口自己不进入「401 → 换发 → 重试」。
  //
  // 【实测症状】页面永远停在「正在加载应用」的加载动画，控制台只有一条
  //   POST /dev-api/auth/refresh 401 (Unauthorized)，刷新一次多一条。
  //
  // 【死锁链路】
  //   1) 冷启动探测 /auth/refresh（记作 R1）被后端判为凭据失效 → 401；
  //   2) R1 的 401 走 onError → handleUnauthorized → handleExpiredRequest
  //      → refreshSessionToken() → tokenStore.redeemOnce()；
  //   3) redeemOnce 发现「已有换发在飞」，交回来的正是 **R1 自己** 那个 Promise（P1）；
  //   4) P1 在等 R1 的响应结束，而 R1 的响应拦截器又在等 P1 ⇒ 互等，永不解开。
  //
  // 【为什么会被放大成「整站卡死」】redeem() 永不返回 ⇒ ensureSessionToken() 永远 pending
  //   ⇒ 路由守卫卡在 `await ensureSessionToken()` 上、永远不调 next()
  //   ⇒ 整站停在加载动画，连登录页都出不来；
  //   同时 redeemOnce 的 .then 不执行 ⇒ 登录标记（oa_session_marker）不被清除
  //   ⇒ 每次刷新页面都再打一次 401，形成「刷新一次多一条 401」的循环。
  //
  // 【修法】与 onRequest 侧同一个原则（见上方 CREDENTIAL_URLS 的注释）：
  //   换发接口不能等自己。/auth/refresh 的 401 本身就是「换发失败」的结论，
  //   不需要（也不能）再换发一次 —— 直接落到下方「会话确实失效 → 清会话」，
  //   让 redeem() 正常返回 'unauthorized'、守卫正常把用户送到登录页。
  //
  // ⚠️ 名单只含 /auth/refresh（见 REDEEM_URLS）：/auth/connection-ticket 的 401
  //   仍要照常「换发 → 重发」（令牌刚过期时它本就该换一张新令牌再取票据）。
  const isRedeemRequest = isRedeemRequestUrl(config?.url);
  // 只重试一次：换发成功但请求依旧 401 时不再递归，否则会打成死循环
  if (config && !config.retriedAfterRefresh && !isRedeemRequest) {
    const renewed = await handleExpiredRequest(request.state);
    const Authorization = renewed ? getAuthorization() : null;
    if (Authorization) {
      config.retriedAfterRefresh = true;
      Object.assign(config.headers, { Authorization });

      return instance.request(config) as Promise<AxiosResponse>;
    }
    // 20261009-chenweihua：换发是「暂时拿不到」（网络/超时/后端重启/5xx）而不是
    // 「会话已失效」时，**不清会话**。走到这里说明本次请求没能重发，但令牌可能
    // 仍然有效、只是后端这会儿不可达 —— 此时清登录态就是「后端一重启全员掉线」。
    // 保留登录态后，请求失败照常抛给调用方，登录态由下一次成功的换发自然恢复。
    if (isSessionUnconfirmed()) {
      console.warn('[auth] 401 后换发暂时不可用，保留登录态（后端可能正在重启或网络抖动）');
      return undefined;
    }
  }

  // 后端明确说这个 refresh 令牌已失效 = 会话真的过期，清会话让路由守卫在下次导航时拦到登录页。
  // 按需引入用户 store：静态 import 会把整站依赖图拖进只读预览页（见文件头说明）。
  const { useAuthStore } = await import('@/store/modules/auth');
  useAuthStore().resetStore();
  // 20261009-chenweihua：不再整页跳转到登录页。
  // 原因：用户要求保存失败时不要跳转到登录页面；401 时只清 token 并提示错误，
  // 由路由守卫在下次导航时拦到登录页。studio 编辑器的保存失败已在调用方 catch 中提示。
  return undefined;
}

/**
 * 上一次换发是否因「后端暂时不可达」而失败。
 *
 * 20261009-chenweihua：handleExpiredRequest 只回boolean，调用方分不清
 * 「换到了但重发仍 401」（令牌真有问题）与「压根没换到，因为网络/后端在抖」。
 * 这里读 tokenStore 留下的最近一次结果，把这两种情况分开。
 */
function isSessionUnconfirmed(): boolean {
  return wasLastRedeemUnavailable();
}

/**
 * 不参与前端防重复提交拦截的接口
 *
 * 20261005-修复登录页无限自刷：令牌内存化后每次刷新页面都要靠 POST /auth/refresh 换令牌，
 * 而它是无请求体的凭据接口，天然「url 相同 + data 相同」，必然命中下面的 5 秒去重窗口。
 * 结果就是冷启动续期被自己的拦截器吞掉（redeem 收不到令牌 → 后续请求 401 → 硬刷登录页 →
 * 5 秒内再次续期又被吞），刷新循环因此停不下来。凭据续期类接口不属于「提交数据」，
 * 由后端按 cookie 轮换做幂等，前端不拦。
 *
 * 20261012-chenweihua-新增 /workflow/step/setting/batch-get：
 * 该接口是**批量查询**（HTTP 200 + emptyStepIds 表达「未配置」，不是错误），
 * 但因入参是数组而只能用 POST。页面打开时 loadConfig 会连续发两次：
 * ①缓存路径 fetchModelSteps 回退后重取 ②版本自愈校正（refreshLatestProcVersionFromFlowable
 * 发现本地 0 < Flowable 1 后自动 +1 并重载）。两次入参完全一致 ⇒ 命中 5 秒窗口
 * ⇒ 第 ② 次被自己的拦截器吞掉，表现为「打开页面就报数据正在处理，请勿重复提交」，
 * 而此时根本没有任何人提交数据。**只读接口不参与「防重复提交」**，
 * 与后端 @RepeatSubmit 的语义边界保持一致（该注解也只标在写接口上）。
 */
const REPEAT_SUBMIT_EXEMPT_URLS = [
  '/auth/refresh',
  '/auth/connection-ticket',
  '/workflow/step/setting/batch-get',
  // 【20261013-chenweihua】定时提交规则：后端 saveOrUpdate 是按 definitionId 的
  // 「查→有则更新无则新增」幂等 upsert，重复提交不会产生副作用；且前端
  // StartEventBasicPanel 的 emitUpdate() 在任何字段改动（包括切 tab 触发的
  // computed setter 回流）时都会调一次保存，url+data 天然完全相同、
  // 间隔 <5s ⇒ 被自己的拦截器吞掉，表现为「无人提交却提示重复提交」。
  // 与后端语义一致：该接口也没标 @RepeatSubmit。
  '/workflow/timing-submit-rule'
];

function handleRepeatSubmit(config: InternalAxiosRequestConfig) {
  // 是否需要防止数据重复提交（兼容 boolean/string/number 传值）
  const repeatSubmitHeader = config.headers?.repeatSubmit as boolean | string | number | undefined;
  const isRepeatSubmitDisabled =
    repeatSubmitHeader === false ||
    repeatSubmitHeader === 'false' ||
    repeatSubmitHeader === 0 ||
    repeatSubmitHeader === '0';

  if (!isRepeatSubmitDisabled && (config.method === 'post' || config.method === 'put')) {
    const url = config.url || '';
    if (REPEAT_SUBMIT_EXEMPT_URLS.some(exempt => url.includes(exempt))) {
      return;
    }

    const requestObj = {
      url: config.url!,
      data: typeof config.data === 'object' ? JSON.stringify(config.data) : config.data,
      time: new Date().getTime()
    };
    const sessionObj = sessionStg.get('sessionObj');
    if (!sessionObj) {
      sessionStg.set('sessionObj', requestObj);
    } else {
      const s_url = sessionObj.url; // 请求地址
      const s_data = sessionObj.data; // 请求数据
      const s_time = sessionObj.time; // 请求时间
      // 20260901-与后端幂等窗口期对齐：后端 RepeatSubmitAspect 用 SETNX 占位 5 秒，
      // 前端 500ms 阈值太短，刷新等场景两次请求间隔约 1s 会漏拦，故同步调整为 5 秒。
      const interval = 5000; // 间隔时间(ms)，小于此时间视为重复提交
      if (s_data === requestObj.data && requestObj.time - s_time < interval && s_url === requestObj.url) {
        const message = '数据正在处理，请勿重复提交';
        // eslint-disable-next-line no-console
        console.warn(`[${s_url}]: ${message}`);
        // 20261029-chenweihua：这里 throw 的是裸 Error，它绕过了 axios 的适配器、
        // 既没有 code 也没有 config，于是 onError 把它送进 describeTransportFailure，
        // 报成 `[request] GET  -> no response ... 后端未返回任何响应`（方法兜底 GET、url 空串），
        // 与「请求根本没发出去」的事实相反。补上拦截标记和真实方法/接口，让归类和文案都对得上。
        const repeatError = new Error(message) as Error & Pick<HttpErrorLike, 'code' | 'config'>;
        repeatError.code = REPEAT_SUBMIT_ERROR_CODE;
        repeatError.config = { method: config.method, url: config.url };
        throw repeatError;
      }
      sessionStg.set('sessionObj', requestObj);
    }
  }
}

/**
 * 请求体加密：AES 会话密钥经 RSA 公钥加密后放入 header
 *
 * ⚠️ 生产部署前必读（详见 docs/安全部署指南.md 第 2 节）
 *
 * 请求方向的加密是有效的（攻击者没有私钥，改不了请求体——但注意他本来就可以自己
 * 发请求，**加密不提供鉴权**）；问题在**响应方向**：decrypt 用的私钥在产物里，
 * 任何人都能解密响应。因此整条链路的安全强度取决于响应侧，而响应侧已经失守。
 *
 * 生产建议：先按部署指南完成密钥轮换或架构修正，再开启 VITE_APP_ENCRYPT=Y；
 * 在此之前保持 N，让传输安全完全交给 TLS。另注意 encryptWithAes 用的是 ECB 模式
 * （见 utils/crypto.ts 说明），改 GCM 需后端同步改解密格式。
 */
function handleEncrypt(config: InternalAxiosRequestConfig) {
  // 是否需要加密（axios 可能把自己定义层序列化化为字符串，故同时兼容 boolean / 'true'）
  const raw = config.headers?.isEncrypt as boolean | string | undefined;
  const isEncrypt = raw === true || raw === 'true';

  if (import.meta.env.VITE_APP_ENCRYPT === 'Y') {
    // 开启加密参数加密
    if (isEncrypt && (config.method === 'post' || config.method === 'put')) {
      // 生成一个AES 密钥
      const aesKey = generateAesKey();
      config.headers[encryptHeader] = encrypt(encryptBase64(aesKey));
      config.data =
        typeof config.data === 'object'
          ? encryptWithAes(JSON.stringify(config.data), aesKey)
          : encryptWithAes(config.data, aesKey);
    }
  }
}
