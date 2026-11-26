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
import { getOfflineMessages, sendMessageBody } from '@/service/api/im-message';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { pauseGlobalSse, resumeGlobalSse } from '@/utils/sse';
import {
  IM_DEFAULT_STRATEGIES,
  type ImConnectionStrategy,
  type ImNetworkQuality
} from '@/views/_business/im/im/utils/im-connection-strategy';
import { ImStrategyRuntime } from '@/views/_business/im/im/utils/im-strategy-runtime';
import {
  buildImLongPollingUrl,
  buildImPollingUrl,
  buildImSseUrl,
  buildImWebSocketUrl,
  ensureImConnectionTicket,
  getImAuthToken,
  getImSessionUserId
} from '@/views/_business/im/im/utils/im-connection-urls';
import { buildConnectionStats } from '@/views/_business/im/im/utils/im-connection-stats';
import { enqueuePendingMessage, markPendingMessageSent } from '@/views/_business/im/im/utils/im-outbox';
import { createThrottledNotifier } from '@/views/_business/im/im/utils/im-async';
import { createImHeartbeat } from '@/views/_business/im/im/utils/im-heartbeat';
import {
  type ImTransportHandlesRef,
  createImTransportConnectors
} from '@/views/_business/im/im/utils/im-transport-connectors';
import { decideReconnectSchedule } from '@/views/_business/im/im/utils/im-reconnect-scheduler';
import { createBackendRecoveryChecker } from '@/views/_business/im/im/utils/im-backend-recovery';
import { probeImBackendAvailable } from '@/views/_business/im/im/utils/im-backend-probe';
import { createImConnectionListeners } from '@/views/_business/im/im/utils/im-connection-listeners';
import { bindVisibilityBackendRecover } from '@/views/_business/im/im/utils/im-visibility-recover';
import { imWsError, imWsLog, imWsWarn } from '@/views/_business/im/im/utils/im-ws-debug';
import { ingestOfflineEnvelopes } from '@/views/_business/im/im/utils/im-offline-ingest';
import { flushImOutbox } from '@/views/_business/im/im/utils/im-outbox-flush';
import { buildReadReceiptPayload, dispatchImSend, sendImRaw } from '@/views/_business/im/im/utils/im-send-channel';
import { cleanupInactiveTransports, closeAllTransports } from '@/views/_business/im/im/utils/im-transport-cleanup';
import { runImConnectCycle, tryImStrategy } from '@/views/_business/im/im/utils/im-connect-orchestrator';
import { openImChatPage } from '@/views/_business/im/im/utils/im-open-chat';
import { dispatchRealtimePayload, isHeartbeatMessage } from '@/views/_business/im/im/utils/im-realtime-ingest';
import {
  getImTabLeadershipStats,
  hasLiveLeader,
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

/** 智能心跳控制器 */
const imHeartbeat = createImHeartbeat();

/** 重连定时器 */
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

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

/** Polling 最后请求时间戳 */
let lastPollingTimestamp = 0;

/** 连接状态监听 */
const connectionListeners = createImConnectionListeners({
  isUnmounted: () => isAppUnmounted(),
  getStrategy: () => currentStrategy.value,
  onStoreConnected: connected => useSystemDesignStore().setWebsockState(connected)
});

/** 网络质量 / 冷却 / 粘性 / SSE 失败（可测运行时） */
const strategyRt = new ImStrategyRuntime();

/** 连续失败次数 */
let consecutiveFailures = 0;

/** 上次成功时间 */
let lastSuccessTime = Date.now();

/** 每策略失败计数 */
const strategyFailureCounts: Record<string, number> = {};

/** SSE 全局连接表（同一标签页防止重复连接） */
const globalSSEConnections = new Map<string, EventSource>();

/** 当前轮询循环的中止器（切策略/断连时立刻释放在飞的长轮询 HTTP 连接） */
let pollLoopAbort: (() => void) | null = null;

/** 关闭并清空连接表里所有 IM SSE（含句柄失联的条目），保证切走后不残留 HTTP 长连接 */
function closeAllSseConnections() {
  for (const conn of globalSSEConnections.values()) {
    try {
      conn.close();
    } catch {
      /* ignore */
    }
  }
  globalSSEConnections.clear();
}

/** 后端不可用标记 */
let backendNotAvailable = false;

/** 后端恢复探测（probe poll URL） */
const backendRecovery = createBackendRecoveryChecker({
  isDown: () => backendNotAvailable,
  getProbeUrl: () => getPollingUrl(),
  onRecovered: () => recoverBackendConnection(),
  log: (...a) => imWsLog(...a)
});

/** 页面可见恢复绑定 */
const visibilityRecover = bindVisibilityBackendRecover({
  isBackendDown: () => backendNotAvailable,
  probe: () => checkBackendAvailable(),
  onRecovered: () => recoverBackendConnection(),
  log: (...a) => imWsLog(...a)
});

/** 全局错误提醒节流（所有策略共享，5分钟最多提醒一次） */
const notifyConnectionErrorThrottled = createThrottledNotifier(300000);

/** 消息队列（连接断开时缓存） */
const messageQueue: any[] = [];

/** 连接请求节流（防止短时间内多次调用 connect） */
let lastConnectTime = 0;

/** 短时间失败熔断窗口 */
let failWindow = { start: 0, count: 0 };

/** 传输句柄代理（connectors 与模块变量双向同步） */
const transportHandles: ImTransportHandlesRef = {
  get ws() {
    return ws;
  },
  set ws(v) {
    ws = v;
  },
  get wt() {
    return wt;
  },
  set wt(v) {
    wt = v;
  },
  get wtWriter() {
    return wtWriter;
  },
  set wtWriter(v) {
    wtWriter = v;
  },
  get eventSource() {
    return eventSource;
  },
  set eventSource(v) {
    eventSource = v;
  },
  get isConnected() {
    return isConnected;
  },
  set isConnected(v) {
    isConnected = v;
  },
  get isPollingActive() {
    return isPollingActive;
  },
  set isPollingActive(v) {
    isPollingActive = v;
  },
  get lastPollingTimestamp() {
    return lastPollingTimestamp;
  },
  set lastPollingTimestamp(v) {
    lastPollingTimestamp = v;
  },
  get strategyFailureCounts() {
    return strategyFailureCounts;
  },
  set strategyFailureCounts(_v) {
    /* shared object — mutations in place */
  }
};

// ========== 网络质量 ==========

/** 后端可用性快速检测（带 Authorization） */
export async function checkBackendAvailable(): Promise<boolean> {
  return probeImBackendAvailable();
}

function setupVisibilityBasedReconnect() {
  visibilityRecover.attach();
}

function updateNetworkQuality(result: 'success' | 'failure') {
  strategyRt.updateQuality(result, consecutiveFailures, lastSuccessTime);
}

function getMaxAttemptsForNetworkQuality(): number {
  return strategyRt.maxAttempts(currentStrategy.value);
}

function getRetryDelayForNetworkQuality(): number {
  return strategyRt.retryDelay();
}

function setStrategyCooldown(strategy: string, durationMs: number) {
  strategyRt.setCooldown(strategy, durationMs);
}

function shouldSkipStrategy(strategy: string, token: string): boolean {
  return strategyRt.shouldSkip(strategy, token, undefined, { log: imWsLog });
}

function checkSseFailureThreshold() {
  strategyRt.checkSseFailureThreshold({ warn: imWsWarn });
}

/** 获取优化的策略顺序（网络质量 + 策略粘性；有 WT 配置时优先） */
function getOptimizedStrategies(): ConnectionStrategy[] {
  return strategyRt.optimizeOrder({
    base: [...STRATEGIES],
    preferWebTransport: webTransportConfigured(),
    stickyStrategy: currentStrategy.value
  });
}

/** 节流错误提醒（所有策略共享 5 分钟节流） */
function notifyConnectionError(strategy: string, message: string) {
  notifyConnectionErrorThrottled(Date.now(), () => {
    imWsWarn(`[IM WS] ${strategy}: ${message}，已自动切换策略（下次提醒5分钟后）`);
  });
}

// ========== 连接状态监听 ==========

export function addConnectionListener(listener: Parameters<typeof connectionListeners.add>[0]) {
  connectionListeners.add(listener);
}

export function removeConnectionListener(listener: Parameters<typeof connectionListeners.add>[0]) {
  connectionListeners.remove(listener);
}

function notifyConnectionChange(connected: boolean, strategy?: ConnectionStrategy) {
  connectionListeners.notify(connected, strategy);
}

export function getCurrentStrategy(): ConnectionStrategy {
  return currentStrategy.value;
}

export function getNetworkQuality(): NetworkQuality {
  return strategyRt.quality;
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

function startSmartHeartbeat() {
  imHeartbeat.start({
    isConnected: () => isConnected,
    shouldSkipTick: () => currentStrategy.value === 'sse',
    send: () => {
      sendRaw('heartCheck');
      // 非 WS 通道也续期设备在线窗口
      if (currentStrategy.value !== 'websocket') {
        void heartbeatCurrentDevice();
      }
    },
    onVisibilityChange: visible => {
      imWsLog(`[IM WS] 页面可见性变化: ${visible ? '可见' : '不可见'}`);
    }
  });
}

async function heartbeatCurrentDevice() {
  try {
    const { heartbeatImDevice } = await import('@/service/api/im-status');
    const { getOrCreateImTabInstanceId } = await import('@/utils/websocket');
    await heartbeatImDevice(getOrCreateImTabInstanceId());
  } catch {
    /* ignore */
  }
}

function stopHeartbeat() {
  imHeartbeat.stop();
}

// ========== 消息队列（内存 + IndexedDB outbox） ==========

function enqueuePending(msg: any) {
  enqueuePendingMessage(messageQueue, msg);
}

function markPendingSent(msg: any) {
  markPendingMessageSent(msg);
}

/**
 * 重连后刷发出站队列：内存优先，为空则从 IndexedDB 恢复。
 */
async function flushMessageQueue() {
  await flushImOutbox({
    queue: messageQueue,
    strategy: currentStrategy.value,
    isWebSocketOpen: () => Boolean(ws && ws.readyState === WebSocket.OPEN),
    sendRaw,
    sendHttp: msg => sendMessageBody(msg),
    markSent: markPendingSent,
    requeue: enqueuePending,
    log: (...a) => imWsLog(...a),
    error: (...a) => imWsError(...a)
  });
}

function snapshotTransports() {
  return {
    ws,
    wt,
    wtWriter,
    eventSource,
    pollingTimer,
    isPollingActive
  };
}

function applyTransports(next: ReturnType<typeof snapshotTransports>) {
  ws = next.ws;
  wt = next.wt as typeof wt;
  wtWriter = (next.wtWriter as typeof wtWriter) ?? null;
  eventSource = next.eventSource;
  pollingTimer = next.pollingTimer;
  isPollingActive = next.isPollingActive;
}

// ========== 连接状态更新 ==========

function cleanupInactiveConnections(activeStrategy: ConnectionStrategy) {
  applyTransports(cleanupInactiveTransports(activeStrategy, snapshotTransports()));
  // 20261127-chenweihua：句柄之外，连接表里可能还挂着复用路径登记的 EventSource，
  // 只清句柄会漏关它们（EventSource 原生自动重连，漏一条就常驻占一条 HTTP 连接）。
  if (activeStrategy !== 'sse') {
    closeAllSseConnections();
  }
  // 立刻中止在飞的轮询 fetch：长轮询一次挂 30 秒，不中止的话切到 WS 后
  // 旧请求仍占着 HTTP 连接直到超时，重连风暴期间会叠加占满连接池。
  pollLoopAbort?.();
  pollLoopAbort = null;
}

function handleConnectionOpen() {
  isConnected = true;
  isConnecting = false;
  consecutiveFailures = 0;
  lastSuccessTime = Date.now();
  strategyRt.setStrategyErrorStatus(currentStrategy.value, null);

  // 20261127-chenweihua：每标签页 ≤1 条 HTTP 长连接。IM 用 SSE/长轮询（常驻占 HTTP 连接）
  // 期间暂停全局 /api/sse；WS/WT 不占 HTTP 连接池、普通轮询是短请求，全局 SSE 照常。
  if (currentStrategy.value === 'sse' || currentStrategy.value === 'long-polling') {
    pauseGlobalSse();
  } else {
    resumeGlobalSse();
  }

  // 只有「首选通道」才给粘性。降级通道（long-polling / polling）一旦也给粘性，
  // 会形成永久锁定：orderStrategies 会把当前策略 unshift 到队首，每次成功又在这里
  // 重置回 3 → WebSocket 永远排在其后、拿不到调度机会。
  // 降级通道置 0，让每轮重连都从首选通道重新探测。
  const isDegradedChannel = currentStrategy.value === 'long-polling' || currentStrategy.value === 'polling';
  strategyRt.stickiness = isDegradedChannel ? 0 : 3;

  updateNetworkQuality('success');
  notifyConnectionChange(true);
  flushMessageQueue();
  // 任意通道建连后登记设备（覆盖 WS/SSE/WT/轮询）
  void registerCurrentDevice();
  // 重连成功后补拉最近会话，填补离线期间漏消息
  useSystemDesignStore()
    .catchUpAfterReconnect(5)
    .catch((e: unknown) => imWsWarn('[IM WS] 重连补拉失败:', e));
  // P0-2: 拉取离线消息
  fetchOfflineMessages();
  startSmartHeartbeat();
}

async function registerCurrentDevice() {
  try {
    const { registerImDevice, detectImDeviceType } = await import('@/service/api/im-status');
    const { getOrCreateImTabInstanceId } = await import('@/utils/websocket');
    await registerImDevice({
      deviceId: getOrCreateImTabInstanceId(),
      deviceType: detectImDeviceType()
    });
  } catch (e) {
    imWsWarn('[IM] 设备登记失败:', e);
  }
}

/**
 * 离线消息补拉：进行中去重 + 失败短冷却。
 *
 * handleConnectionOpen 在**每次**通道打开时都会调一次，而后端 /offline 是 drainQueue
 * （破坏性排空：拉走后队列就空了）。通道抖动/重连风暴时，同一批消息会被反复拉，
 * 既没有新消息可 ingest，又把 /fe/im/message/offline 打到限流(429)。
 * 去重保证同一时刻最多一个在飞请求；冷却让刚成功/刚失败的一轮风暴里不再连发。
 */
let offlineFetchPromise: Promise<void> | null = null;
let offlineFetchBlockUntil = 0;
const OFFLINE_FETCH_COOLDOWN_MS = 5000;

async function fetchOfflineMessages() {
  // 已有补拉在飞：直接复用，不另起一次 drainQueue
  if (offlineFetchPromise) return offlineFetchPromise;
  // 冷却期内（刚拉过或刚失败）跳过：drainQueue 幂等无意义，只制造限流
  if (Date.now() < offlineFetchBlockUntil) return;

  offlineFetchPromise = (async () => {
    try {
      const offlineMessages = await getOfflineMessages();
      if (!offlineMessages?.length) {
        imWsLog('[IM WS] 无离线消息');
        return;
      }
      imWsLog('[IM WS] 拉取到离线消息:', offlineMessages.length, '条');
      const { success, fail } = ingestOfflineEnvelopes({
        envelopes: offlineMessages as Record<string, string>[],
        currentUserId: getSessionId(),
        onMessage: msg => handleMessage(msg),
        warn: (...a) => imWsWarn(...a)
      });
      imWsLog('[IM WS] 离线消息处理完成: success=', success, 'fail=', fail);
    } catch (e) {
      // 429 / 超时已是预期内的后端噪音：只记一行 IM 日志，不再抛出放大成用户可见错误
      imWsWarn('[IM WS] 拉取离线消息失败:', e);
    } finally {
      offlineFetchBlockUntil = Date.now() + OFFLINE_FETCH_COOLDOWN_MS;
    }
  })();

  try {
    await offlineFetchPromise;
  } finally {
    offlineFetchPromise = null;
  }
}

function handleConnectionClose() {
  isConnected = false;
  isPollingActive = false;
  isConnecting = false;
  notifyConnectionChange(false);
  stopHeartbeat();
  // 20261127-chenweihua：IM 通道已断，若之前为它暂停了全局 SSE 必须恢复，
  // 否则 IM 降级通道死掉后站内信推送也跟着永久停摆。
  resumeGlobalSse();
}

function handleConnectionFailure() {
  isConnected = false;
  isConnecting = false;
  isPollingActive = false;
  notifyConnectionChange(false);
  stopHeartbeat();
  // 20261127-chenweihua：所有策略都失败，IM 不再占任何通道，恢复全局 SSE
  resumeGlobalSse();

  // 失败后进入短暂冷却，避免通道抖动切换。
  // 冷却时长刻意保持很短（5s）：WS 建连失败往往是一次性抖动，
  // 之前与 shouldSkipStrategy 的 401/403 60s 冷却叠加，会把重试周期
  // 拉到分钟级，实时通道长时间无法恢复。
  setStrategyCooldown(currentStrategy.value, 5000);
}

// ========== 传输建连（WS / SSE / WT / Poll） ==========

const transportConnectors = createImTransportConnectors({
  handles: transportHandles,
  strategyRt,
  getStrategy: () => currentStrategy.value,
  setStrategy: s => {
    currentStrategy.value = s;
  },
  getAuthToken,
  getSessionId,
  getWebSocketUrl,
  getPollingUrl,
  getLongPollingUrl,
  getSseUrl,
  getWebTransportBaseUrl: () => import.meta.env.VITE_IM_WEBTRANSPORT_URL as string | undefined,
  globalSSEConnections,
  shouldSkipStrategy,
  setStrategyCooldown,
  checkSseFailureThreshold,
  cleanupInactive: cleanupInactiveConnections,
  registerPollAbort: abort => {
    pollLoopAbort = abort;
  },
  onOpen: () => handleConnectionOpen(),
  onClose: () => handleConnectionClose(),
  onMessage: data => handleMessage(data),
  notifyConnectionChange: connected => notifyConnectionChange(connected),
  scheduleReconnect: () => scheduleReconnect(),
  notifyConnectionError,
  log: (...a) => imWsLog(...a),
  warn: (...a) => imWsWarn(...a),
  error: (...a) => imWsError(...a)
});

function connectLongPolling(): boolean {
  return transportConnectors.connectLongPolling();
}

function connectPolling(): boolean {
  return transportConnectors.connectPolling();
}

async function connectWebTransport(): Promise<boolean> {
  return transportConnectors.connectWebTransport();
}

async function sendViaWebTransport(payload: string): Promise<boolean> {
  return transportConnectors.sendViaWebTransport(payload);
}

async function connectWebSocket(): Promise<boolean> {
  // 握手 URL 只能同步拼，票据要异步换，所以在这里先预热再交给连接器
  await ensureImConnectionTicket();
  return transportConnectors.connectWebSocket();
}

async function connectSSE(): Promise<boolean> {
  await ensureImConnectionTicket();
  return transportConnectors.connectSSE();
}

// ========== 策略尝试 ==========

async function tryStrategy(strategy: ConnectionStrategy): Promise<boolean> {
  currentStrategy.value = strategy;
  return tryImStrategy({
    strategy,
    qualityLabel: strategyRt.quality,
    maxAttempts: getMaxAttemptsForNetworkQuality(),
    isBackendDown: () => backendNotAvailable,
    connectors: {
      webtransport: () => connectWebTransport(),
      websocket: () => connectWebSocket(),
      sse: () => connectSSE(),
      'long-polling': () => connectLongPolling(),
      polling: () => connectPolling()
    },
    retryDelayMs: () => getRetryDelayForNetworkQuality(),
    onAttemptSuccess: () => {
      consecutiveFailures = 0;
      lastSuccessTime = Date.now();
      updateNetworkQuality('success');
      // 同 handleConnectionOpen：只有首选通道才给粘性。
      // 降级通道若也拿粘性，会被 orderStrategies 永久钉在队首，WS 再无探头机会。
      const degraded = strategy === 'long-polling' || strategy === 'polling';
      strategyRt.stickiness = degraded ? 0 : 3;
    },
    onAttemptError: () => {
      consecutiveFailures += 1;
      updateNetworkQuality('failure');
    },
    onAllFailed: () => updateNetworkQuality('failure'),
    log: (...a) => imWsLog(...a)
  });
}

// ========== 后端不可用检测 ==========

function disableAllStrategies(reason: string) {
  if (backendNotAvailable) return;
  backendNotAvailable = true;
  imWsWarn(`[IM WS] ${reason}，已禁用所有实时通信`);

  applyTransports(closeAllTransports(snapshotTransports()));
  // 20261127-chenweihua：禁用所有策略时同步清 SSE 连接表、掐断轮询、恢复全局 SSE
  closeAllSseConnections();
  pollLoopAbort?.();
  pollLoopAbort = null;
  resumeGlobalSse();
  isConnected = false;
  isConnecting = false;
  isPollingActive = false;
  notifyConnectionChange(false);
  backendRecovery.start();
}

function recoverBackendConnection() {
  imWsLog('[IM WS] 后端服务已恢复，重新启用实时通信');
  backendNotAvailable = false;
  reconnectAttempts = 0;
  strategyRt.resetSseFailures();
  consecutiveFailures = 0;
  backendRecovery.stop();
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

  // 清理旧传输，但不广播「已断开」——本函数紧接着就要建立新连接，
  // 广播 false 只会让「消息收取中…」无谓地闪一下。
  disconnect(true);
  isConnecting = true;

  const ok = await runImConnectCycle({
    strategies: getOptimizedStrategies(),
    isBackendDown: () => backendNotAvailable,
    tryStrategy,
    interStrategyDelayMs: () => getRetryDelayForNetworkQuality(),
    onStrategyOk: s => {
      currentStrategy.value = s;
    },
    onAllFailed: () => {
      isConnecting = false;
      handleConnectionFailure();
      scheduleReconnect();
    },
    log: (...a) => imWsLog(...a),
    warn: (...a) => imWsWarn(...a)
  });

  if (!ok && isConnecting) {
    isConnecting = false;
  }
}

// ========== 断开连接 ==========

/**
 * @param silent 是否静默（不广播「已断开」）。
 *   connect() 内部会在真正建连前先调 disconnect() 清理旧传输，那是「换一条连接」而非
 *   「断开」，若照样广播 false，会把连接状态先打成断开、再由新连接改成连通 ——
 *   UI 上的「消息收取中…」会跟着闪一下。socket 事件已在 closeAllTransports 里解绑，
 *   旧连接的异步 close 不会再回灌状态，这里只需静默广播即可。
 */
export function disconnect(silent = false) {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  backendRecovery.stop();
  stopHeartbeat();
  visibilityRecover.detach();

  applyTransports(closeAllTransports(snapshotTransports(), 'Manual disconnect'));
  // 20261127-chenweihua：整表清空（不止当前句柄），复用路径登记的条目也一并关闭
  closeAllSseConnections();
  pollLoopAbort?.();
  pollLoopAbort = null;

  isConnected = false;
  isConnecting = false;
  isPollingActive = false;
  if (!silent) {
    notifyConnectionChange(false);
    // 手动/彻底断开才恢复全局 SSE；connect() 内部的静默清理不恢复，
    // 避免重连周期里全局 SSE 跟着反复断建（换票重连是有成本的）。
    resumeGlobalSse();
  }
}

// ========== 发送消息 ==========

function sendRaw(data: string) {
  sendImRaw(data, {
    strategy: currentStrategy.value,
    ws,
    sendViaWebTransport
  });
}

export function send(data: any) {
  dispatchImSend(data, {
    connected: isConnected,
    strategy: currentStrategy.value,
    ws,
    sendViaWebTransport,
    enqueuePending,
    error: (...a) => imWsError(...a)
  });
}

export function sendReadReceipt(toUserId: string, endCid: string) {
  send(buildReadReceiptPayload(toUserId, endCid, getSessionId()));
}

/**
 * 尝试经 WS/WT 发送 typing（不入离线队列）。
 * @returns true=已发出；false=当前通道不可用，调用方应回落 HTTP
 */
export async function trySendTyping(payload: {
  toUserId: string;
  sessionType?: string;
  isTyping: boolean;
}): Promise<boolean> {
  if (!isConnected) return false;
  const body = {
    type: 'typing',
    toUserId: payload.toUserId,
    sessionType: payload.sessionType || 'friend',
    isTyping: payload.isTyping,
    action: payload.isTyping ? 'start' : 'stop',
    timestamp: Date.now()
  };
  const raw = JSON.stringify(body);
  try {
    if (currentStrategy.value === 'webtransport') {
      const ok = await sendViaWebTransport(raw);
      return ok === true;
    }
    if (currentStrategy.value === 'websocket' && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
      return true;
    }
  } catch (e) {
    imWsWarn('[IM WS] typing 发送失败:', e);
  }
  return false;
}

// ========== 重连调度（快速退避 + 短窗熔断）==========

function scheduleReconnect() {
  const decision = decideReconnectSchedule({
    isFollowerBlocked: isImTabLeadershipStarted() && !isImTabLeader() && !isImForceSelfConnect(),
    hasPendingTimer: Boolean(reconnectTimer),
    backendDown: backendNotAvailable,
    connected: isConnected,
    connecting: isConnecting,
    failWindow,
    reconnectAttempts,
    maxAttempts: MAX_RECONNECT_ATTEMPTS
  });

  if (decision.action === 'skip') {
    if (decision.reason === 'follower') {
      imWsLog('[IM WS] Follower Tab，跳过重连调度');
    }
    return;
  }

  failWindow = decision.nextWindow;

  if (decision.action === 'circuit-break') {
    imWsWarn('[IM WS] 10秒内失败超过5次，暂停30秒后重试');
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      failWindow = { start: Date.now(), count: 0 };
      reconnectAttempts = 0;
      if (!backendNotAvailable) connect();
    }, decision.pauseMs);
    return;
  }

  if (decision.action === 'give-up') {
    imWsError('[IM WS] 达到最大重连次数，停止自动重连');
    disableAllStrategies(`重连次数耗尽 (${MAX_RECONNECT_ATTEMPTS}次)`);
    return;
  }

  reconnectAttempts = decision.nextAttempts;
  imWsLog(`[IM WS] ${decision.delayMs / 1000}秒后重连 (第${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}次)`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (!backendNotAvailable) connect();
  }, decision.delayMs);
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
  return buildConnectionStats({
    connected: isConnected,
    connecting: isConnecting,
    strategy: currentStrategy.value,
    networkQuality: strategyRt.quality,
    reconnectAttempts,
    maxAttempts: MAX_RECONNECT_ATTEMPTS,
    backendAvailable: !backendNotAvailable,
    queuedMessages: messageQueue.length,
    sseConnections: globalSSEConnections.size,
    tabLeadership: getImTabLeadershipStats()
  });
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
      imWsLog('[IM WS] 本 Tab 降为 Follower，释放实时连接，改由 Leader 转发');
      disconnect();
      // 20261016-修复「消息收取中…」在 Follower 标签页常驻：
      // Follower 不自建连接，但它会通过 BroadcastChannel 收到 Leader 转发的实时消息，
      // 对用户而言实时通道是「通的」。此前这里什么都不广播，websockState 停在初始 null，
      // 页面按「已断开」渲染提示条。现在如实上报为已连通。
      // （注意：只广播连接状态，不调 handleConnectionOpen —— 那个函数会启动心跳、
      //  补拉离线消息、登记设备，Follower 没有自己的通道，调了等于凭空造状态。）
      notifyConnectionChange(true);
    },
    onRelayMessage: payload => {
      handleMessage(payload);
    }
  });

  // Follower 状态下监测 Leader 存活：Leader 标签页被关闭/崩溃后，本 Tab 会被选举成新
  // Leader 并自行建连；在这之前的空窗期实时通道确实不通，必须把状态回落成「断开」，
  // 否则提示条会一直显示已连通。定时器句柄无需保留（模块生命周期内一直有效）。
  setInterval(() => {
    if (isConnected) return;
    if (isImTabLeadershipStarted() && !isImTabLeader() && !hasLiveLeader()) {
      notifyConnectionChange(false);
    }
  }, 2000);
}

/** Follower 调试/测试用：手动注入一条实时消息 */
export function applyRealtimeMessage(data: unknown) {
  handleMessage(data);
}

// ========== 导出 ==========
// 系统通知权限不在这里申请：见 im-browser-notification.ts，只在「首次收到消息」时才弹横幅。

export default {
  connect,
  disconnect,
  send,
  sendReadReceipt,
  isActive,
  reconnect,
  checkBackendAvailable,
  addConnectionListener,
  removeConnectionListener,
  getCurrentStrategy,
  getNetworkQuality,
  switchStrategy,
  getConnectionStats,
  openImChatPage
};
