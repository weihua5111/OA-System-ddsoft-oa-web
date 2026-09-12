/**
 * IM 传输 URL / 鉴权解析（从 useImWebSocket 抽出）
 */
import { detectImDeviceType } from '@/service/api/im-status';
import { getToken } from '@/store/modules/auth/shared';
import { localStg } from '@/utils/storage';
import { getOrCreateImTabInstanceId } from '@/utils/websocket';

/** 原生 WS 代理路径（勿经 /dev-api） */
export const IM_WS_PROXY_PATH = '/ws-im-native/websocket';

const tokenCache = { value: '', timestamp: 0 };

export function clearImAuthTokenCache() {
  tokenCache.value = '';
  tokenCache.timestamp = 0;
}

export function getImAuthToken(): string {
  const CACHE_TTL = 3000;
  if (Date.now() - tokenCache.timestamp < CACHE_TTL) {
    return tokenCache.value;
  }
  let token = '';
  try {
    token =
      getToken() ||
      localStg.get('token') ||
      localStorage.getItem('sso_token') ||
      localStorage.getItem('ACCESS_TOKEN') ||
      localStorage.getItem('Admin-Token') ||
      '';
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
  const token = getImAuthToken();
  const userId = getImSessionUserId(opts);
  const clientId = import.meta.env.VITE_APP_CLIENT_ID;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const params = new URLSearchParams();

  if (!token) {
    opts?.warn?.('[IM] token 为空，跳过 WebSocket 握手');
    return '';
  }
  if (!userId) {
    opts?.warn?.('[IM] userId 为空，跳过 WebSocket 握手');
    return '';
  }
  params.set('Authorization', `Bearer ${token}`);
  params.set('userId', String(userId));
  if (clientId) params.set('clientid', clientId);
  const deviceId = getOrCreateImTabInstanceId();
  params.set('instanceId', deviceId);
  params.set('deviceId', deviceId);
  params.set('deviceType', detectImDeviceType());

  const wsUrl = `${protocol}//${window.location.host}${IM_WS_PROXY_PATH}/${encodeURIComponent(String(userId))}?${params.toString()}`;
  opts?.log?.('[IM] WebSocket URL:', wsUrl.replace(/Authorization=[^&]+/, 'Authorization=***'));
  return wsUrl;
}

export function buildImPollingUrl(): string {
  const token = getImAuthToken();
  let url = `/dev-api/fe/im/transport/poll?lastMessageId=${Date.now()}`;
  if (token) url += `&token=${encodeURIComponent(token)}`;
  return url;
}

export function buildImLongPollingUrl(): string {
  const token = getImAuthToken();
  let url = `/dev-api/fe/im/transport/long-poll?lastMessageId=${Date.now()}`;
  if (token) url += `&token=${encodeURIComponent(token)}`;
  return url;
}

export function buildImSseUrl(): string {
  const token = getImAuthToken();
  let url = `/dev-api/fe/im/transport/sse/connect`;
  if (token) url += `?token=${encodeURIComponent(token)}`;
  return url;
}
