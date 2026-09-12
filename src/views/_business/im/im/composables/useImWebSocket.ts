/**
 * FlowEngine IM WebSocket 集成层
 * 实现消息实时收发、已读回执、状态同步
 * 支持多策略：WebSocket → SSE → Long-Polling → Polling 自动降级
 *
 * 企业级功能：
 * - 网络质量感知 + 策略粘性
 * - 每策略独立失败计数 + 冷却机制
 * - 智能心跳（页面可见性感知）
 * - 后端不可用自动恢复检测
 * - 消息队列断线缓存 + 重连后 flush
 * - 开发环境静默跳过
 *
 * @author chenweihua
 */
import { ref } from 'vue';
import { createDiscreteApi } from 'naive-ui';
import { router } from '@/router';
import { request } from '@/service/request';
import { getOfflineMessages } from '@/service/api/im-message';
import { getToken } from '@/store/modules/auth/shared';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { useNoticeStore } from '@/store/modules/notice';
import { localStg } from '@/utils/storage';
import { getOrCreateImTabInstanceId } from '@/utils/websocket';
import {
  type ImRealtimePayload,
  getImMessagePreview,
  normalizeImMessage
} from '@/views/_business/im/im/utils/message-normalize';
import { outboxDelete, outboxIdOf, outboxList, outboxPut } from '@/views/_business/im/im/utils/im-outbox';
import { parseImDeepLink } from '@/views/_business/im/im/utils/im-deeplink';
import {
  isImTabLeader,
  isImTabLeadershipStarted,
  relayImMessageToFollowers,
  startImTabLeadership
} from '@/views/_business/im/im/utils/im-tab-leader';

// 20260602-修复：导入应用状态，检查是否已卸载
let appState: { isUnmounted: boolean } | null = null;
try {
  appState = require('@/main').appState;
} catch {}

// 检查应用是否已卸载
function isAppUnmounted(): boolean {
  return appState?.isUnmounted ?? false;
}

const IM_WS_DEBUG = import.meta.env.DEV && localStorage.getItem('imWsDebug') === '1';

function imWsLog(...args: any[]) {
  if (IM_WS_DEBUG) console.log(...args);
}

function imWsWarn(...args: any[]) {
  if (IM_WS_DEBUG) console.warn(...args);
}

function imWsError(...args: any[]) {
  if (IM_WS_DEBUG) console.error(...args);
}

/** 连接策略枚举（webtransport 需配置 VITE_IM_WEBTRANSPORT_URL 且浏览器支持） */
export type ConnectionStrategy = 'webtransport' | 'websocket' | 'sse' | 'long-polling' | 'polling' | 'none';

/** 网络质量 */
export type NetworkQuality = 'good' | 'poor' | 'bad';

/** 当前策略 */
const currentStrategy = ref<ConnectionStrategy>('websocket');

/** 策略列表：可选 WT → WebSocket → SSE → Long-Polling → Polling */
const STRATEGIES: ConnectionStrategy[] = ['websocket', 'sse', 'long-polling', 'polling'];

function webTransportConfigured(): boolean {
  const url = import.meta.env.VITE_IM_WEBTRANSPORT_URL as string | undefined;
  return Boolean(url && url.trim() && typeof globalThis !== 'undefined' && 'WebTransport' in globalThis);
}

/** WebSocket 原生端点：走 Vite `/ws-im-native` 专用 WS 代理（勿经 /dev-api，避免握手被剥离失败） */
const WS_PROXY_PATH = '/ws-im-native/websocket';

/** WebSocket 实例 */
let ws: WebSocket | null = null;

/** WebTransport 实例（QUIC，可选） */
let wt: any = null;
let wtWriter: WritableStreamDefaultWriter<Uint8Array> | null = null;

/** Polling 定时器 */
let pollingTimer: ReturnType<typeof setInterval> | null = null;

/** 消息去重缓存（避免降级切换重复入列） */
const recentMessageIds = new Set<string>();
const recentMessageQueue: string[] = [];
const MAX_RECENT_MESSAGE_IDS = 1000;

/** SSE 实例 */
let eventSource: EventSource | null = null;

/** 心跳定时器 */
let heartbeatTimer: ReturnType<typeof setTimeout> | null = null;

/** 重连定时器 */
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

/** 后端恢复检测定时器 */
let backendRecoveryTimer: ReturnType<typeof setInterval> | null = null;

/** 连接状态 */
let isConnected = false;

/** 正在连接中 */
let isConnecting = false;

/** 轮询激活状态 */
let isPollingActive = false;

/** 重连次数 */
let reconnectAttempts = 0;

/** 最大重连次数（指数退避上限） */
const MAX_RECONNECT_ATTEMPTS = 20;

/** 重连延迟表（改为快速退避） */
const RECONNECT_DELAYS = [1000, 2000, 5000, 10000, 15000, 30000];

/** 后端恢复检测间隔（毫秒），改为30秒检测一次 */
const BACKEND_RECOVERY_CHECK_INTERVAL = 30000;

/** 重连间隔（毫秒），指数退避 */
const getReconnectInterval = () => {
  const idx = Math.min(reconnectAttempts - 1, RECONNECT_DELAYS.length - 1);
  return RECONNECT_DELAYS[idx >= 0 ? idx : 0];
};

/** Polling 最后请求时间戳 */
let lastPollingTimestamp = 0;

/** 连接状态监听器 */
type ConnectionListener = (connected: boolean, strategy: ConnectionStrategy) => void;
const connectionListeners: ConnectionListener[] = [];

/** 网络质量 */
let networkQuality: NetworkQuality = 'good';

/** 连续失败次数 */
let consecutiveFailures = 0;

/** 上次成功时间 */
let lastSuccessTime = Date.now();

/** 策略粘性（成功策略优先尝试，减少频繁切换） */
let strategyStickiness = 0;

/** 每策略冷却时间戳 */
const strategyCooldowns: Record<string, number> = {};

/** 每策略失败计数 */
const strategyFailureCounts: Record<string, number> = {};

/** SSE 全局连接表（同一标签页防止重复连接） */
const globalSSEConnections = new Map<string, EventSource>();
const MAX_SSE_PER_TAB = 2;

/** 后端不可用标记 */
let backendNotAvailable = false;

/** 20260526-新增：存储 visibilitychange 监听器引用，防止内存泄漏 */
let visibilityChangeHandler: (() => void) | null = null;

/** 20260526-新增：存储页面可见性变化时的心跳频率切换监听器 */
let heartbeatVisibilityHandler: (() => void) | null = null;

/** 全局错误提醒节流（所有策略共享，5分钟最多提醒一次） */
let globalLastErrorNotifyTime = 0;
const GLOBAL_NOTIFY_INTERVAL = 300000;

/** 消息队列（连接断开时缓存） */
const messageQueue: any[] = [];

/** AuthToken 缓存（独立对象避免 TS 报错） */
const tokenCache = { value: '', timestamp: 0 };

/** 连接请求节流（防止短时间内多次调用 connect） */
let lastConnectTime = 0;

/** 最近一次 HTTP 错误状态码 */
let lastErrorStatus: number | null = null;

/** SSE 连续失败次数 */
let sseFailureCount = 0;

/** 短时间失败熔断窗口（20秒内超过3次则暂停5分钟） */
let failWindow = { start: 0, count: 0 };

// ========== 网络质量 ==========

/** 后端可用性快速检测
 * 20260808-修复：原 fetch('/dev-api/fe/im/session/list') 不带 Authorization，
 *   任何 IM 接口都被 SaCheckLogin 拦截，探测必然 401 → 误报"后端不可用" →
 *   触发 20s 3 次熔断窗口 → 暂停 5 分钟不重连，连真正的 token 过期或后端宕机也分不清。
 *   改用 axios request（自动带 Authorization + clientid）：
 *   - 已登录：401 表示 token 过期，return false（后端不可用，触发熔断）
 *   - 已登录：其他 4xx/5xx 才是真正的后端故障
 *   - 未登录：探测直接 return false（不与 token 缺失的请求混淆）
 */
