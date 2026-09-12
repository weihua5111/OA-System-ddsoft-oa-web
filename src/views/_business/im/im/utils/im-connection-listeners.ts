/**
 * IM 连接状态监听器注册表
 */
import type { ImConnectionStrategy } from '@/views/_business/im/im/utils/im-connection-strategy';

export type ImConnectionListener = (connected: boolean, strategy: ImConnectionStrategy) => void;

export function createImConnectionListeners(hooks: {
  isUnmounted: () => boolean;
  getStrategy: () => ImConnectionStrategy;
  onStoreConnected?: (connected: boolean) => void;
}) {
  const listeners: ImConnectionListener[] = [];

  const add = (listener: ImConnectionListener) => {
    listeners.push(listener);
  };

  const remove = (listener: ImConnectionListener) => {
    const index = listeners.indexOf(listener);
    if (index !== -1) listeners.splice(index, 1);
  };

  const notify = (connected: boolean, strategy?: ImConnectionStrategy) => {
    if (hooks.isUnmounted()) return;
    const strat = strategy || hooks.getStrategy();
    listeners.forEach(listener => listener(connected, strat));
    hooks.onStoreConnected?.(connected);
  };

  return { add, remove, notify };
}
