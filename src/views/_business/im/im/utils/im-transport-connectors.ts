/**
 * 各传输策略建连工厂（WS / SSE / WT / Poll）
 */
import type { ImConnectionStrategy } from '@/views/_business/im/im/utils/im-connection-strategy';
import type { ImStrategyRuntime } from '@/views/_business/im/im/utils/im-strategy-runtime';
import { connectImWebSocket } from '@/views/_business/im/im/utils/im-connect-websocket';
import { connectImSse } from '@/views/_business/im/im/utils/im-connect-sse';
import { connectImWebTransport, writeWtPayload } from '@/views/_business/im/im/utils/im-connect-webtransport';
import { connectImLongPolling, connectImPolling } from '@/views/_business/im/im/utils/im-connect-polling';

export type ImTransportHandlesRef = {
  ws: WebSocket | null;
  wt: any;
  wtWriter: WritableStreamDefaultWriter<Uint8Array> | null;
  eventSource: EventSource | null;
  isConnected: boolean;
  isPollingActive: boolean;
  lastPollingTimestamp: number;
  strategyFailureCounts: Record<string, number>;
};

export type ImTransportConnectorsCtx = {
  handles: ImTransportHandlesRef;
  strategyRt: ImStrategyRuntime;
  getStrategy: () => ImConnectionStrategy;
  setStrategy: (s: ImConnectionStrategy) => void;
  getAuthToken: () => string;
  getSessionId: () => string;
  getWebSocketUrl: () => string;
  getPollingUrl: () => string;
  getLongPollingUrl: () => string;
  getSseUrl: () => string;
  getWebTransportBaseUrl: () => string | undefined;
  globalSSEConnections: Map<string, EventSource>;
  shouldSkipStrategy: (strategy: string, token: string) => boolean;
  setStrategyCooldown: (strategy: string, durationMs: number) => void;
  checkSseFailureThreshold: () => void;
  cleanupInactive: (active: ImConnectionStrategy) => void;
  /** 20261127-chenweihua：登记轮询循环中止器，供连接层在切策略/断连时掐断在飞请求 */
  registerPollAbort?: (abort: () => void) => void;
  onOpen: () => void;
  onClose: () => void;
  onMessage: (data: unknown) => void;
  notifyConnectionChange: (connected: boolean) => void;
  scheduleReconnect: () => void;
  notifyConnectionError: (strategy: string, message: string) => void;
  log?: (...args: unknown[]) => void;
  warn?: (...args: unknown[]) => void;
  error?: (...args: unknown[]) => void;
};