export async function checkBackendAvailable(): Promise<boolean> {
  // 【2026-08-08 修复】没 token 时直接 false，避免 axios 401 触发 store.resetStore() 把还在用的会话也清了
  if (!getToken()) return false;
  try {
    // 用 axios request，3s 超时；走的是 /fe/im/session/list（任意带 @SaCheckLogin 的接口）
    // 业务码非 0/200 视为失败；HTTP 层异常（ECONNABORTED/ERR_NETWORK/5xx）也视为失败
    const res: any = await request({
      url: '/fe/im/session/list',
      method: 'get',
      // 跳过全局错误提示，避免探测失败时频繁弹窗
      skipGlobalError: true
    } as any);
    // 即便接口业务码非 0，只要 axios 拿到响应（即 HTTP 200）就算后端可用
    // 真正的业务异常（如参数错误）由上层组件展示
    return res !== undefined && res !== null;
  } catch (err: any) {
    // 401 表示后端确实活着但鉴权失败 → 算"后端可用"，让上层走 token 失效处理
    // （axios 拦截器会自动跳登录页）
    if (err?.response?.status === 401) return true;
    // 网络错误/超时/5xx → 后端不可用
    return false;
  }
}

/** 页面可见时主动检测后端是否恢复
 * 20260526-修复：存储监听器引用，disconnect 时可正确移除
 */
function setupVisibilityBasedReconnect() {
  if (typeof document === 'undefined') return;

  // 移除旧的监听器，防止重复注册
  if (visibilityChangeHandler) {
    document.removeEventListener('visibilitychange', visibilityChangeHandler);
  }

  visibilityChangeHandler = async () => {
    if (document.visibilityState === 'visible' && backendNotAvailable) {
      imWsLog('[IM WS] 页面可见，检测后端是否恢复...');
      const available = await checkBackendAvailable();
      if (available) {
        recoverBackendConnection();
      }
    }
  };

  document.addEventListener('visibilitychange', visibilityChangeHandler);
}

function updateNetworkQuality(result: 'success' | 'failure') {
  const timeSinceLastSuccess = Date.now() - lastSuccessTime;

  if (result === 'success') {
    if (consecutiveFailures === 0) {
      networkQuality = 'good';
    } else if (consecutiveFailures <= 2) {
      networkQuality = 'poor';
    } else {
      networkQuality = 'bad';
    }
  } else if (consecutiveFailures >= 5 || timeSinceLastSuccess > 60000) {
    networkQuality = 'bad';
  } else if (consecutiveFailures >= 3 || timeSinceLastSuccess > 30000) {
    networkQuality = 'poor';
  }
}

function getMaxAttemptsForNetworkQuality(): number {
  if (currentStrategy.value === 'sse') return 1;
  switch (networkQuality) {
    case 'good':
      return 2;
    case 'poor':
      return 3;
    case 'bad':
      return 1;
    default:
      return 2;
  }
}

function getRetryDelayForNetworkQuality(): number {
  switch (networkQuality) {
    case 'good':
      return 1000;
    case 'poor':
      return 3000;
    case 'bad':
      return 5000;
    default:
      return 2000;
  }
}

function setStrategyCooldown(strategy: string, durationMs: number) {
  if (!strategy || !durationMs) return;
  strategyCooldowns[strategy] = Date.now() + durationMs;
}

function shouldSkipStrategy(strategy: string, token: string): boolean {
  const cooldownUntil = strategyCooldowns[strategy] || 0;
  if (cooldownUntil && Date.now() < cooldownUntil) {
    imWsLog(`[IM WS] ${strategy} 策略冷却中，跳过`);
    return true;
  }

  if (lastErrorStatus && (lastErrorStatus === 401 || lastErrorStatus === 403)) {
    setStrategyCooldown(strategy, 60000);
    return true;
  }

  if (!token) {
    setStrategyCooldown(strategy, 30000);
    return true;
  }

  return false;
}

function checkSseFailureThreshold() {
  const SSE_FAILURE_THRESHOLD = 5;
  if (sseFailureCount >= SSE_FAILURE_THRESHOLD) {
    setStrategyCooldown('sse', 600000);
    imWsWarn(`[IM WS] SSE 连续失败 ${sseFailureCount} 次，进入10分钟冷却`);
    sseFailureCount = 0;
  }
}

/** 获取优化的策略顺序（网络质量 + 策略粘性；有 WT 配置时优先） */
function getOptimizedStrategies(): ConnectionStrategy[] {
  let strategies = [...STRATEGIES];
  if (webTransportConfigured()) {
    strategies = ['webtransport', ...strategies.filter(s => s !== 'webtransport')];
  }

  // 策略粘性：上次成功的策略优先
  if (strategyStickiness > 0 && currentStrategy.value) {
    strategies = strategies.filter(s => s !== currentStrategy.value);
    strategies.unshift(currentStrategy.value as ConnectionStrategy);
    strategyStickiness--;
  }

  return strategies;
}

/** 节流错误提醒（所有策略共享 5 分钟节流） */
function notifyConnectionError(strategy: string, message: string) {
  const now = Date.now();
  if (now - globalLastErrorNotifyTime >= GLOBAL_NOTIFY_INTERVAL) {
    imWsWarn(`[IM WS] ${strategy}: ${message}，已自动切换策略（下次提醒5分钟后）`);
    globalLastErrorNotifyTime = now;
  }
}

// ========== 连接状态监听 ==========

export function addConnectionListener(listener: ConnectionListener) {
  connectionListeners.push(listener);
}

export function removeConnectionListener(listener: ConnectionListener) {
  const index = connectionListeners.indexOf(listener);
  if (index !== -1) connectionListeners.splice(index, 1);
}

function notifyConnectionChange(connected: boolean, strategy?: ConnectionStrategy) {
  // 20260602-修复：应用已卸载时忽略状态更新
  if (isAppUnmounted()) return;

  const strat = strategy || currentStrategy.value;
  connectionListeners.forEach(listener => listener(connected, strat));
  // 唯一状态源：systemDesign（浮窗 ImDialog / 双 Store 已下线）
  const systemDesignStore = useSystemDesignStore();
  systemDesignStore.setWebsockState(connected);
}

function trackRecentMessageId(id: string) {
  if (!id) return;
  if (recentMessageIds.has(id)) return;
  recentMessageIds.add(id);
  recentMessageQueue.push(id);
  if (recentMessageQueue.length > MAX_RECENT_MESSAGE_IDS) {
    const old = recentMessageQueue.shift();
    if (old) recentMessageIds.delete(old);
  }
}

function canAcceptMessage(data: any): boolean {
  // 只用稳定消息 ID 去重；禁止用 data.id（会话对端 ID），否则同会话多条消息会被误杀
  const dedupId = String(data?.msgId || data?.cid || '');
  if (!dedupId) return true;
  // 仅探测是否已见；真正 track 放到入库成功之后，避免「记过 ID 但没挂上会话」导致永久丢消息
  return !recentMessageIds.has(dedupId);
}

function markMessageAccepted(data: any) {
  const dedupId = String(data?.msgId || data?.cid || '');
  if (dedupId) trackRecentMessageId(dedupId);
}

export function getCurrentStrategy(): ConnectionStrategy {
  return currentStrategy.value;
}

export function getNetworkQuality(): NetworkQuality {
  return networkQuality;
}

// ========== URL 解析 ==========

function getAuthToken(): string {
  const CACHE_TTL = 3000;
  if (Date.now() - tokenCache.timestamp < CACHE_TTL) {
    return tokenCache.value;
  }
  let token = '';
  try {
    // 与 HTTP 请求的 getAuthorization()/setToken 保持同源，优先读取 access_token 与 localStg('token')。
    token =
      getToken() ||
      localStg.get('token') ||
      localStorage.getItem('sso_token') ||
      localStorage.getItem('ACCESS_TOKEN') ||
      localStorage.getItem('Admin-Token') ||
      '';
  } catch {}
  tokenCache.value = token;
  tokenCache.timestamp = Date.now();
  return token;
}

