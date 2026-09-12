/**
 * IM 智能心跳控制器（页面可见性感知）
 * 纯定时器 + visibility 监听；发送逻辑由调用方注入。
 */
import { heartbeatIntervalMs, isPageVisible } from '@/views/_business/im/im/utils/im-reconnect';

export type ImHeartbeatHooks = {
  /** 当前是否已连接 */
  isConnected: () => boolean;
  /** 是否跳过本轮心跳（如 SSE） */
  shouldSkipTick?: () => boolean;
  /** 发送心跳载荷 */
  send: () => void;
  /** 可见性变化回调（可选，仅日志等） */
  onVisibilityChange?: (visible: boolean) => void;
};

export function createImHeartbeat() {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let visibilityHandler: (() => void) | null = null;
  let hooks: ImHeartbeatHooks | null = null;

  const clearTimer = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const detachVisibility = () => {
    if (visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', visibilityHandler);
      visibilityHandler = null;
    }
  };

  const tick = () => {
    if (!hooks?.isConnected()) return;
    if (hooks.shouldSkipTick?.()) return;
    hooks.send();
    timer = setTimeout(tick, heartbeatIntervalMs(isPageVisible()));
  };

  const start = (next: ImHeartbeatHooks) => {
    stop();
    hooks = next;

    visibilityHandler = () => {
      const visible = isPageVisible();
      hooks?.onVisibilityChange?.(visible);
      if (hooks?.isConnected() && timer) {
        clearTimer();
        timer = setTimeout(tick, heartbeatIntervalMs(visible));
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', visibilityHandler);
    }

    timer = setTimeout(tick, heartbeatIntervalMs(true));
  };

  const stop = () => {
    clearTimer();
    detachVisibility();
    hooks = null;
  };

  return { start, stop };
}
