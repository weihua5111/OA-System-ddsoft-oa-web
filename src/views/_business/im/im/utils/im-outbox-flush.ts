/**
 * Outbox 刷出：内存优先，空则从 IndexedDB 恢复后按通道发送
 */
import { outboxList } from '@/views/_business/im/im/utils/im-outbox';
import type { ImConnectionStrategy } from '@/views/_business/im/im/utils/im-connection-strategy';

export type ImFlushHooks = {
  queue: unknown[];
  strategy: ImConnectionStrategy;
  isWebSocketOpen: () => boolean;
  sendRaw: (payload: string) => void;
  sendHttp: (msg: Record<string, unknown>) => Promise<unknown>;
  markSent: (msg: unknown) => void;
  requeue: (msg: unknown) => void;
  log?: (...args: unknown[]) => void;
  error?: (...args: unknown[]) => void;
};

export async function flushImOutbox(hooks: ImFlushHooks): Promise<void> {
  if (hooks.queue.length === 0) {
    const disk = await outboxList();
    for (const item of disk) {
      hooks.queue.push(item.payload);
    }
  }
  if (hooks.queue.length === 0) return;

  hooks.log?.(`[IM WS] 发送 ${hooks.queue.length} 条缓存消息`);
  const messages = [...hooks.queue];
  hooks.queue.length = 0;

  if (hooks.strategy === 'websocket' && hooks.isWebSocketOpen()) {
    for (const msg of messages) {
      try {
        hooks.sendRaw(JSON.stringify(msg));
        hooks.markSent(msg);
      } catch (e) {
        hooks.error?.('[IM WS] WebSocket 发送缓存消息失败:', e);
        hooks.requeue(msg);
      }
    }
    return;
  }

  if (hooks.strategy === 'sse' || hooks.strategy === 'long-polling' || hooks.strategy === 'polling') {
    for (const msg of messages) {
      hooks
        .sendHttp(msg as Record<string, unknown>)
        .then(() => hooks.markSent(msg))
        .catch((err: unknown) => {
          hooks.error?.('[IM WS] HTTP 发送缓存消息失败:', err);
          hooks.requeue(msg);
        });
    }
  }
}
