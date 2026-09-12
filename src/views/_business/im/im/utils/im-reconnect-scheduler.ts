/**
 * 重连调度决策（熔断 + 退避）；定时器由调用方持有
 */
import {
  IM_FAIL_WINDOW_PAUSE_MS,
  type ImFailWindow,
  advanceFailWindow,
  reconnectDelayMs
} from '@/views/_business/im/im/utils/im-reconnect';

export type ImReconnectScheduleDecision =
  | { action: 'skip'; reason: 'follower' | 'busy' | 'backend-down' }
  | { action: 'circuit-break'; pauseMs: number; nextWindow: ImFailWindow }
  | { action: 'give-up'; nextWindow: ImFailWindow }
  | { action: 'delay'; delayMs: number; nextAttempts: number; nextWindow: ImFailWindow };

export function decideReconnectSchedule(input: {
  isFollowerBlocked: boolean;
  hasPendingTimer: boolean;
  backendDown: boolean;
  connected: boolean;
  connecting: boolean;
  failWindow: ImFailWindow;
  reconnectAttempts: number;
  maxAttempts: number;
  now?: number;
}): ImReconnectScheduleDecision {
  if (input.isFollowerBlocked) return { action: 'skip', reason: 'follower' };
  if (input.hasPendingTimer || input.connected || input.connecting) {
    return { action: 'skip', reason: 'busy' };
  }
  if (input.backendDown) return { action: 'skip', reason: 'backend-down' };

  const now = input.now ?? Date.now();
  const advanced = advanceFailWindow(input.failWindow, now);

  if (advanced.tripped) {
    return {
      action: 'circuit-break',
      pauseMs: IM_FAIL_WINDOW_PAUSE_MS,
      nextWindow: advanced.window
    };
  }

  if (input.reconnectAttempts >= input.maxAttempts) {
    return { action: 'give-up', nextWindow: advanced.window };
  }

  const nextAttempts = input.reconnectAttempts + 1;
  return {
    action: 'delay',
    delayMs: reconnectDelayMs(nextAttempts),
    nextAttempts,
    nextWindow: advanced.window
  };
}
