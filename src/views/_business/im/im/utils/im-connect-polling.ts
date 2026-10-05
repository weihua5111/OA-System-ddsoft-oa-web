/**
 * Polling / Long-Polling 建连薄封装
 */
import { getAuthorization } from '@/service/request/shared';
import { runImLongPollLoop, runImPollLoop } from '@/views/_business/im/im/utils/im-transport-poll';
import { sleep } from '@/views/_business/im/im/utils/im-async';
import type { ImConnectionStrategy } from '@/views/_business/im/im/utils/im-connection-strategy';

/**
 * 20261005-chenweihua
 * 带鉴权头的 fetch：轮询走的是原生 fetch（不经 axios 拦截器），
 * 而 ImTransportController 上有 @SaCheckLogin、方法体内还要 LoginHelper.getLoginUser()，
 * 不带 Authorization 会一路抛「未登录」500。
 *
 * 这里统一在请求头补 Authorization，凭据取自主系统唯一来源 getAuthorization()
 * （与 axios 拦截器同源，SSO / app 两种登录都覆盖），
 * 而不是 IM 自己的 getImAuthToken()——后者只认内存 token，SSO 场景取不到。
 *
 * 相对路径保留：dev 下由 vite 代理 /dev-api 前缀转发，生产同域直接命中。
 */
function authedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const authorization = getAuthorization();
  const headers = new Headers(init?.headers);
  if (authorization && !headers.has('Authorization')) {
    headers.set('Authorization', authorization);
  }
  return fetch(input, { ...init, headers });
}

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
      sleepFn: sleep,
      // 原生 fetch 不经 axios 拦截器，必须显式补 Authorization，否则后端判定未登录
      fetchFn: authedFetch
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
      sleepFn: sleep,
      // 同上：普通轮询同样走原生 fetch，需补 Authorization
      fetchFn: authedFetch
    });
    return true;
  } catch {
    hooks.onConnectFail('polling');
    return false;
  }
}
