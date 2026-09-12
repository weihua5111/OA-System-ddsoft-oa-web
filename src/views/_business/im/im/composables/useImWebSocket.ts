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
import { request } from '@/service/request';
import { getOfflineMessages } from '@/service/api/im-message';
import { getToken } from '@/store/modules/auth/shared';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import {
  IM_DEFAULT_STRATEGIES,
  type ImConnectionStrategy,
  type ImNetworkQuality,
  applySseFailureThreshold,
  computeNetworkQuality,
  maxAttemptsForQuality,
  orderStrategies,
  retryDelayForQuality,
  shouldSkipStrategy as shouldSkipStrategyPure
} from '@/views/_business/im/im/utils/im-connection-strategy';
import {
  buildImLongPollingUrl,
  buildImPollingUrl,
  buildImSseUrl,
  buildImWebSocketUrl,
  getImAuthToken,
  getImSessionUserId
} from '@/views/_business/im/im/utils/im-connection-urls';
import { outboxDelete, outboxIdOf, outboxList, outboxPut } from '@/views/_business/im/im/utils/im-outbox';
import { openImChatPage } from '@/views/_business/im/im/utils/im-open-chat';
import { dispatchRealtimePayload, isHeartbeatMessage } from '@/views/_business/im/im/utils/im-realtime-ingest';
import {
  getImTabLeadershipStats,
  isImForceSelfConnect,
  isImTabLeader,
  isImTabLeadershipStarted,
  relayImMessageToFollowers,
  startImTabLeadership
} from '@/views/_business/im/im/utils/im-tab-leader';

export { openImChatPage };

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
export type ConnectionStrategy = ImConnectionStrategy;

/** 网络质量 */
export type NetworkQuality = ImNetworkQuality;

/** 当前策略 */
const currentStrategy = ref<ConnectionStrategy>('websocket');

/** 策略列表：可选 WT → WebSocket → SSE → Long-Polling → Polling */
const STRATEGIES: ConnectionStrategy[] = [...IM_DEFAULT_STRATEGIES];

function webTransportConfigured(): boolean {
  const url = import.meta.env.VITE_IM_WEBTRANSPORT_URL as string | undefined;
  return Boolean(url && url.trim() && typeof globalThis !== 'undefined' && 'WebTransport' in globalThis);
}

/** WebSocket 实例 */
let ws: WebSocket | null = null;

/** WebTransport 实例（QUIC，可选） */
let wt: any = null;
let wtWriter: WritableStreamDefaultWriter<Uint8Array> | null = null;

/** Polling 定时器 */
let pollingTimer: ReturnType<typeof setInterval> | null = null;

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
  networkQuality = computeNetworkQuality({
    result,
    consecutiveFailures,
    timeSinceLastSuccessMs: Date.now() - lastSuccessTime
  });
}

function getMaxAttemptsForNetworkQuality(): number {
  return maxAttemptsForQuality(networkQuality, currentStrategy.value);
}

function getRetryDelayForNetworkQuality(): number {
  return retryDelayForQuality(networkQuality);
}

function setStrategyCooldown(strategy: string, durationMs: number) {
  if (!strategy || !durationMs) return;
  strategyCooldowns[strategy] = Date.now() + durationMs;
}

function shouldSkipStrategy(strategy: string, token: string): boolean {
  const r = shouldSkipStrategyPure({
    strategy,
    cooldowns: strategyCooldowns,
    lastErrorStatus,
    token
  });
  if (r.setCooldownMs) setStrategyCooldown(strategy, r.setCooldownMs);
  if (r.skip) imWsLog(`[IM WS] ${strategy} 策略跳过`);
  return r.skip;
}

function checkSseFailureThreshold() {
  const hit = applySseFailureThreshold({ sseFailureCount });
  if (hit) {
    setStrategyCooldown('sse', hit.cooldownMs);
    imWsWarn(`[IM WS] SSE 连续失败 ${sseFailureCount} 次，进入冷却`);
    if (hit.resetCount) sseFailureCount = 0;
  }
}

