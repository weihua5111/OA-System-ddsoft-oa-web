/**
 * Polling / Long-Polling 建连薄封装
 */
import { runImLongPollLoop, runImPollLoop } from '@/views/_business/im/im/utils/im-transport-poll';
import { sleep } from '@/views/_business/im/im/utils/im-async';
import type { ImConnectionStrategy } from '@/views/_business/im/im/utils/im-connection-strategy';

export type ImPollConnectHooks = {
  getToken: () => string;
  shouldSkip: (strategy: 'long-polling' | 'polling', token: string) => boolean;
  setStrategy: (s: ImConnectionStrategy) => void;
  cleanup: (active: ImConnectionStrategy) => void;
  onOpen: () => void;
  onMessages: (msgs: unknown[]) => void;
  setHttpStatus: (status: number | null) => void;
  /** 致命错误 / 耗尽时更新连接标志 */
  markDisconnected: () => void;
  onExhaustedClose: () => void;
  onPollOk?: () => void;
  /** 是否继续轮询：通常 isPollingActive && isConnected */
  shouldContinue: () => boolean;
  /** 启动循环前把 isPollingActive=true */
  markPollingActive: () => void;
  getLongPollingUrl: () => string;
  getPollingUrl: () => string;
  onConnectFail: (strategy: 'long-polling' | 'polling') => void;
  log?: (...args: unknown[]) => void;
  warn?: (...args: unknown[]) => void;
};

export function connectImLongPolling(hooks: ImPollConnectHooks): boolean {
  try {
    const token = hooks.getToken();
    if (hooks.shouldSkip('long-polling', token)) return false;
    hooks.setStrategy('long-polling');
    hooks.cleanup('long-polling');
    hooks.onOpen();
    hooks.markPollingActive();
    void runImLongPollLoop({
      shouldContinue: hooks.shouldContinue,
      getUrl: hooks.getLongPollingUrl,
      onMessages: hooks.onMessages,
      onHttpStatus: hooks.setHttpStatus,
      onFatalClientError: () => hooks.markDisconnected(),
      onExhausted: () => {
        hooks.markDisconnected();
        hooks.onExhaustedClose();
      },
      log: msg => hooks.log?.(msg),
      warn: msg => hooks.warn?.(msg),
      sleepFn: sleep
    });
    return true;
  } catch {
    hooks.onConnectFail('long-polling');
    return false;
  }
}

export function connectImPolling(hooks: ImPollConnectHooks): boolean {
  try {
    const token = hooks.getToken();
    if (hooks.shouldSkip('polling', token)) return false;
    hooks.setStrategy('polling');
    hooks.cleanup('polling');
    hooks.onOpen();
    hooks.markPollingActive();
    void runImPollLoop({
      shouldContinue: hooks.shouldContinue,
      getUrl: hooks.getPollingUrl,
      onMessages: hooks.onMessages,
      onHttpStatus: hooks.setHttpStatus,
      onFatalClientError: () => hooks.markDisconnected(),
      onExhausted: () => {
        hooks.markDisconnected();
        hooks.onExhaustedClose();
      },
      onPollOk: hooks.onPollOk,
      log: msg => hooks.log?.(msg),
      warn: msg => hooks.warn?.(msg),
      sleepFn: sleep
    });
    return true;
  } catch {
    hooks.onConnectFail('polling');
    return false;
  }
}
