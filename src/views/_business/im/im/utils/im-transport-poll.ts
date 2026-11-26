/**
 * IM Polling / Long-Polling 循环（纯逻辑，依赖由 hooks 注入）
 */
import { sleep } from '@/views/_business/im/im/utils/im-async';

export const IM_LONG_POLL = {
  timeoutMs: 30_000,
  maxRetries: 3,
  retrySleepMs: 60_000,
  logThrottleMs: 30_000
} as const;

export const IM_POLL = {
  timeoutMs: 10_000,
  intervalMs: 120_000,
  maxConsecutiveFailures: 5
} as const;

export function isFatalTransportHttpStatus(status: number): boolean {
  return status === 401 || status === 403 || status === 404;
}

export type ImPollLoopHooks = {
  /** 循环是否应继续（通常 isPollingActive && isConnected） */
  shouldContinue: () => boolean;
  getUrl: () => string;
  onMessages: (msgs: unknown[]) => void;
  /** 记录最近 HTTP 状态（含成功时的 null） */
  onHttpStatus?: (status: number | null) => void;
  /** 401/403/404 等客户端致命错误：应停轮询并断连 */
  onFatalClientError: (status: number) => void;
  /** 重试耗尽：停轮询并走连接关闭 */
  onExhausted: () => void;
  log?: (msg: string) => void;
  warn?: (msg: string) => void;
  sleepFn?: (ms: number) => Promise<void>;
  fetchFn?: typeof fetch;
  /** 20261127-chenweihua：外部中止信号。切策略/断连时立刻掐断在飞的 fetch，
   * 否则长轮询一次挂 30 秒，切到 WS 后旧请求仍占着 HTTP 连接直到超时。 */
  abortSignal?: AbortSignal;
};

/** 带超时 + 外部中止的 fetch：两个信号任一触发都取消请求 */
async function fetchWithAbort(
  doFetch: typeof fetch,
  url: string,
  opts: { timeoutMs: number; external?: AbortSignal }
): Promise<Response> {
  const { timeoutMs, external } = opts;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const onAbort = () => ctrl.abort();
  if (external) {
    if (external.aborted) ctrl.abort();
    else external.addEventListener('abort', onAbort, { once: true });
  }
  try {
    return await doFetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
    external?.removeEventListener('abort', onAbort);
  }
}

/** 长轮询循环：有消息即推送，失败最多重试 MAX_RETRIES */
export async function runImLongPollLoop(hooks: ImPollLoopHooks): Promise<void> {
  const wait = hooks.sleepFn ?? sleep;
  const doFetch = hooks.fetchFn ?? fetch;
  let retryCount = 0;
  let lastLogTime = 0;

  while (hooks.shouldContinue()) {
    try {
      const now = Date.now();
      if (retryCount > 0 || now - lastLogTime > IM_LONG_POLL.logThrottleMs) {
        hooks.log?.(`[IM LP] 发起长轮询... (重试: ${retryCount}/${IM_LONG_POLL.maxRetries})`);
        lastLogTime = now;
      }

      const res = await fetchWithAbort(doFetch, hooks.getUrl(), {
        timeoutMs: IM_LONG_POLL.timeoutMs,
        external: hooks.abortSignal
      });

      if (!res.ok) {
        hooks.onHttpStatus?.(res.status);
        if (isFatalTransportHttpStatus(res.status)) {
          hooks.warn?.(`[IM LP] 检测到客户端错误(${res.status})，停止长轮询`);
          hooks.onFatalClientError(res.status);
          break;
        }
        throw new Error(`HTTP ${res.status}`);
      }

      hooks.onHttpStatus?.(null);
      retryCount = 0;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        hooks.onMessages(data);
      }
    } catch {
      retryCount += 1;
      if (retryCount >= IM_LONG_POLL.maxRetries) {
        hooks.warn?.('[IM LP] 达到最大重试次数，停止轮询');
        hooks.onExhausted();
        break;
      }
      if (hooks.shouldContinue()) {
        await wait(IM_LONG_POLL.retrySleepMs);
      }
    }
  }
  hooks.log?.('[IM LP] 长轮询循环结束');
}

/** 普通轮询循环：固定间隔；连续失败达阈值则停 */
export async function runImPollLoop(hooks: ImPollLoopHooks & { onPollOk?: () => void }): Promise<void> {
  const wait = hooks.sleepFn ?? sleep;
  const doFetch = hooks.fetchFn ?? fetch;
  let consecutiveFailures = 0;

  while (hooks.shouldContinue()) {
    try {
      const res = await fetchWithAbort(doFetch, hooks.getUrl(), {
        timeoutMs: IM_POLL.timeoutMs,
        external: hooks.abortSignal
      });

      if (!res.ok) {
        consecutiveFailures += 1;
        hooks.onHttpStatus?.(res.status);
        if (isFatalTransportHttpStatus(res.status)) {
          hooks.onFatalClientError(res.status);
          break;
        }
        throw new Error(`HTTP ${res.status}`);
      }

      consecutiveFailures = 0;
      hooks.onHttpStatus?.(null);
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        hooks.onMessages(data);
      }
      hooks.onPollOk?.();
      await wait(IM_POLL.intervalMs);
    } catch {
      consecutiveFailures += 1;
      if (consecutiveFailures >= IM_POLL.maxConsecutiveFailures) {
        hooks.warn?.('[IM Polling] 连续失败5次，停止轮询');
        hooks.onExhausted();
        break;
      }
      if (hooks.shouldContinue()) {
        await wait(IM_POLL.intervalMs);
      }
    }
  }
  hooks.log?.('[IM Polling] 轮询循环结束');
}