function getSessionId(): string {
  // 20260513-修复：每次都动态读取，不缓存（确保登录后能获取最新值）
  // 优先级：USER_ID > user_id > sso_user (JSON) > pro__USER_ID

  // 1. 直接的 key
  const directId =
    localStorage.getItem('USER_ID') || localStorage.getItem('user_id') || localStorage.getItem('pro__USER_ID') || '';

  if (directId) {
    imWsLog(`[IM WS] getSessionId: 直接获取到 userId=${directId}`);
    return directId;
  }

  // 2. 从 sso_user JSON 中读取（SSO 统一存储）
  try {
    const ssoUserStr = localStorage.getItem('sso_user');
    if (ssoUserStr) {
      const ssoUser = JSON.parse(ssoUserStr);
      if (ssoUser && ssoUser.userId) {
        imWsLog(`[IM WS] getSessionId: 从 sso_user 获取到 userId=${ssoUser.userId}`);
        return ssoUser.userId;
      }
    }
  } catch (e) {
    imWsWarn('[IM WS] getSessionId: 解析 sso_user 失败', e);
  }

  imWsWarn('[IM WS] getSessionId: 未找到用户ID，可能未登录');
  return '';
}

function getWebSocketUrl(): string {
  const token = getAuthToken();
  const userId = getSessionId();
  const clientId = import.meta.env.VITE_APP_CLIENT_ID;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const params = new URLSearchParams();

  if (!token) {
    imWsWarn('[IM WS] token 为空，跳过本次 WebSocket 握手，等待登录态恢复后重连');
    return '';
  }
  if (!userId) {
    imWsWarn('[IM WS] userId 为空，跳过本次 WebSocket 握手');
    return '';
  }
  params.set('Authorization', `Bearer ${token}`);
  params.set('userId', String(userId));
  if (clientId) params.set('clientid', clientId);
  params.set('instanceId', getOrCreateImTabInstanceId());

  // 20260911：路径带 userId，避免后端从 /ws-im-native/websocket 误解析成 userId=ws-im-native
  const wsUrl = `${protocol}//${window.location.host}${WS_PROXY_PATH}/${encodeURIComponent(String(userId))}?${params.toString()}`;
  imWsLog('[IM WS] 连接后端资源 WebSocket:', wsUrl.replace(/Authorization=[^&]+/, 'Authorization=***'));
  return wsUrl;
}

function getPollingUrl(): string {
  // 20250515-陈伟华-对接新端点 /fe/im/transport/poll
  const baseUrl = '/dev-api';
  const token = getAuthToken();
  let url = `${baseUrl}/fe/im/transport/poll?lastMessageId=${Date.now()}`;
  if (token) url += `&token=${encodeURIComponent(token)}`;
  return url;
}

function getLongPollingUrl(): string {
  // 20250515-陈伟华-对接新端点 /fe/im/transport/long-poll
  const baseUrl = '/dev-api';
  const token = getAuthToken();
  let url = `${baseUrl}/fe/im/transport/long-poll?lastMessageId=${Date.now()}`;
  if (token) url += `&token=${encodeURIComponent(token)}`;
  return url;
}

function getSseUrl(): string {
  // 20250515-陈伟华-对接新端点 /fe/im/transport/sse/connect
  const baseUrl = '/dev-api';
  const token = getAuthToken();
  let url = `${baseUrl}/fe/im/transport/sse/connect`;
  if (token) url += `?token=${encodeURIComponent(token)}`;
  return url;
}

// ========== 消息处理 ==========

function isHeartbeatMessage(data: any): boolean {
  if (!data) return false;
  const str = typeof data === 'string' ? data.trim() : '';
  if (!str || str === '{}' || str === 'heartCheck' || str === '"heartCheck"' || str === 'ping' || str === '"ping"') {
    return true;
  }
  try {
    const obj = JSON.parse(str);
    const t = obj && (obj.type || obj.event || obj.kind) ? String(obj.type || obj.event || obj.kind).toLowerCase() : '';
    if (t && ['heartbeat', 'heartcheck', 'keepalive', 'ping', 'probe'].includes(t)) return true;
  } catch {}
  return false;
}

function ingestRealtimeChatMessage(data: ImRealtimePayload, chatType: 'friend' | 'group') {
  const systemDesignStore = useSystemDesignStore();
  const userId = getSessionId();
  const msgObj = normalizeImMessage(data, { currentUserId: userId, chatType });
  if (!msgObj) return;

  const attached = systemDesignStore.addMessageToSession(msgObj);
  if (attached) {
    markMessageAccepted(data);
  }

  // 自己发的不弹（含多端回显）
  if (msgObj.mine) return;

  const sessionId = String(msgObj.toUserId || msgObj.msgSourceId || msgObj.fromId || '');
  if (!sessionId) return;

  const onWecom =
    typeof location !== 'undefined' && (location.pathname === '/wecom' || location.pathname.startsWith('/wecom/'));
  const pageHidden = typeof document !== 'undefined' && document.hidden;
  const selectKey = String(systemDesignStore.selectMsgIndex || '');
  const viewingThisSession =
    onWecom &&
    !pageHidden &&
    Boolean(selectKey) &&
    (selectKey === sessionId ||
      selectKey.endsWith(`_${sessionId}`) ||
      selectKey.startsWith(`${sessionId}_`) ||
      selectKey.includes(sessionId));

  // 正在看该会话：不打扰；否则弹出可点击提示 + 写入右上角铃铛
  if (viewingThisSession) return;

  // 会话免打扰：仍写入角标/列表，但不弹窗
  const session = systemDesignStore.messageList.find((s: any) => {
    const keys = [s.sessionId, s.msgSessionId, s.id, s.toUserId, s.targetUserId, s.groupId, s.fromid].map(x =>
      String(x || '')
    );
    return keys.includes(sessionId);
  });
  const muted = Boolean(session?.notDisturb || session?.isDisturb);

  const preview = getImMessagePreview(msgObj);
  const sessionTitle =
    (session && (session.name || session.toUserName || session.groupName)) ||
    msgObj.fromName ||
    (chatType === 'group' ? '群消息' : '新消息');
  const fromName = chatType === 'group' ? sessionTitle : msgObj.fromName || sessionTitle;

  if (!muted) {
    // 与站内信一致：右上角绿色「消息」通知；点击打开对应会话
    showImMessagePopup({
      sessionId,
      chatType,
      fromName,
      preview
    });
  }

  try {
    useNoticeStore().addImNotice({
      sessionId,
      chatType,
      fromName,
      preview,
      msgId: msgObj.msgId
    });
  } catch (e) {
    imWsWarn('[IM WS] 写入头部通知失败', e);
  }
}

function handleMessage(data: any) {
  // 20260602-修复：应用已卸载时忽略消息处理
  if (isAppUnmounted()) return;
  if (isHeartbeatMessage(data)) return;

  const systemDesignStore = useSystemDesignStore();

  if (!data || !data.type) return;
  if (!canAcceptMessage(data)) return;

  switch (data.type) {
    case 'friend': {
      ingestRealtimeChatMessage(data as ImRealtimePayload, 'friend');
      break;
    }

    case 'group': {
      ingestRealtimeChatMessage(data as ImRealtimePayload, 'group');
      break;
    }

    case 'user_login': {
      const targetUserId = String(data.userid || '');
      const isOnline = data.content === 'online';
      const status = isOnline ? 'online' : 'offline';

      // 1. 更新 onlineUserList（用于联系人列表）
      if (isOnline) {
        if (!systemDesignStore.onlineUserList.includes(targetUserId)) {
          systemDesignStore.onlineUserList.push(targetUserId);
        }
      } else {
        const idx = systemDesignStore.onlineUserList.indexOf(targetUserId);
        if (idx > -1) systemDesignStore.onlineUserList.splice(idx, 1);
      }

      // 2. 调用 store 方法更新会话的在线状态（使用完善的匹配逻辑）
      systemDesignStore.updateUserOnlineStatus({
        userId: targetUserId,
        status
      });
      break;
    }

    case 'msg_state': {
      // 20260902-修复：原实现只 commit 到 window.$store（Vuex 兼容层），但该全局对象在
      // Pinia 化后从未被赋值，是死代码——对方发来的已读回执被静默丢弃，界面上永远看不到"已读"。
      // 改为真实更新两套消息存储的 readState。
      handleReadReceipt(data);
      break;
    }

    case 'message_withdraw': {
      // 20260912-新增：处理消息撤回通知
      handleWithdrawNotification(data);
      break;
    }

    case 'message_read': {
      // 20260912-新增：处理已读回执通知
      handleReadNotification(data);
      break;
    }

    case 'message_state': {
      // 20260912-新增：处理消息状态变更通知
      handleStateChangeNotification(data);
      break;
    }

    case 'occupy_user': {
      if (data.content === '消息发送异常，连接已断开') {
        notifyConnectionChange(false);
        disconnect();
        scheduleReconnect();
      }
      break;
    }

    default: {
      // 系统消息处理（如果需要）
    }
  }

  // Leader 向其它 Tab 转发（Follower 只消费，不二次转发）
  if (isImTabLeader()) {
    relayImMessageToFollowers(data);
  }
}

