/**
 * 策略尝试 / 连接编排循环
 */
import type { ImConnectionStrategy } from '@/views/_business/im/im/utils/im-connection-strategy';
import { sleep } from '@/views/_business/im/im/utils/im-async';

export type ImStrategyConnectors = {
  webtransport?: () => Promise<boolean>;
  websocket?: () => Promise<boolean>;
  sse?: () => Promise<boolean>;
  'long-polling'?: () => boolean | Promise<boolean>;
  polling?: () => boolean | Promise<boolean>;
};

export async function tryImStrategy(input: {
  strategy: ImConnectionStrategy;
  qualityLabel?: string;
  maxAttempts: number;
  isBackendDown: () => boolean;
  connectors: ImStrategyConnectors;
  retryDelayMs: () => number;
  onAttemptSuccess: () => void;
  onAttemptError: () => void;
  onAllFailed: () => void;
  log?: (...args: unknown[]) => void;
}): Promise<boolean> {
  const { strategy, connectors } = input;
  input.log?.(`[IM WS] 尝试策略: ${strategy} (网络质量: ${input.qualityLabel || '?'})`);

  for (let attempt = 0; attempt < input.maxAttempts; attempt += 1) {
    if (input.isBackendDown()) return false;

    try {
      const runner = connectors[strategy as keyof ImStrategyConnectors];
      const success = runner ? await runner() : false;
      if (success) {
        input.onAttemptSuccess();
        return true;
      }
    } catch {
      input.onAttemptError();
    }

    if (input.isBackendDown()) return false;
    if (attempt < input.maxAttempts - 1) {
      await sleep(input.retryDelayMs());
    }
  }

  input.onAllFailed();
  return false;
}

export async function runImConnectCycle(input: {
  strategies: ImConnectionStrategy[];
  isBackendDown: () => boolean;
  tryStrategy: (s: ImConnectionStrategy) => Promise<boolean>;
  interStrategyDelayMs: () => number;
  onStrategyOk: (s: ImConnectionStrategy) => void;
  onAllFailed: () => void;
  log?: (...args: unknown[]) => void;
  warn?: (...args: unknown[]) => void;
}): Promise<boolean> {
  for (let i = 0; i < input.strategies.length; i += 1) {
    if (input.isBackendDown()) break;
    const s = input.strategies[i];
    if (await input.tryStrategy(s)) {
      input.onStrategyOk(s);
      input.log?.(`[IM WS] 策略 ${s} 连接成功`);
      return true;
    }
    if (i < input.strategies.length - 1) {
      await sleep(Math.max(2000, input.interStrategyDelayMs()));
    }
  }
  input.warn?.('[IM WS] 所有策略失败，进入恢复检测与重连调度');
  input.onAllFailed();
  return false;
}
