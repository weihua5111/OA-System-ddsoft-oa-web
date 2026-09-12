/**
 * 后端不可用恢复探测（轮询 probe URL）
 */

export const IM_BACKEND_RECOVERY_INTERVAL_MS = 30_000;
export const IM_BACKEND_RECOVERY_PROBE_TIMEOUT_MS = 5_000;

export type ImBackendRecoveryController = {
  start: () => void;
  stop: () => void;
  /** 手动触发一次探测 */
  checkOnce: () => Promise<boolean>;
};

export function createBackendRecoveryChecker(hooks: {
  isDown: () => boolean;
  getProbeUrl: () => string;
  onRecovered: () => void;
  intervalMs?: number;
  probeTimeoutMs?: number;
  log?: (...args: unknown[]) => void;
  fetchFn?: typeof fetch;
}): ImBackendRecoveryController {
  let timer: ReturnType<typeof setInterval> | null = null;
  const interval = hooks.intervalMs ?? IM_BACKEND_RECOVERY_INTERVAL_MS;
  const timeout = hooks.probeTimeoutMs ?? IM_BACKEND_RECOVERY_PROBE_TIMEOUT_MS;
  const doFetch = hooks.fetchFn ?? fetch;

  const checkOnce = async (): Promise<boolean> => {
    if (!hooks.isDown()) return false;
    try {
      const res = await doFetch(hooks.getProbeUrl(), { signal: AbortSignal.timeout(timeout) });
      if (res.status !== 404) {
        hooks.onRecovered();
        return true;
      }
    } catch {
      /* ignore probe errors */
    }
    return false;
  };

  const stop = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const start = () => {
    stop();
    hooks.log?.('[IM WS] 启动后端恢复检测，每30秒检查一次');
    timer = setInterval(() => {
      void checkOnce();
    }, interval);
  };

  return { start, stop, checkOnce };
}
