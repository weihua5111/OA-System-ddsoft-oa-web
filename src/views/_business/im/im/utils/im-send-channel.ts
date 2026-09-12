/**
 * IM 发信通道：WS/WT 直发、降级 HTTP、组包
 */
import { sendMessageBody } from '@/service/api/im-message';
import type { ImConnectionStrategy } from '@/views/_business/im/im/utils/im-connection-strategy';

export type ImSendChannelState = {
  connected: boolean;
  strategy: ImConnectionStrategy;
  ws: WebSocket | null;
  sendViaWebTransport: (payload: string) => Promise<boolean>;
  enqueuePending: (data: unknown) => void;
  error?: (...args: unknown[]) => void;
};

/** 解析 send 载荷为 HTTP body */
export function resolveSendHttpBody(payload: string, original: unknown): Record<string, unknown> {
  let body: unknown = original;
  if (typeof payload === 'string') {
    try {
      body = JSON.parse(payload);
    } catch {
      body = original;
    }
  }
  if (typeof body === 'object' && body !== null) {
    return body as Record<string, unknown>;
  }
  return { payload: body };
}

/** 已连接时按策略发；未连或失败则入队。返回是否已处理（含入队） */
export function dispatchImSend(data: unknown, state: ImSendChannelState): void {
  const payload = typeof data === 'string' ? data : JSON.stringify(data);

  if (state.connected) {
    if (state.strategy === 'webtransport') {
      void state.sendViaWebTransport(payload).then(ok => {
        if (!ok) state.enqueuePending(data);
      });
      return;
    }
    if (state.strategy === 'websocket' && state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(payload);
      return;
    }
    if (state.strategy === 'sse' || state.strategy === 'long-polling' || state.strategy === 'polling') {
      const body = resolveSendHttpBody(payload, data);
      sendMessageBody(body).catch((err: unknown) => {
        state.enqueuePending(data);
        state.error?.('[IM WS] 降级通道发送失败，消息已缓存:', err);
      });
      return;
    }
  }

  state.enqueuePending(data);
}

export function sendImRaw(payload: string, state: Pick<ImSendChannelState, 'strategy' | 'ws' | 'sendViaWebTransport'>) {
  if (state.strategy === 'webtransport') {
    void state.sendViaWebTransport(payload);
    return;
  }
  if (state.strategy === 'websocket' && state.ws && state.ws.readyState === WebSocket.OPEN) {
    state.ws.send(payload);
  }
}

export function buildReadReceiptPayload(toUserId: string, endMsgId: string, userId: string) {
  return {
    type: 'msg_state',
    data: {
      fromId: toUserId,
      id: toUserId,
      endMsgId,
      toUserId: userId,
      type: 'msg_state'
    }
  };
}
