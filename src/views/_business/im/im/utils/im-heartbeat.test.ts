/**
 * IM 智能心跳控制器回归测试
 *
 * 20261027-新增：覆盖「send 抛错时心跳链不得静默死亡」的修复（im-heartbeat.ts tick try/finally），
 * 以及未连接 / SSE 跳过 / stop 清理 / 可见性间隔切换等既有语义。
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createImHeartbeat } from './im-heartbeat';

describe('im-heartbeat', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('re-schedules the next tick even when send throws (chain never dies)', () => {
    vi.useFakeTimers();
    const { start, stop } = createImHeartbeat();
    const send = vi.fn(() => {
      throw new Error('ws send failed');
    });
    start({ isConnected: () => true, send });

    // 首个周期：send 抛错，finally 仍续排下一轮
    vi.advanceTimersByTime(30_000);
    expect(send).toHaveBeenCalledTimes(1);
    // 再走一个周期：心跳链没有死亡，继续调度
    vi.advanceTimersByTime(30_000);
    expect(send).toHaveBeenCalledTimes(2);
    stop();
  });

  it('does not send while disconnected', () => {
    vi.useFakeTimers();
    const { start, stop } = createImHeartbeat();
    const send = vi.fn();
    start({ isConnected: () => false, send });
    vi.advanceTimersByTime(120_000);
    expect(send).not.toHaveBeenCalled();
    stop();
  });

  it('skips tick when shouldSkipTick returns true (SSE semantic preserved)', () => {
    vi.useFakeTimers();
    const { start, stop } = createImHeartbeat();
    const send = vi.fn();
    start({ isConnected: () => true, shouldSkipTick: () => true, send });
    vi.advanceTimersByTime(120_000);
    expect(send).not.toHaveBeenCalled();
    stop();
  });

  it('stops scheduling after stop()', () => {
    vi.useFakeTimers();
    const { start, stop } = createImHeartbeat();
    const send = vi.fn();
    start({ isConnected: () => true, send });
    stop();
    vi.advanceTimersByTime(120_000);
    expect(send).not.toHaveBeenCalled();
  });

  it('switches to the hidden-page cadence (120s) after visibility becomes hidden', () => {
    vi.useFakeTimers();
    // jsdom 下 document.hidden 默认为 false；改为 hidden 以验证隐藏间隔切换
    const originalHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
      const { start, stop } = createImHeartbeat();
      const send = vi.fn();
      start({ isConnected: () => true, send });

      // 首个 tick 由 start 按可见 30s 固定排期 → send 1 次，随后按隐藏周期续排 120s
      vi.advanceTimersByTime(30_000);
      expect(send).toHaveBeenCalledTimes(1);
      // 累计 120s：隐藏周期（120s）未到点
      vi.advanceTimersByTime(90_000);
      expect(send).toHaveBeenCalledTimes(1);
      // 累计 150s：隐藏周期到点 → send 第 2 次
      vi.advanceTimersByTime(30_000);
      expect(send).toHaveBeenCalledTimes(2);
      stop();
    } finally {
      if (originalHidden) {
        Object.defineProperty(document, 'hidden', originalHidden);
      }
    }
  });
});