/** 获取优化的策略顺序（网络质量 + 策略粘性；有 WT 配置时优先） */
function getOptimizedStrategies(): ConnectionStrategy[] {
  const ordered = orderStrategies({
    base: [...STRATEGIES],
    preferWebTransport: webTransportConfigured(),
    stickyStrategy: currentStrategy.value,
    stickinessLeft: strategyStickiness
  });
  strategyStickiness = ordered.nextStickiness;
  return ordered.strategies;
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

export function getCurrentStrategy(): ConnectionStrategy {
  return currentStrategy.value;
}

export function getNetworkQuality(): NetworkQuality {
  return networkQuality;
}

// ========== URL 解析（im-connection-urls） ==========

function getAuthToken(): string {
  return getImAuthToken();
}

function getSessionId(): string {
  return getImSessionUserId({ log: imWsLog, warn: imWsWarn });
}

function getWebSocketUrl(): string {
  return buildImWebSocketUrl({ log: imWsLog, warn: imWsWarn });
}

function getPollingUrl(): string {
  return buildImPollingUrl();
}

function getLongPollingUrl(): string {
  return buildImLongPollingUrl();
}

function getSseUrl(): string {
  return buildImSseUrl();
}

// ========== 消息处理 ==========

function handleMessage(data: any) {
  if (isAppUnmounted()) return;
  if (isHeartbeatMessage(data)) return;

  const handled = dispatchRealtimePayload(data, {
    currentUserId: getSessionId(),
    isAppUnmounted: isAppUnmounted()
  });

  // occupy_user：连接被占用 / 发送异常 → 断连重连（侧效应留在连接层）
  if (!handled && data?.type === 'occupy_user' && data.content === '消息发送异常，连接已断开') {
    notifyConnectionChange(false);
    disconnect();
    scheduleReconnect();
  }

  if (isImTabLeader()) {
    relayImMessageToFollowers(data);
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
  outboxPut(msg);
}

function markPendingSent(msg: any) {
  outboxDelete(outboxIdOf(msg));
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
  flushMessageQueue();
  // 重连成功后补拉最近会话，填补离线期间漏消息
  useSystemDesignStore()
    .catchUpAfterReconnect(5)
    .catch((e: unknown) => imWsWarn('[IM WS] 重连补拉失败:', e));
  // P0-2: 拉取离线消息
  fetchOfflineMessages();
  startSmartHeartbeat();
}

/**
 * P0-2: 拉取离线消息
 * 增强类型安全和错误处理
 */
async function fetchOfflineMessages() {
  try {
    const offlineMessages = await getOfflineMessages();
    if (offlineMessages && offlineMessages.length > 0) {
      imWsLog('[IM WS] 拉取到离线消息:', offlineMessages.length, '条');
      const systemDesignStore = useSystemDesignStore();
      const userId = getSessionId();
      let successCount = 0;
      let failCount = 0;

      offlineMessages.forEach(envelope => {
        try {
          // 类型安全检查
          if (!envelope.msgId) {
            imWsWarn('[IM WS] 离线消息缺少msgId: envelope=', envelope);
            failCount += 1;
            return;
          }

          // 将离线消息转换为实时消息格式，添加类型默认值
          const msgData = {
            type: envelope.type || 'friend',
            id: envelope.msgId,
            cid: envelope.msgId,
            content: envelope.content || '',
            fromid: envelope.fromUserId || '',
            fromname: envelope.fromUsername || '',
            fromavatar: envelope.fromUserPhoto || '',
            toid: envelope.toUserId || '',
            userid: userId,
            timestamp: envelope.timestamp ? Number(envelope.timestamp) : Date.now(),
            contentType: envelope.contentType || 'TEXT',
            // 添加可能的扩展字段
            msgId: envelope.msgId,
            toUserId: envelope.toUserId,
            fromUserId: envelope.fromUserId,
            fromUsername: envelope.fromUsername,
            fromUserPhoto: envelope.fromUserPhoto
          };

          // 模拟实时消息处理
          handleMessage(msgData);
          successCount += 1;
        } catch (e) {
          imWsWarn('[IM WS] 处理离线消息失败: envelope=', envelope, 'error=', e);
          failCount++;
        }
      });

      imWsLog('[IM WS] 离线消息处理完成: success=', successCount, 'fail=', failCount);
    } else {
      imWsLog('[IM WS] 无离线消息');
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
      retryCount += 1;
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
        consecutiveFailures += 1;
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
    } catch (_error: any) {
      consecutiveFailures += 1;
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
    runLongPolling();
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
    runPolling();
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
      pumpWtReadable(stream.readable);
    } catch (e) {
      imWsWarn('[IM WT] 双向流创建失败，仍尝试收包:', e);
    }

    pumpWtIncomingUni(transport);
    pumpWtIncomingBidi(transport);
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
        if (!text) {
          // 跳过空行
        } else {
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
      if (stream) {
        pumpWtReadable(stream);
      }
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
      if (stream?.readable) {
        pumpWtReadable(stream.readable);
      }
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
      sseFailureCount += 1;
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
        sseFailureCount += 1;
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
        sseFailureCount += 1;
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
      sseFailureCount += 1;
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

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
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
        default:
          success = false;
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
  // 多 Tab：仅 Leader 持有实时连接（imForceSelfConnect=1 时关键页可自连）
  if (isImTabLeadershipStarted() && !isImTabLeader() && !isImForceSelfConnect()) {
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

  for (let i = 0; i < strategies.length; i += 1) {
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
    sendViaWebTransport(data);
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
      sendViaWebTransport(payload).then(ok => {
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
  if (isImTabLeadershipStarted() && !isImTabLeader() && !isImForceSelfConnect()) {
    imWsLog('[IM WS] Follower Tab，跳过重连调度');
    return;
  }
  if (reconnectTimer || backendNotAvailable || isConnected || isConnecting) return;

  // 熔断：10秒内超过5次则暂停30秒
  if (!failWindow.start) failWindow = { start: Date.now(), count: 0 };
  if (Date.now() - failWindow.start > 10000) {
    failWindow = { start: Date.now(), count: 0 };
  }
  failWindow.count += 1;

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
  reconnectAttempts += 1;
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
    sseConnections: globalSSEConnections.size,
    tabLeadership: getImTabLeadershipStats()
  };
}

// ========== 强制切换策略 ==========

export function switchStrategy(strategy: ConnectionStrategy) {
  disconnect();
  reconnectAttempts = 0;
  lastConnectTime = 0;
  currentStrategy.value = strategy;
  connect();
}

// ========== 多 Tab 领导权 ==========

let tabLeadershipWired = false;

/**
 * 启动多 Tab Leader Election（幂等）。
 * Leader：建连；Follower：断连并接收 BroadcastChannel 转发。
 * `imForceSelfConnect=1` 时降为 Follower 仍保持本 Tab 连接（关键页）。
 */
export function ensureImTabLeadership() {
  if (tabLeadershipWired) return;
  tabLeadershipWired = true;

  startImTabLeadership({
    onBecomeLeader: () => {
      imWsLog('[IM WS] 本 Tab 成为 Leader，建立实时连接');
      lastConnectTime = 0;
      connect();
    },
    onBecomeFollower: () => {
      if (isImForceSelfConnect()) {
        imWsWarn('[IM WS] 降为 Follower，但 imForceSelfConnect=1，保持本 Tab 连接');
        return;
      }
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