export function createImTransportConnectors(ctx: ImTransportConnectorsCtx) {
  const h = ctx.handles;

  const pollHooks = () => ({
    getToken: () => ctx.getAuthToken(),
    shouldSkip: (strategy: 'long-polling' | 'polling', token: string) => ctx.shouldSkipStrategy(strategy, token),
    setStrategy: ctx.setStrategy,
    cleanup: ctx.cleanupInactive,
    onOpen: ctx.onOpen,
    onMessages: (msgs: unknown[]) => msgs.forEach(msg => ctx.onMessage(msg)),
    setHttpStatus: (status: number | null) => {
      // 只记录**当前轮询策略自身**的错误码，不要写成全局共享状态：
      // 轮询的 401/403 与 WebSocket 可用性无因果关系，写成全局会让
      // WS 被无谓冷却（见 im-strategy-runtime 的 strategyErrorStatus 注释）。
      const strategy = ctx.getStrategy();
      if (strategy === 'long-polling' || strategy === 'polling') {
        ctx.strategyRt.setStrategyErrorStatus(strategy, status);
      }
    },
    markDisconnected: () => {
      h.isPollingActive = false;
      h.isConnected = false;
    },
    onExhaustedClose: () => ctx.onClose(),
    onPollOk: () => {
      h.lastPollingTimestamp = Date.now();
    },
    shouldContinue: () => h.isPollingActive && h.isConnected,
    markPollingActive: () => {
      h.isPollingActive = true;
    },
    getLongPollingUrl: ctx.getLongPollingUrl,
    getPollingUrl: ctx.getPollingUrl,
    onConnectFail: (strategy: 'long-polling' | 'polling') => {
      h.strategyFailureCounts[strategy] = (h.strategyFailureCounts[strategy] || 0) + 1;
      ctx.setStrategyCooldown(strategy, 120000);
    },
    registerAbort: ctx.registerPollAbort,
    log: ctx.log,
    warn: ctx.warn
  });

  const connectLongPolling = () => connectImLongPolling(pollHooks());
  const connectPolling = () => connectImPolling(pollHooks());

  const connectWebTransport = () =>
    connectImWebTransport({
      getBaseUrl: ctx.getWebTransportBaseUrl,
      getToken: () => ctx.getAuthToken(),
      beforeCreate: () => ctx.cleanupInactive('webtransport'),
      onTransport: (transport, writer) => {
        h.wt = transport;
        h.wtWriter = writer;
      },
      onMessage: ctx.onMessage,
      onOpen: () => {
        ctx.onOpen();
        ctx.setStrategy('webtransport');
      },
      onClosed: () => {
        if (ctx.getStrategy() === 'webtransport') {
          h.isConnected = false;
          ctx.notifyConnectionChange(false);
          ctx.scheduleReconnect();
        }
      },
      onFailure: () => {
        h.strategyFailureCounts.webtransport = (h.strategyFailureCounts.webtransport || 0) + 1;
      },
      log: ctx.log,
      warn: ctx.warn
    });

  const sendViaWebTransport = (payload: string) => writeWtPayload(h.wtWriter, payload);

  const connectWebSocket = () =>
    connectImWebSocket({
      getUrl: () => ctx.getWebSocketUrl(),
      beforeCreate: () => ctx.cleanupInactive('websocket'),
      onSocket: socket => {
        h.ws = socket;
      },
      onOpen: () => {
        ctx.strategyRt.resetSseFailures();
        ctx.setStrategy('websocket');
        ctx.onOpen();
      },
      onMessage: ctx.onMessage,
      onClose: event => {
        ctx.onClose();
        if (event.code !== 1000) {
          h.strategyFailureCounts.websocket = (h.strategyFailureCounts.websocket || 0) + 1;
        }
      },
      onFailure: kind => {
        const cooldown = kind === 'timeout' ? 60000 : 120000;
        h.strategyFailureCounts.websocket = (h.strategyFailureCounts.websocket || 0) + 1;
        ctx.setStrategyCooldown('websocket', cooldown);
      },
      log: ctx.log,
      warn: ctx.warn,
      error: ctx.error
    });

  const connectSSE = () =>
    connectImSse({
      shouldSkip: () => ctx.shouldSkipStrategy('sse', ctx.getAuthToken()),
      sessionKey: () => `im-${ctx.getSessionId()}`,
      getUrl: () => ctx.getSseUrl(),
      connections: ctx.globalSSEConnections,
      getCurrentEventSource: () => h.eventSource,
      setCurrentEventSource: es => {
        h.eventSource = es;
      },
      onReuse: () => {
        ctx.setStrategy('sse');
        ctx.onOpen();
      },
      onOpen: () => {
        ctx.strategyRt.resetSseFailures();
        ctx.setStrategy('sse');
        ctx.onOpen();
      },
      onMessage: ctx.onMessage,
      onClose: () => ctx.onClose(),
      onFailure: kind => {
        ctx.strategyRt.bumpSseFailure();
        if (kind === 'cap') {
          ctx.setStrategyCooldown('sse', 300000);
        } else if (kind === 'error') {
          ctx.setStrategyCooldown('sse', 120000);
          ctx.checkSseFailureThreshold();
        } else {
          ctx.checkSseFailureThreshold();
        }
      },
      notifyError: message => ctx.notifyConnectionError('sse', message),
      log: ctx.log,
      warn: ctx.warn
    });

  return {
    connectLongPolling,
    connectPolling,
    connectWebTransport,
    connectWebSocket,
    connectSSE,
    sendViaWebTransport
  };
}
