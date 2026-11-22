/**
 * IM 传输 URL / 鉴权解析（从 useImWebSocket 抽出）
 */
import { detectImDeviceType } from '@/service/api/im-status';
import { getToken } from '@/store/modules/auth/shared';
import { issueConnectionTicketInfo } from '@/utils/auth/tokenStore';
import { getOrCreateImTabInstanceId } from '@/utils/websocket';
import { resolveWsScheme } from '@/utils/wsScheme';

/**
 * 原生 WS 代理路径（勿经 /dev-api）。
 *
 * 部署差异（后端把 WS 挂在别的网关路径下）经 VITE_IM_WS_PATH 配置，
 * 默认值即历史字面量，不配置时行为不变；去掉尾杠防拼出双斜杠
 */
export function getImWsProxyPath(): string {
  return String(import.meta.env.VITE_IM_WS_PATH || '/ws-im-native/websocket').replace(/\/+$/, '');
}

/**
 * HTTP 降级链（poll / long-poll / sse）的 API 前缀。
 *
 * 与 media-url.ts 的 API_PROXY_PREFIX 同一模式：读 VITE_APP_BASE_API，
 * 默认 /dev-api。原先是三处 `/dev-api` 字面量——生产把前缀配成别的值时
 * 这三个地址会静默指错，且报错现象是「降级链全 404」而非配置问题，极难查
 */
function getImApiBase(): string {
  return String(import.meta.env.VITE_APP_BASE_API || '/dev-api').replace(/\/+$/, '') || '/dev-api';
}

/**
 * 票据有效期：以「后端返回的 expiresIn」为准，这里只留兜底值。
 *
 * 20261030-陈伟华修复 WS 握手 200 / SSE 401：后端 ConnectionTicketService 的 TTL
 * 是配置项（flowengine.auth.connection-ticket-timeout，20261017-R3-007 起默认 30s），
 * 而这里原先硬编码 60000 + 15s 提前量 ⇒ 票据签发后 30~45s 之间前端仍认定缓存有效并复用，
 * 实际 Redis 里那张票已经没了。于是断线重连必然拿死票去握手：
 *   · WS：ImWebSocketServerConfig 的 beforeHandshake 返回 false，Spring 不写状态码直接返回，
 *         浏览器收到 200 而非 101 ⇒「Unexpected response code: 200」；
 *   · SSE：HTTP 端点如实回 401。
 * 连续失败又触发重连风暴，风暴里每次 open 都会 register 同一 deviceId，5 秒内又被前端
 * 防重提交拦下 —— 即「数据正在处理，请勿重复提交」。改成读后端时效后三者一起消失。
 */
const TICKET_TTL_FALLBACK_MS = 30000;

/**
 * 提前续期余量：剩余寿命不足 10 秒就换新票，把网络往返时间让出来。
 * 后端把 TTL 配得比 20s 还小时，这里等价于「每次连接都换新票」，只是多一次换票请求，不会用到死票。
 */
const TICKET_RENEW_MARGIN_MS = 10000;

const tokenCache = { value: '', timestamp: 0 };

/**
 * 握手票据缓存
 *
 * URL 是同步拼的、票据是异步换的，所以改成连接前先预热、拼 URL 时直接读缓存。
 * expireAt 在预热时按后端给的时效折算，不再假设固定 60 秒。
 */
const ticketCache = { value: '', expireAt: 0 };

export function clearImAuthTokenCache() {
  tokenCache.value = '';
  tokenCache.timestamp = 0;
  ticketCache.value = '';
  ticketCache.expireAt = 0;
}

/**
 * 换一张（或复用未过期的）握手票据
 * 放在每次建立连接前调用，保证同步的 URL 构建一定拿得到值。
 */
export async function ensureImConnectionTicket(): Promise<string> {
  if (ticketCache.value && Date.now() < ticketCache.expireAt - TICKET_RENEW_MARGIN_MS) {
    return ticketCache.value;
  }
  const issued = await issueConnectionTicketInfo('im');
  if (!issued) {
    // 换不到新票时把临近过期的旧票一起清掉：走到这里说明旧票剩余寿命已不足余量，
    // 留着它只会被下一次连接当成有效票复用，把「换票失败」放大成「握手必然失败」
    ticketCache.value = '';
    ticketCache.expireAt = 0;
    return '';
  }
  const ttlMs =
    issued.expiresIn > 0 && Number.isFinite(issued.expiresIn) ? issued.expiresIn * 1000 : TICKET_TTL_FALLBACK_MS;
  ticketCache.value = issued.ticket;
  ticketCache.expireAt = Date.now() + ttlMs;
  return issued.ticket;
}

/** 读取已预热的握手票据；未预热时返回空串 */
export function getImConnectionTicket(): string {
  return ticketCache.value;
}

export function getImAuthToken(): string {
  const CACHE_TTL = 3000;
  if (Date.now() - tokenCache.timestamp < CACHE_TTL) {
    return tokenCache.value;
  }
  let token = '';
  try {
    // 只认内存里的会话令牌：localStorage 上的那些历史 key 不再作为凭据来源
    token = getToken() || '';
  } catch {
    /* ignore */
  }
  tokenCache.value = token;
  tokenCache.timestamp = Date.now();
  return token;
}