/**
 * 处理已读回执（msg_state）。
 * 后端字段：fromid=已读者，end_cid=已读位点，touserid=消息发送者（本端）。
 * 语义：对方读到了 end_cid（含）之前的所有消息，把本端发给对方的消息统一标为已读。
 * 唯一写入 systemDesignStore（统一 IM 状态）。
 */
function handleReadReceipt(data: any) {
  const readerId = String(data?.fromid || data?.id || '');
  if (!readerId) return;

  const myId = getSessionId();
  const systemDesignStore = useSystemDesignStore();

  const isMineToReader = (m: any) => {
    const toId = String(m.toUserId ?? m.toid ?? '');
    const mine = m.mine === true || String(m.fromId ?? m.fromid ?? '') === myId;
    return mine && toId === readerId;
  };

  let changed = false;
  systemDesignStore.messageList.forEach((s: any) => {
    if (!Array.isArray(s.message)) return;
    s.message = s.message.map((m: any) => {
      if (isMineToReader(m) && m.readState !== 1) {
        changed = true;
        return { ...m, readState: 1, isRead: true };
      }
      return m;
    });
  });
  if (changed) systemDesignStore.saveStateToStorage();
}

/**
 * 处理消息撤回通知（message_withdraw）。
 * 后端推送格式：{type: 'message_withdraw', msgId, userId, reason, timestamp}
 */
function handleWithdrawNotification(data: any) {
  const msgId = String(data?.msgId || '');
  if (!msgId) return;

  const systemDesignStore = useSystemDesignStore();
  let changed = false;

  systemDesignStore.messageList.forEach((s: any) => {
    if (!Array.isArray(s.message)) return;
    s.message = s.message.map((m: any) => {
      if (String(m.msgId || m.id || '') === msgId) {
        changed = true;
        return {
          ...m,
          contentType: 'withdraw',
          withdrawInfo: {
            withdrawTime: new Date(data.timestamp || Date.now()).toISOString(),
            withdrawUserId: data.userId,
            withdrawReason: data.reason
          }
        };
      }
      return m;
    });
  });

  if (changed) {
    systemDesignStore.saveStateToStorage();
    imWsLog('[IM WS] 处理撤回通知: msgId=', msgId);
  }
}

/**
 * 处理已读回执通知（message_read）。
 * 后端推送格式：{type: 'message_read', msgId, userId, readCount, timestamp}
 */
function handleReadNotification(data: any) {
  const msgId = String(data?.msgId || '');
  if (!msgId) return;

  const systemDesignStore = useSystemDesignStore();
  let changed = false;

  systemDesignStore.messageList.forEach((s: any) => {
    if (!Array.isArray(s.message)) return;
    s.message = s.message.map((m: any) => {
      if (String(m.msgId || m.id || '') === msgId) {
        changed = true;
        const currentReadStats = m.readStats || { readCount: 0, readUserIds: '', lastReadTime: '' };
        const readUserIds = currentReadStats.readUserIds ? JSON.parse(currentReadStats.readUserIds) : [];

        if (!readUserIds.includes(data.userId)) {
          readUserIds.push(data.userId);
        }

        return {
          ...m,
          readStats: {
            readCount: data.readCount || readUserIds.length,
            readUserIds: JSON.stringify(readUserIds),
            lastReadTime: new Date(data.timestamp || Date.now()).toISOString()
          }
        };
      }
      return m;
    });
  });

  if (changed) {
    systemDesignStore.saveStateToStorage();
    imWsLog('[IM WS] 处理已读通知: msgId=', msgId, 'readCount=', data.readCount);
  }
}

/**
 * 处理消息状态变更通知（message_state）。
 * 后端推送格式：{type: 'message_state', msgId, state, userId, timestamp}
 */
function handleStateChangeNotification(data: any) {
  const msgId = String(data?.msgId || '');
  if (!msgId) return;

  const state = String(data?.state || '').toUpperCase();
  if (!state) return;

  const systemDesignStore = useSystemDesignStore();
  let changed = false;

  systemDesignStore.messageList.forEach((s: any) => {
    if (!Array.isArray(s.message)) return;
    s.message = s.message.map((m: any) => {
      if (String(m.msgId || m.id || '') === msgId) {
        // 状态转换：SENDING/SENT/DELIVERED/READ
        // 只允许状态向前推进，不允许倒退
        const stateOrder = { SENDING: 0, SENT: 1, DELIVERED: 2, READ: 3 };
        const currentState = String(m.detailStatus || m.status || '').toUpperCase();
        const currentOrder = stateOrder[currentState as keyof typeof stateOrder] ?? 0;
        const newOrder = stateOrder[state as keyof typeof stateOrder] ?? 0;

        if (newOrder > currentOrder) {
          changed = true;
          return {
            ...m,
            detailStatus: state,
            status: state
          };
        }
      }
      return m;
    });
  });

  if (changed) {
    systemDesignStore.saveStateToStorage();
    imWsLog('[IM WS] 处理状态变更: msgId=', msgId, 'state=', state);
  }
}

/** 打开指定好友/群聊会话页（铃铛 / 弹窗 / 桌面通知 / 扫码深链共用） */
export function openImChatPage(sessionIdOrLink: string, chatType: string = 'friend') {
  const raw = String(sessionIdOrLink || '').trim();
  if (!raw) {
    router.push('/wecom').catch(() => {});
    return;
  }

  let sid = raw;
  let type = chatType === 'group' ? 'group' : 'friend';
  const parsed = parseImDeepLink(raw);
  if (parsed?.sessionId) {
    sid = parsed.sessionId;
    type = parsed.chatType;
  }

  router
    .push({
      path: '/wecom',
      query: { sessionId: sid, type }
    })
    .catch(() => {
      window.location.assign(
        `/wecom?sessionId=${encodeURIComponent(sid)}&type=${type === 'group' ? 'group' : 'friend'}`
      );
    });
}

/** 按会话合并，避免同一会话连发刷多条 */
const imPopupBySession = new Map<string, { destroy: () => void }>();

/** 兜底：AppProvider 尚未挂上 window.$notification 时用 discrete API */
let discreteNotification: ReturnType<typeof createDiscreteApi>['notification'] | null = null;

function getImNotificationApi() {
  if (window.$notification?.create) return window.$notification;
  if (!discreteNotification) {
    discreteNotification = createDiscreteApi(['notification']).notification;
  }
  return discreteNotification;
}

/**
 * IM 应用内通知：与站内信同款右上角弹窗（标题「消息」+ 绿色成功勾）。
 * 点击跳转 /wecom 对应好友或群会话。
 */
