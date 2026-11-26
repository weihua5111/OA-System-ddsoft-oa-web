/**
 * IM SSE 建连（含同 Tab 复用 / 上限）
 */
import {
  IM_MAX_SSE_PER_TAB,
  countOpenEventSources,
  decideSseConnection,
  findAnyOpenEventSource
} from '@/views/_business/im/im/utils/im-sse-guard';

export const IM_SSE_CONNECT_TIMEOUT_MS = 10_000;

export type ImSseConnectHooks = {
  shouldSkip: () => boolean;
  sessionKey: () => string;
  getUrl: () => string;
  connections: Map<string, EventSource>;
  getCurrentEventSource: () => EventSource | null;
  setCurrentEventSource: (es: EventSource | null) => void;
  onReuse: () => void;
  onOpen: () => void;
  onMessage: (data: unknown) => void;
  onClose: () => void;
  onFailure: (kind: 'cap' | 'timeout' | 'error' | 'create') => void;
  notifyError?: (message: string) => void;
  log?: (...args: unknown[]) => void;
  warn?: (...args: unknown[]) => void;
  maxPerTab?: number;
};

/** 建立或复用 SSE；成功 resolve(true) */
export function connectImSse(hooks: ImSseConnectHooks): Promise<boolean> {
  return new Promise(resolve => {
    if (hooks.shouldSkip()) {
      resolve(false);
      return;
    }

    const globalKey = hooks.sessionKey();
    const existing = hooks.connections.get(globalKey);
    const decision = decideSseConnection({
      existing,
      openCount: countOpenEventSources(hooks.connections),
      maxPerTab: hooks.maxPerTab ?? IM_MAX_SSE_PER_TAB
    });

    if (decision.action === 'reuse-existing') {
      hooks.log?.('[IM SSE] 复用已有 SSE 连接');
      // 20261127-chenweihua：复用必须回写当前句柄。否则 eventSource 句柄与真正存活的
      // 连接脱钩，之后切到 WS 时 cleanup 只关句柄、关不到这条复用连接，
      // EventSource 原生自动重连会让它永久占着一条 HTTP 连接。
      if (existing) hooks.setCurrentEventSource(existing);
      hooks.onReuse();
      resolve(true);
      return;
    }

    if (decision.action === 'reuse-any-open') {
      const open = findAnyOpenEventSource(hooks.connections);
      if (open) {
        // 同上：复用的连接必须挂到句柄上，清理链路才找得到它
        hooks.setCurrentEventSource(open);
        hooks.onReuse();
        resolve(true);
        return;
      }
      hooks.onFailure('cap');
      resolve(false);
      return;
    }

    const current = hooks.getCurrentEventSource();
    if (current) {
      try {
        current.close();
      } catch {
        /* ignore */
      }
      hooks.connections.delete(globalKey);
    }

    try {
      const es = new EventSource(hooks.getUrl(), { withCredentials: true });
      hooks.setCurrentEventSource(es);
      hooks.connections.set(globalKey, es);

      const timeout = setTimeout(() => {
        hooks.warn?.('[IM SSE] SSE 连接超时');
        try {
          es.close();
        } catch {
          /* ignore */
        }
        // 20261127-chenweihua：超时也要同步摘掉连接表条目与句柄，
        // 不然表里留着已关闭的脏条目，句柄还指向死连接
        hooks.connections.delete(globalKey);
        hooks.setCurrentEventSource(null);
        hooks.onFailure('timeout');
        resolve(false);
      }, IM_SSE_CONNECT_TIMEOUT_MS);

      es.onopen = () => {
        clearTimeout(timeout);
        hooks.onOpen();
        resolve(true);
      };

      es.onmessage = event => {
        try {
          hooks.onMessage(JSON.parse(event.data));
        } catch (e) {
          hooks.warn?.('[IM SSE] 消息解析失败:', e);
        }
      };

      es.onerror = () => {
        hooks.connections.delete(globalKey);
        hooks.onFailure('error');
        hooks.notifyError?.('SSE 连接失败');
        try {
          es.close();
        } catch {
          /* ignore */
        }
        hooks.setCurrentEventSource(null);
        hooks.onClose();
        resolve(false);
      };
    } catch {
      hooks.onFailure('create');
      resolve(false);
    }
  });
}
