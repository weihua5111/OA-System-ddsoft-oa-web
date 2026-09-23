/**
 * 事件调试断点门闩（文档 34 §10.7 二期）。
 *
 * 意图：预览动作链每步可暂停；关闭时零开销（不等待）。
 * 嵌套 conditional 用链深度；多链排队，避免 waiter 互踩。
 * 20260923-chenweihua
 *
 * @author chenweihua
 */

type GateMode = 'run' | 'step';

interface WaitEntry {
  actionType: string;
  resolve: () => void;
}

let enabled = false;
let mode: GateMode = 'run';
let chainDepth = 0;
/** 挂起队列：队首为当前暂停动作。20260923-chenweihua */
const waitQueue: WaitEntry[] = [];
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

function pausedActionOf(): string | null {
  return waitQueue[0]?.actionType ?? null;
}

function releaseHead(): void {
  const head = waitQueue.shift();
  head?.resolve();
  notify();
}

function releaseAll(): void {
  while (waitQueue.length) {
    waitQueue.shift()?.resolve();
  }
  notify();
}

export function subscribeDebugGate(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isDebugBreakEnabled(): boolean {
  return enabled;
}

export function setDebugBreakEnabled(on: boolean): void {
  enabled = on;
  if (!on) {
    mode = 'run';
    chainDepth = 0;
    releaseAll();
  } else {
    // 开启后下一条动作即停
    mode = 'step';
    notify();
  }
}

export function getDebugGateMode(): GateMode {
  return mode;
}

export function getPausedAction(): string | null {
  return pausedActionOf();
}

/** 继续跑完当前链（不再逐步停，直到链结束） */
export function debugContinue(): void {
  mode = 'run';
  releaseHead();
}

/** 执行当前暂停动作后，下一条再停 */
export function debugStep(): void {
  mode = 'step';
  releaseHead();
}

/**
 * 关面板等：放行全部挂起，不断开断点开关。
 * 避免无 UI 时链永久挂死。20260923-chenweihua
 */
export function releaseDebugWaiters(): void {
  releaseAll();
}

/**
 * 动作执行前调用。断点关 → 立即返回。
 * 断点开且 step → 挂起直到 continue/step。
 */
export function waitDebugContinue(actionType: string): Promise<void> {
  if (!enabled) return Promise.resolve();
  if (mode === 'run') return Promise.resolve();
  return new Promise(resolve => {
    waitQueue.push({ actionType, resolve });
    if (waitQueue.length === 1) notify();
  });
}

/** 进入一条动作链（含 nested conditional）。20260923-chenweihua */
export function beginDebugChain(): void {
  chainDepth += 1;
}

/**
 * 一条动作链结束：仅最外层把 mode 收回 step，避免嵌套 finally 打断「继续」。
 * 20260923-chenweihua
 */
export function endDebugChain(): void {
  chainDepth = Math.max(0, chainDepth - 1);
  if (!enabled) return;
  if (chainDepth === 0) {
    mode = 'step';
    notify();
  }
}

/** 单测重置 */
export function resetDebugGate(): void {
  enabled = false;
  mode = 'run';
  chainDepth = 0;
  releaseAll();
  listeners.clear();
}