function showImMessagePopup(opts: {
  sessionId: string;
  chatType: 'friend' | 'group' | string;
  fromName: string;
  preview: string;
}) {
  const { sessionId, chatType, fromName, preview } = opts;
  const api = getImNotificationApi();
  if (!api?.create) {
    imWsWarn('[IM WS] 无 notification 实例，跳过弹窗');
    return;
  }

  const prev = imPopupBySession.get(sessionId);
  try {
    prev?.destroy?.();
  } catch {
    /* ignore */
  }

  const name = fromName || (chatType === 'group' ? '群聊' : '好友');
  const body = preview || '[新消息]';
  // 与图示站内信一致：title=消息，content=正文
  const content = `${name}：${body}`;

  let n: { destroy?: () => void } | null = null;
  const goChat = () => {
    try {
      useNoticeStore().state.notices.forEach(item => {
        if (item.kind === 'im' && String(item.sessionId) === String(sessionId)) {
          item.read = true;
        }
      });
    } catch {
      /* ignore */
    }
    openImChatPage(sessionId, chatType);
    try {
      n?.destroy?.();
    } catch {
      /* ignore */
    }
    imPopupBySession.delete(sessionId);
  };

  n = api.create({
    title: '消息',
    content,
    type: 'success',
    duration: 5000,
    onClick: goChat
  });

  if (n && typeof n.destroy === 'function') {
    imPopupBySession.set(sessionId, n as { destroy: () => void });
  }
}

// ========== 智能心跳（页面可见性感知） ==========

const HEARTBEAT_VISIBLE_INTERVAL = 30000;
const HEARTBEAT_HIDDEN_INTERVAL = 120000;

function isPageVisible(): boolean {
  return typeof document !== 'undefined' && !document.hidden;
}

