/**
 * IM 传输 URL / 鉴权解析（从 useImWebSocket 抽出）
 */
import { detectImDeviceType } from '@/service/api/im-status';
import { getToken } from '@/store/modules/auth/shared';
import { issueConnectionTicket } from '@/utils/auth/tokenStore';
import { getOrCreateImTabInstanceId } from '@/utils/websocket';

/** 原生 WS 代理路径（勿经 /dev-api） */
export const IM_WS_PROXY_PATH = '/ws-im-native/websocket';

/** 票据有效期与后端 auth.connection-ticket-timeout 对齐，留 15 秒提前量做续期 */
const TICKET_TTL_MS = 60000;
const TICKET_RENEW_MARGIN_MS = 15000;

const tokenCache = { value: '', timestamp: 0 };

/**
 * 握手票据缓存
 *
 * URL 是同步拼的、票据是异步换的，所以改成连接前先预热、拼 URL 时直接读缓存。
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
  const ticket = await issueConnectionTicket();
  if (!ticket) {
    return '';
  }
  ticketCache.value = ticket;
  ticketCache.expireAt = Date.now() + TICKET_TTL_MS;
  return ticket;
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

/** 当前登录用户 ID（会话身份） */
export function getImSessionUserId(log?: { warn?: (...a: any[]) => void; log?: (...a: any[]) => void }): string {
  const directId =
    localStorage.getItem('USER_ID') || localStorage.getItem('user_id') || localStorage.getItem('pro__USER_ID') || '';
  if (directId) {
    log?.log?.(`[IM] getSessionId: userId=${directId}`);
    return directId;
  }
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
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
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

  const wsUrl = `${protocol}//${window.location.host}${IM_WS_PROXY_PATH}/${encodeURIComponent(String(userId))}?${params.toString()}`;
  opts?.log?.('[IM] WebSocket URL:', wsUrl.replace(/ticket=[^&]+/, 'ticket=***'));
  return wsUrl;
}

// 以下三个是普通 HTTP 轮询地址，鉴权统一由 request 拦截器加 Authorization 头完成，
// URL 上不再带 token（带上去等于把凭据写进访问日志）。

export function buildImPollingUrl(): string {
  return `/dev-api/fe/im/transport/poll?lastMessageId=${Date.now()}`;
}

export function buildImLongPollingUrl(): string {
  return `/dev-api/fe/im/transport/long-poll?lastMessageId=${Date.now()}`;
}

export function buildImSseUrl(): string {
  return `/dev-api/fe/im/transport/sse/connect`;
}
