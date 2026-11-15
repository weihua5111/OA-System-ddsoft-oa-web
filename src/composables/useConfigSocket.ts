/**
 * v3.0 配置变更 WS 客户端 —— /ws/config?modelId=&procVersion=
 *
 * @description
 * 自动重连（指数退避 1s/2s/4s/8s 上限 30s）；
 * 收到事件后回调 onMessage，让 Store 处理（applyRemotePatch 等）。
 *
 * @author weihua (v3.0 重构)
 * @since 2026-08-05
 */

import { resolveWsScheme } from '@/utils/wsScheme';

export interface ConfigChangeMessage {
  type:
    | 'CONNECTED'
    | 'PONG'
    | 'ETAG_CHANGED'
    | 'PATCH_APPLIED'
    | 'STEP_ADDED'
    | 'STEP_REMOVED'
    | 'PROC_PUBLISHED'
    | 'VERSIONS_CHANGED';
  modelId?: number;
  procVersion?: number;
  stepId?: string;
  newRevision?: number;
  newEtag?: string;
  authorId?: string;
  payload?: any;
}

export interface UseConfigSocketOptions {
  modelId: number;
  procVersion: number;
  onMessage: (msg: ConfigChangeMessage) => void;
  onStatusChange?: (status: 'connecting' | 'open' | 'closed') => void;
}

/**
 * 创建一个 WS 连接，自动管理生命周期。
 * 调用方：useStepSettingV3Store 中用。
 */
export function createConfigSocket(opts: UseConfigSocketOptions) {
  let ws: WebSocket | null = null;
  let retryDelay = 1000;
  let heartbeatTimer: number | null = null;
  let reconnectTimer: number | null = null;
  let closed = false;

  function connect() {
    if (closed) return;
    const proto = resolveWsScheme();
    const host = window.location.host;
    const url = `${proto}//${host}/ws/config?modelId=${opts.modelId}&procVersion=${opts.procVersion}`;

    ws = new WebSocket(url);
    opts.onStatusChange?.('connecting');

    ws.onopen = () => {
      retryDelay = 1000;
      opts.onStatusChange?.('open');
      // 30s 心跳
      heartbeatTimer = window.setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send('PING');
        }
      }, 30000);
    };

    ws.onmessage = event => {
      try {
        const msg: ConfigChangeMessage = JSON.parse(event.data);
        opts.onMessage(msg);
      } catch (e) {
        console.warn('[WS] invalid message:', event.data);
      }
    };

    ws.onerror = () => {
      // 浏览器在大多数环境下会在 onerror 后触发 onclose，这里不重连
    };

    ws.onclose = () => {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      heartbeatTimer = null;
      opts.onStatusChange?.('closed');
      if (!closed) {
        reconnectTimer = window.setTimeout(() => {
          retryDelay = Math.min(retryDelay * 2, 30000);
          connect();
        }, retryDelay);
      }
    };
  }

  connect();

  return {
    /** 主动关闭（路由切换时调用） */
    close() {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      ws?.close();
    },
    /** 当前 WebSocket 实例 */
    get instance() {
      return ws;
    }
  };
}