function startSmartHeartbeat() {
  stopHeartbeat();

  const tick = () => {
    if (!isConnected) return;
    if (currentStrategy.value === 'sse') return; // SSE 由服务端保活
    sendRaw('heartCheck');
    heartbeatTimer = setTimeout(tick, isPageVisible() ? HEARTBEAT_VISIBLE_INTERVAL : HEARTBEAT_HIDDEN_INTERVAL);
  };

  // 20260526-修复：存储监听器引用，防止内存泄漏
  if (heartbeatVisibilityHandler) {
    document.removeEventListener('visibilitychange', heartbeatVisibilityHandler);
  }

  // 监听页面可见性变化，切换心跳频率
  heartbeatVisibilityHandler = () => {
    imWsLog(`[IM WS] 页面可见性变化: ${isPageVisible() ? '可见' : '不可见'}`);
    if (isConnected && heartbeatTimer) {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = setTimeout(tick, isPageVisible() ? HEARTBEAT_VISIBLE_INTERVAL : HEARTBEAT_HIDDEN_INTERVAL);
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', heartbeatVisibilityHandler);
  }

  heartbeatTimer = setTimeout(tick, HEARTBEAT_VISIBLE_INTERVAL);
}

function stopHeartbeat() {
  if (heartbeatTimer) {
    clearTimeout(heartbeatTimer);
    heartbeatTimer = null;
  }
  // 20260526-修复：移除 visibilitychange 监听器
  if (heartbeatVisibilityHandler && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', heartbeatVisibilityHandler);
    heartbeatVisibilityHandler = null;
  }
}

// ========== 消息队列（内存 + IndexedDB outbox） ==========

function enqueuePending(msg: any) {
  messageQueue.push(msg);
  void outboxPut(msg);
}

function markPendingSent(msg: any) {
  void outboxDelete(outboxIdOf(msg));
}

/**
 * 重连后刷发出站队列：内存优先，为空则从 IndexedDB 恢复。
 */
async function flushMessageQueue() {
  if (messageQueue.length === 0) {
    const disk = await outboxList();
    for (const item of disk) {
      messageQueue.push(item.payload);
    }
  }
  if (messageQueue.length === 0) return;

  imWsLog(`[IM WS] 发送 ${messageQueue.length} 条缓存消息`);
  const messages = [...messageQueue];
  messageQueue.length = 0;

  if (currentStrategy.value === 'websocket' && ws && ws.readyState === WebSocket.OPEN) {
    messages.forEach(msg => {
      try {
        sendRaw(JSON.stringify(msg));
        markPendingSent(msg);
      } catch (e) {
        imWsError('[IM WS] WebSocket 发送缓存消息失败:', e);
        enqueuePending(msg);
      }
    });
    return;
  }

  if (['sse', 'long-polling', 'polling'].includes(currentStrategy.value)) {
    messages.forEach(msg => {
      request({
        url: '/fe/im/message/send',
        method: 'post',
        data: msg
      })
        .then(() => markPendingSent(msg))
        .catch((err: unknown) => {
          imWsError('[IM WS] HTTP 发送缓存消息失败:', err);
          enqueuePending(msg);
        });
    });
  }
}

// ========== 连接状态更新 ==========

function cleanupInactiveConnections(activeStrategy: ConnectionStrategy) {
  if (activeStrategy !== 'websocket' && ws) {
    try {
      ws.close(1000, 'switch strategy');
    } catch {}
    ws = null;
  }
  if (activeStrategy !== 'webtransport' && wt) {
    try {
      wt.close();
    } catch {}
    wt = null;
    wtWriter = null;
  }
  if (activeStrategy !== 'sse' && eventSource) {
    try {
      eventSource.close();
    } catch {}
    eventSource = null;
  }
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
  if (activeStrategy !== 'long-polling' && activeStrategy !== 'polling') {
    isPollingActive = false;
  }
  if (activeStrategy === 'websocket' || activeStrategy === 'webtransport') {
    isPollingActive = false;
  }
}

function handleConnectionOpen() {
  isConnected = true;
  isConnecting = false;
  consecutiveFailures = 0;
  lastSuccessTime = Date.now();
  lastErrorStatus = null;
  strategyStickiness = 3;
  updateNetworkQuality('success');
  currentStrategy.value = currentStrategy.value;
  notifyConnectionChange(true);
  void flushMessageQueue();
  // 重连成功后补拉最近会话，填补离线期间漏消息
  void useSystemDesignStore()
    .catchUpAfterReconnect(5)
    .catch((e: unknown) => imWsWarn('[IM WS] 重连补拉失败:', e));
  // P0-2: 拉取离线消息
  void fetchOfflineMessages();
  startSmartHeartbeat();
}

/**
 * P0-2: 拉取离线消息
 */
async function fetchOfflineMessages() {
  try {
    const offlineMessages = await getOfflineMessages();
    if (offlineMessages && offlineMessages.length > 0) {
      imWsLog('[IM WS] 拉取到离线消息:', offlineMessages.length, '条');
      const systemDesignStore = useSystemDesignStore();
      const userId = getSessionId();

      offlineMessages.forEach(envelope => {
        // 将离线消息转换为实时消息格式
        const msgData = {
          type: envelope.type || 'friend',
          id: envelope.msgId,
          cid: envelope.msgId,
          content: envelope.content,
          fromid: envelope.fromUserId,
          fromname: envelope.fromUsername,
          fromavatar: envelope.fromUserPhoto,
          toid: envelope.toUserId,
          userid: userId,
          timestamp: envelope.timestamp ? Number(envelope.timestamp) : Date.now(),
          contentType: envelope.contentType || 'TEXT'
        };

        // 模拟实时消息处理
        handleMessage(msgData);
      });

      imWsLog('[IM WS] 离线消息处理完成');
    }
  } catch (e) {
    imWsWarn('[IM WS] 拉取离线消息失败:', e);
  }
}

function handleConnectionClose() {
  isConnected = false;
  isPollingActive = false;
  isConnecting = false;
  notifyConnectionChange(false);
  stopHeartbeat();
}

function handleConnectionFailure() {
  isConnected = false;
  isConnecting = false;
  isPollingActive = false;
  notifyConnectionChange(false);
  stopHeartbeat();

  // 失败后进入短暂冷却，避免通道抖动切换
  setStrategyCooldown(currentStrategy.value, 15000);
}

// ========== Long-Polling 轮询循环 ==========

async function runLongPolling() {
  isPollingActive = true;
  let retryCount = 0;
  const MAX_RETRIES = 3;
  let lastLogTime = 0;
  const LOG_THROTTLE = 30000;

  while (isPollingActive && isConnected) {
    try {
      const now = Date.now();
      if (retryCount > 0 || now - lastLogTime > LOG_THROTTLE) {
        imWsLog(`[IM LP] 发起长轮询... (重试: ${retryCount}/${MAX_RETRIES})`);
        lastLogTime = now;
      }

      const res = await fetch(getLongPollingUrl(), { signal: AbortSignal.timeout(30000) });

      if (!res.ok) {
        lastErrorStatus = res.status;
        if ([401, 403, 404].includes(res.status)) {
          imWsWarn(`[IM LP] 检测到客户端错误(${res.status})，停止长轮询`);
          isPollingActive = false;
          isConnected = false;
          break;
        }
        throw new Error(`HTTP ${res.status}`);
      }

      lastErrorStatus = null;
      retryCount = 0;
      const data = await res.json();
      if (data && data.length > 0) {
        data.forEach((msg: any) => handleMessage(msg));
      }
    } catch (error: any) {
      retryCount++;
      if (retryCount >= MAX_RETRIES) {
        imWsWarn(`[IM LP] 达到最大重试次数，停止轮询`);
        isPollingActive = false;
        isConnected = false;
        handleConnectionClose();
        break;
      }
      if (isPollingActive) {
        await sleep(60000);
      }
    }
  }
  imWsLog('[IM LP] 长轮询循环结束');
}

// ========== 普通轮询循环 ==========

async function runPolling() {
  isPollingActive = true;
  let consecutiveFailures = 0;
  const POLL_INTERVAL = 120000; // 120秒

  while (isPollingActive && isConnected) {
    try {
      const res = await fetch(getPollingUrl(), { signal: AbortSignal.timeout(10000) });

      if (!res.ok) {
        consecutiveFailures++;
        if ([401, 403, 404].includes(res.status)) {
          isPollingActive = false;
          isConnected = false;
          break;
        }
        throw new Error(`HTTP ${res.status}`);
      }

      consecutiveFailures = 0;
      lastErrorStatus = null;
      const data = await res.json();
      if (data && data.length > 0) {
        data.forEach((msg: any) => handleMessage(msg));
      }
      lastPollingTimestamp = Date.now();
      await sleep(POLL_INTERVAL);
    } catch (error: any) {
      consecutiveFailures++;
      if (consecutiveFailures >= 5) {
        imWsWarn(`[IM Polling] 连续失败5次，停止轮询`);
        isPollingActive = false;
        isConnected = false;
        handleConnectionClose();
        break;
      }
      if (isPollingActive) {
        await sleep(POLL_INTERVAL);
      }
    }
  }
  imWsLog('[IM Polling] 轮询循环结束');
}

// ========== Polling/LongPolling 连接 ==========

function connectLongPolling(): boolean {
  try {
    const token = getAuthToken();
    if (shouldSkipStrategy('long-polling', token)) return false;
    currentStrategy.value = 'long-polling';
    cleanupInactiveConnections('long-polling');
    handleConnectionOpen();
    void runLongPolling();
    return true;
  } catch {
    strategyFailureCounts['long-polling'] = (strategyFailureCounts['long-polling'] || 0) + 1;
    setStrategyCooldown('long-polling', 120000);
    return false;
  }
}

function connectPolling(): boolean {
  try {
    const token = getAuthToken();
    if (shouldSkipStrategy('polling', token)) return false;
    currentStrategy.value = 'polling';
    cleanupInactiveConnections('polling');
    handleConnectionOpen();
    void runPolling();
    return true;
  } catch {
    strategyFailureCounts.polling = (strategyFailureCounts.polling || 0) + 1;
    setStrategyCooldown('polling', 120000);
    return false;
  }
}

// ========== WebTransport 连接（可选，见 VITE_IM_WEBTRANSPORT_URL） ==========

async function connectWebTransport(): Promise<boolean> {
  const base = (import.meta.env.VITE_IM_WEBTRANSPORT_URL as string | undefined)?.trim();
  if (!base || typeof (globalThis as any).WebTransport === 'undefined') {
    return false;
  }
  const token = getAuthToken();
  if (!token) {
    imWsWarn('[IM WT] 无 token，跳过 WebTransport');
    return false;
  }
  cleanupInactiveConnections('webtransport');
  try {
    const sep = base.includes('?') ? '&' : '?';
    const url = `${base}${sep}token=${encodeURIComponent(token)}`;
    const transport = new (globalThis as any).WebTransport(url);
    await transport.ready;
    wt = transport;

    // 保持一条上行双向流用于发信（与后端 writeText / createBiStream 对称）
    try {
      const stream = await transport.createBidirectionalStream();
      wtWriter = stream.writable.getWriter();
      void pumpWtReadable(stream.readable);
    } catch (e) {
      imWsWarn('[IM WT] 双向流创建失败，仍尝试收包:', e);
    }

    void pumpWtIncomingUni(transport);
    void pumpWtIncomingBidi(transport);
    transport.closed
      .then(() => {
        imWsWarn('[IM WT] 连接关闭');
        if (currentStrategy.value === 'webtransport') {
          isConnected = false;
          notifyConnectionChange(false);
          scheduleReconnect();
        }
      })
      .catch(() => {});

    handleConnectionOpen();
    currentStrategy.value = 'webtransport';
    imWsLog('[IM WT] WebTransport 已连接');
    return true;
  } catch (e) {
    imWsWarn('[IM WT] 连接失败，将降级 WebSocket:', e);
    wt = null;
    wtWriter = null;
    strategyFailureCounts.webtransport = (strategyFailureCounts.webtransport || 0) + 1;
    return false;
  }
}

async function pumpWtReadable(readable: ReadableStream<Uint8Array>) {
  const reader = readable.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      // 按行或整包 JSON 拆
      const parts = buf.split('\n');
      buf = parts.pop() || '';
      for (const part of parts) {
        const text = part.trim();
        if (!text) continue;
        try {
          handleMessage(JSON.parse(text));
        } catch {
          try {
            handleMessage(JSON.parse(buf ? text + buf : text));
          } catch {
            /* 非 JSON 忽略 */
          }
        }
      }
      if (buf.trim().startsWith('{') && buf.trim().endsWith('}')) {
        try {
          handleMessage(JSON.parse(buf.trim()));
          buf = '';
        } catch {
          /* 继续缓冲 */
        }
      }
    }
  } catch (e) {
    imWsDebugSafe(e);
  }
}

async function pumpWtIncomingUni(transport: any) {
  try {
    const reader = transport.incomingUnidirectionalStreams.getReader();
    while (true) {
      const { value: stream, done } = await reader.read();
      if (done) break;
      if (stream) void pumpWtReadable(stream);
    }
  } catch (e) {
    imWsDebugSafe(e);
  }
}

async function pumpWtIncomingBidi(transport: any) {
  try {
    const reader = transport.incomingBidirectionalStreams.getReader();
    while (true) {
      const { value: stream, done } = await reader.read();
      if (done) break;
      if (stream?.readable) void pumpWtReadable(stream.readable);
    }
  } catch (e) {
    imWsDebugSafe(e);
  }
}

function imWsDebugSafe(e: unknown) {
  imWsLog('[IM WT] stream end:', e);
}

async function sendViaWebTransport(payload: string): Promise<boolean> {
  if (!wtWriter) return false;
  try {
    const bytes = new TextEncoder().encode(`${payload}\n`);
    await wtWriter.write(bytes);
    return true;
  } catch {
    return false;
  }
}

// ========== WebSocket 连接 ==========