/**
 * 当前登录用户 ID（会话身份）
 *
 * 只认 SSO 统一存储写入的 `sso_user`（见 utils/sso.ts 的 SSO_KEYS.USER，
 * 写入点：store/modules/auth/index.ts 的 loginByTokenWithUserInfo / router/guard/route.ts）。
 *
 * 刻意不读 USER_ID / user_id / pro__USER_ID：全仓非 design 代码里**没有任何写入点**，
 * 它们只可能是旧系统的历史残留。一旦残留值 ≠ 当前登录用户，就会拼出错误的 userId，
 * 导致后端票据校验不通过、握手被拒 —— 而且是静默失败，非常难查。
 * （`pro__USER_ID` 属 design 子应用的命名空间，跨应用读取本身就不该发生。）
 */
export function getImSessionUserId(log?: { warn?: (...a: any[]) => void; log?: (...a: any[]) => void }): string {
  try {
    const ssoUserStr = localStorage.getItem('sso_user');
    if (ssoUserStr) {
      const ssoUser = JSON.parse(ssoUserStr);
      if (ssoUser?.userId) {
        log?.log?.(`[IM] getSessionId: from sso_user=${ssoUser.userId}`);
        return String(ssoUser.userId);
      }
    }
  } catch (e) {
    log?.warn?.('[IM] getSessionId: 解析 sso_user 失败', e);
  }
  log?.warn?.('[IM] getSessionId: 未找到用户ID');
  return '';
}

export function buildImWebSocketUrl(opts?: { warn?: (...a: any[]) => void; log?: (...a: any[]) => void }): string {
  const ticket = getImConnectionTicket();
  const userId = getImSessionUserId(opts);
  const clientId = import.meta.env.VITE_APP_CLIENT_ID;
  const protocol = resolveWsScheme();
  const params = new URLSearchParams();

  if (!ticket) {
    opts?.warn?.('[IM] 连接票据为空，跳过 WebSocket 握手');
    return '';
  }
  if (!userId) {
    opts?.warn?.('[IM] userId 为空，跳过 WebSocket 握手');
    return '';
  }
  // 只放票据，不放 access token：连接地址会进浏览历史与访问日志
  params.set('ticket', ticket);
  params.set('userId', String(userId));
  if (clientId) params.set('clientid', clientId);
  const deviceId = getOrCreateImTabInstanceId();
  params.set('instanceId', deviceId);
  params.set('deviceId', deviceId);
  params.set('deviceType', detectImDeviceType());

  const wsUrl = `${protocol}//${window.location.host}${getImWsProxyPath()}/${encodeURIComponent(String(userId))}?${params.toString()}`;
  opts?.log?.('[IM] WebSocket URL:', wsUrl.replace(/ticket=[^&]+/, 'ticket=***'));
  return wsUrl;
}

// 以下三个是普通 HTTP 轮询地址，鉴权统一由 request 拦截器加 Authorization 头完成，
// URL 上不再带 token（带上去等于把凭据写进访问日志）。

export function buildImPollingUrl(): string {
  return `${getImApiBase()}/fe/im/transport/poll?lastMessageId=${Date.now()}`;
}

export function buildImLongPollingUrl(): string {
  return `${getImApiBase()}/fe/im/transport/long-poll?lastMessageId=${Date.now()}`;
}

/**
 * IM 降级链的 SSE 地址
 *
 * 后端 `ImTransportController#sseConnect` 只认 ?ticket=：EventSource 发不出自定义请求头，
 * 凭据只能走 URL，所以用一次性短时效票据顶替长期令牌（令牌本身不出现在 URL 上）。
 *
 * 票据由调用方 connectSSE() 提前预热（ensureImConnectionTicket）后落到缓存，这里同步读取。
 * 拿不到票据时**仍返回地址**：让后端直接回 401，EventSource 触发 onerror 继续降级；
 * 若返回空串，EventSource('') 会拿当前页面 HTML 当 200 并触发 onopen，前端会误判已连上。
 */
export function buildImSseUrl(): string {
  const ticket = getImConnectionTicket();
  // 无票据时不带任何 query（保持历史行为：后端回 401 继续降级）
  if (!ticket) return `${getImApiBase()}/fe/im/transport/sse/connect`;
  // 20261122-chenweihua：与 WS 握手一致带上同 Tab 实例 ID（sessionStorage 级，刷新不变）。
  // 后端据此挤掉同 Tab 的旧连接：刷新/断线后浏览器侧 EventSource 已关，但 dev 代理
  // 未必把断开传给后端，旧连接心跳仍"发送成功"而成僵尸，攒满单用户上限后新连接被 429。
  const params = new URLSearchParams({ ticket, instanceId: getOrCreateImTabInstanceId() });
  return `${getImApiBase()}/fe/im/transport/sse/connect?${params.toString()}`;
}
