/**
 * 页面可见时探测后端恢复
 */
export function bindVisibilityBackendRecover(hooks: {
  isBackendDown: () => boolean;
  probe: () => Promise<boolean>;
  onRecovered: () => void;
  log?: (...args: unknown[]) => void;
}): { attach: () => void; detach: () => void } {
  let handler: (() => void) | null = null;

  const detach = () => {
    if (handler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handler);
      handler = null;
    }
  };

  const attach = () => {
    if (typeof document === 'undefined') return;
    detach();
    handler = async () => {
      if (document.visibilityState === 'visible' && hooks.isBackendDown()) {
        hooks.log?.('[IM WS] 页面可见，检测后端是否恢复...');
        if (await hooks.probe()) {
          hooks.onRecovered();
        }
      }
    };
    document.addEventListener('visibilitychange', handler);
  };

  return { attach, detach };
}