async function connectWebSocket(): Promise<boolean> {
  return new Promise(resolve => {
    const wsUrl = getWebSocketUrl();
    if (!wsUrl) {
      imWsWarn('[IM WS] WebSocket URL 为空，跳过');
      resolve(false);
      return;
    }

    cleanupInactiveConnections('websocket');

    try {
      ws = new WebSocket(wsUrl);
    } catch (e) {
      imWsError('[IM WS] WebSocket 创建失败:', e);
      strategyFailureCounts.websocket = (strategyFailureCounts.websocket || 0) + 1;
      setStrategyCooldown('websocket', 120000);
      resolve(false);
      return;
    }

    const timeout = setTimeout(() => {
      imWsWarn('[IM WS] WebSocket 连接超时');
      try {
        ws?.close();
      } catch {}
      strategyFailureCounts.websocket = (strategyFailureCounts.websocket || 0) + 1;
      setStrategyCooldown('websocket', 60000);
      resolve(false);
    }, 15000);

    ws.onopen = () => {
      clearTimeout(timeout);
      imWsLog('[IM WS] ✓ WebSocket 连接已建立');
      sseFailureCount = 0;
      currentStrategy.value = 'websocket';
      handleConnectionOpen();
      resolve(true);
    };

    ws.onmessage = event => {
      try {
        const data = JSON.parse(event.data);
        handleMessage(data);
      } catch (e) {
        imWsWarn('[IM WS] 消息解析失败:', event.data, e);
      }
    };

    ws.onerror = error => {
      imWsWarn('[IM WS] WebSocket 连接错误');
      strategyFailureCounts.websocket = (strategyFailureCounts.websocket || 0) + 1;
      setStrategyCooldown('websocket', 120000);
      try {
        ws?.close();
      } catch {}
      ws = null;
      resolve(false);
    };

    ws.onclose = event => {
      clearTimeout(timeout);
      imWsLog(`[IM WS] WebSocket 连接关闭: code=${event.code}, reason=${event.reason || '无'}`);
      handleConnectionClose();
      ws = null;
      if (event.code !== 1000) {
        strategyFailureCounts.websocket = (strategyFailureCounts.websocket || 0) + 1;
      }
    };
  });
}

// ========== SSE 连接（主要实时通道） ==========

async function connectSSE(): Promise<boolean> {
  return new Promise(resolve => {
    const token = getAuthToken();
    if (shouldSkipStrategy('sse', token)) return resolve(false);

    const globalKey = `im-${getSessionId()}`;
    const existing = globalSSEConnections.get(globalKey);
    if (existing && existing.readyState !== EventSource.CLOSED) {
      imWsLog('[IM SSE] 复用已有 SSE 连接');
      currentStrategy.value = 'sse';
      handleConnectionOpen();
      return resolve(true);
    }

    if (globalSSEConnections.size >= MAX_SSE_PER_TAB) {
      for (const [, conn] of globalSSEConnections) {
        if (conn.readyState !== EventSource.CLOSED) {
          currentStrategy.value = 'sse';
          handleConnectionOpen();
          return resolve(true);
        }
      }
      sseFailureCount++;
      setStrategyCooldown('sse', 300000);
      return resolve(false);
    }

    if (eventSource) {
      try {
        eventSource.close();
      } catch {}
      globalSSEConnections.delete(globalKey);
    }

    try {
      const sseUrl = getSseUrl();
      eventSource = new EventSource(sseUrl, { withCredentials: true });
      globalSSEConnections.set(globalKey, eventSource);

      const timeout = setTimeout(() => {
        imWsWarn('[IM SSE] SSE 连接超时');
        try {
          eventSource?.close();
        } catch {}
        sseFailureCount++;
        checkSseFailureThreshold();
        resolve(false);
      }, 10000);

      eventSource.onopen = () => {
        clearTimeout(timeout);
        sseFailureCount = 0;
        currentStrategy.value = 'sse';
        handleConnectionOpen();
        resolve(true);
      };

      eventSource.onmessage = event => {
        try {
          const data = JSON.parse(event.data);
          handleMessage(data);
        } catch (e) {
          console.error('[IM SSE] 消息解析失败:', e);
        }
      };

      eventSource.onerror = error => {
        sseFailureCount++;
        globalSSEConnections.delete(globalKey);
        setStrategyCooldown('sse', 120000);
        checkSseFailureThreshold();
        notifyConnectionError('sse', 'SSE 连接失败');
        try {
          eventSource?.close();
        } catch {}
        eventSource = null;
        handleConnectionClose();
        resolve(false);
      };
    } catch {
      sseFailureCount++;
      checkSseFailureThreshold();
      resolve(false);
    }
  });
}

// ========== 策略尝试 ==========

async function tryStrategy(strategy: ConnectionStrategy): Promise<boolean> {
  imWsLog(`[IM WS] 尝试策略: ${strategy} (网络质量: ${networkQuality})`);
  currentStrategy.value = strategy;
  const maxAttempts = getMaxAttemptsForNetworkQuality();

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (backendNotAvailable) return false;

    try {
      let success = false;

      switch (strategy) {
        case 'webtransport':
          success = await connectWebTransport();
          break;
        case 'websocket':
          success = await connectWebSocket();
          break;
        case 'sse':
          success = await connectSSE();
          break;
        case 'long-polling':
          success = connectLongPolling();
          break;
        case 'polling':
          success = connectPolling();
          break;
      }

      if (success) {
        consecutiveFailures = 0;
        lastSuccessTime = Date.now();
        updateNetworkQuality('success');
        strategyStickiness = 3;
        return true;
      }
    } catch (error) {
      consecutiveFailures++;
      updateNetworkQuality('failure');
    }

    if (backendNotAvailable) return false;
    if (attempt < maxAttempts - 1) {
      await sleep(getRetryDelayForNetworkQuality());
    }
  }

  updateNetworkQuality('failure');
  return false;
}

// ========== 后端不可用检测 ==========

function disableAllStrategies(reason: string) {
  if (backendNotAvailable) return;
  backendNotAvailable = true;
  imWsWarn(`[IM WS] ${reason}，已禁用所有实时通信`);

  if (eventSource) {
    try {
      eventSource.close();
    } catch {}
    eventSource = null;
  }
  if (ws) {
    try {
      ws.close();
    } catch {}
    ws = null;
  }
  if (wt) {
    try {
      wt.close();
    } catch {}
    wt = null;
  }
  wtWriter = null;
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }

  isConnected = false;
  isConnecting = false;
  isPollingActive = false;
  notifyConnectionChange(false);
  startBackendRecoveryCheck();
}

function startBackendRecoveryCheck() {
  if (backendRecoveryTimer) clearInterval(backendRecoveryTimer);
  imWsLog('[IM WS] 启动后端恢复检测，每30秒检查一次');
  backendRecoveryTimer = setInterval(checkBackendRecovery, BACKEND_RECOVERY_CHECK_INTERVAL);
}

async function checkBackendRecovery() {
  if (!backendNotAvailable) return;
  try {
    const res = await fetch(getPollingUrl(), { signal: AbortSignal.timeout(5000) });
    if (res.status !== 404) {
      recoverBackendConnection();
    }
  } catch {}
}

function recoverBackendConnection() {
  imWsLog('[IM WS] 后端服务已恢复，重新启用实时通信');
  backendNotAvailable = false;
  reconnectAttempts = 0;
  sseFailureCount = 0;
  consecutiveFailures = 0;
  if (backendRecoveryTimer) {
    clearInterval(backendRecoveryTimer);
    backendRecoveryTimer = null;
  }
  disconnect();
  currentStrategy.value = 'websocket';
  setTimeout(() => connect(), 1000);
}

// ========== 主连接入口 ==========

export async function connect() {
  // 多 Tab：仅 Leader 持有实时连接
  if (isImTabLeadershipStarted() && !isImTabLeader()) {
    imWsLog('[IM WS] 当前为 Follower Tab，跳过 connect');
    return;
  }

  if (isConnecting || isConnected) return;
  if (backendNotAvailable) return;

  // 节流：3秒内不重复调用
  const now = Date.now();
  if (lastConnectTime && now - lastConnectTime < 3000) {
    imWsLog('[IM WS] connect 调用过于频繁，忽略');
    return;
  }
  lastConnectTime = now;

  // 启用页面可见性检测
  setupVisibilityBasedReconnect();

  disconnect();
  isConnecting = true;

  const strategies = getOptimizedStrategies();

  for (let i = 0; i < strategies.length; i++) {
    if (backendNotAvailable) break;
    currentStrategy.value = strategies[i];
    if (await tryStrategy(strategies[i])) {
      imWsLog(`[IM WS] 策略 ${strategies[i]} 连接成功`);
      return;
    }
    if (i < strategies.length - 1) {
      await sleep(Math.max(2000, getRetryDelayForNetworkQuality()));
    }
  }

  isConnecting = false;
  imWsWarn('[IM WS] 所有策略失败，进入恢复检测与重连调度');
  handleConnectionFailure();
  scheduleReconnect();
}

// ========== 断开连接 ==========

export function disconnect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (backendRecoveryTimer) {
    clearInterval(backendRecoveryTimer);
    backendRecoveryTimer = null;
  }
  stopHeartbeat();

  // 20260526-修复：移除 visibilitychange 监听器
  if (visibilityChangeHandler && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', visibilityChangeHandler);
    visibilityChangeHandler = null;
  }

  if (ws) {
    ws.close(1000, 'Manual disconnect');
    ws = null;
  }
  if (wt) {
    try {
      wt.close();
    } catch {}
    wt = null;
  }
  wtWriter = null;
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  isPollingActive = false;

  isConnected = false;
  isConnecting = false;
  isPollingActive = false;
  notifyConnectionChange(false);
}

// ========== 发送消息 ==========

function sendRaw(data: string) {
  if (currentStrategy.value === 'webtransport') {
    void sendViaWebTransport(data);
    return;
  }
  if (currentStrategy.value === 'websocket' && ws && ws.readyState === WebSocket.OPEN) {
    ws.send(data);
  }
}

export function send(data: any) {
  const payload = typeof data === 'string' ? data : JSON.stringify(data);

  if (isConnected) {
    if (currentStrategy.value === 'webtransport') {
      void sendViaWebTransport(payload).then(ok => {
        if (!ok) enqueuePending(data);
      });
      return;
    }
    if (currentStrategy.value === 'websocket' && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
      return;
    }
    // SSE/轮询模式下走 HTTP 发送，保证降级场景可发消息
    if (
      currentStrategy.value === 'sse' ||
      currentStrategy.value === 'long-polling' ||
      currentStrategy.value === 'polling'
    ) {
      // 降级通道走统一 request（Authorization + 基址），禁止裸 fetch /dev-api
      const body =
        typeof payload === 'string'
          ? (() => {
              try {
                return JSON.parse(payload);
              } catch {
                return data;
              }
            })()
          : data;
      request({
        url: '/fe/im/message/send',
        method: 'post',
        data: body
      }).catch((err: unknown) => {
        enqueuePending(data);
        imWsError('[IM WS] 降级通道发送失败，消息已缓存:', err);
      });
      return;
    }
  }

  // 未连接：内存队列 + IndexedDB outbox，重连后 flush
  enqueuePending(data);
}

export function sendChatMessage(params: {
  toUserId: string;
  type: 'friend' | 'group';
  content: string;
  contentType: string;
  createTime: number;
  replyInfo?: any;
}) {
  const userId = getSessionId();
  const data = {
    content: params.content,
    contentType: params.contentType,
    createTime: params.createTime,
    type: params.type,
    replyInfo: params.replyInfo,
    data: {
      mine: {
        cid: `temp_${params.createTime}`,
        id: userId,
        ming: 'true',
        username: localStorage.getItem('USER_NAME') || localStorage.getItem('user_name') || '',
        avatar: localStorage.getItem('USER_PHOTO') || localStorage.getItem('user_avatar') || '',
        content: params.content
      },
      to: {
        id: params.toUserId,
        type: params.type
      }
    }
  };
}

export function sendReadReceipt(toUserId: string, endCid: string) {
  const userId = getSessionId();
  send({
    type: 'msg_state',
    data: {
      fromid: toUserId,
      id: toUserId,
      end_cid: endCid,
      touserid: userId,
      type: 'msg_state'
    }
  });
}

// ========== 重连调度（快速退避 + 页面可见性感知）==========

function scheduleReconnect() {
  if (isImTabLeadershipStarted() && !isImTabLeader()) {
    imWsLog('[IM WS] Follower Tab，跳过重连调度');
    return;
  }
  if (reconnectTimer || backendNotAvailable || isConnected || isConnecting) return;

  // 熔断：10秒内超过5次则暂停30秒
  if (!failWindow.start) failWindow = { start: Date.now(), count: 0 };
  if (Date.now() - failWindow.start > 10000) {
    failWindow = { start: Date.now(), count: 0 };
  }
  failWindow.count++;

  if (failWindow.count > 5) {
    imWsWarn('[IM WS] 10秒内失败超过5次，暂停30秒后重试');
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      failWindow = { start: Date.now(), count: 0 };
      reconnectAttempts = 0;
      if (!backendNotAvailable) connect();
    }, 30000);
    return;
  }

  if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
    imWsError('[IM WS] 达到最大重连次数，停止自动重连');
    disableAllStrategies(`重连次数耗尽 (${MAX_RECONNECT_ATTEMPTS}次)`);
    return;
  }

  // 使用快速退避延迟
  const delay = getReconnectInterval();
  reconnectAttempts++;
  imWsLog(`[IM WS] ${delay / 1000}秒后重连 (第${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}次)`);

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (!backendNotAvailable) connect();
  }, delay);
}

// ========== 状态查询 ==========

export async function isActive(): Promise<boolean> {
  if (currentStrategy.value === 'websocket') {
    return isConnected && ws !== null && ws.readyState === WebSocket.OPEN;
  }
  return isConnected;
}

/** 手动触发重连（用户可调用） */
export async function reconnect(): Promise<void> {
  imWsLog('[IM WS] 手动触发重连...');
  backendNotAvailable = false;
  reconnectAttempts = 0;
  currentStrategy.value = 'websocket';
  await connect();
}

export function getConnectionStats() {
  return {
    connected: isConnected,
    connecting: isConnecting,
    strategy: currentStrategy.value,
    networkQuality,
    reconnectAttempts,
    maxAttempts: MAX_RECONNECT_ATTEMPTS,
    backendAvailable: !backendNotAvailable,
    queuedMessages: messageQueue.length,
    sseConnections: globalSSEConnections.size
  };
}

// ========== 强制切换策略 ==========

export function switchStrategy(strategy: ConnectionStrategy) {
  disconnect();
  reconnectAttempts = 0;
  lastConnectTime = 0;
  currentStrategy.value = strategy;
  void connect();
}

// ========== 多 Tab 领导权 ==========

let tabLeadershipWired = false;

/**
 * 启动多 Tab Leader Election（幂等）。
 * Leader：建连；Follower：断连并接收 BroadcastChannel 转发。
 */
export function ensureImTabLeadership() {
  if (tabLeadershipWired) return;
  tabLeadershipWired = true;

  startImTabLeadership({
    onBecomeLeader: () => {
      imWsLog('[IM WS] 本 Tab 成为 Leader，建立实时连接');
      lastConnectTime = 0;
      void connect();
    },
    onBecomeFollower: () => {
      imWsLog('[IM WS] 本 Tab 降为 Follower，释放实时连接');
      disconnect();
    },
    onRelayMessage: payload => {
      handleMessage(payload);
    }
  });
}

/** Follower 调试/测试用：手动注入一条实时消息 */
export function applyRealtimeMessage(data: unknown) {
  handleMessage(data);
}

// ========== 通知权限 ==========

export function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

// ========== 工具函数 ==========

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ========== 导出 ==========

export default {
  connect,
  disconnect,
  send,
  sendChatMessage,
  sendReadReceipt,
  isActive,
  reconnect,
  checkBackendAvailable,
  addConnectionListener,
  removeConnectionListener,
  requestNotificationPermission,
  getCurrentStrategy,
  getNetworkQuality,
  switchStrategy,
  getConnectionStats,
  openImChatPage
};
