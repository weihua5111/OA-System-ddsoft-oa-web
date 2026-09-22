/**
 * 性能采样纯函数单测（P1-T26-18）。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  countCanvasDom,
  createFrameRing,
  emptyPerfSnapshot,
  roundPerf
} from './perfMonitor';

describe('createFrameRing', () => {
  it('样本不足时 fps 为 0；满窗后接近 60', () => {
    const ring = createFrameRing(10);
    expect(ring.fps()).toBe(0);
    ring.push(16.67);
    expect(ring.fps()).toBe(0);
    for (let i = 0; i < 9; i += 1) ring.push(16.67);
    expect(ring.fps()).toBeGreaterThan(55);
    expect(ring.fps()).toBeLessThan(65);
    expect(ring.lastMs()).toBeCloseTo(16.67, 1);
  });

  it('异常大间隔不入环', () => {
    const ring = createFrameRing(8);
    ring.push(16);
    ring.push(16);
    ring.push(500);
    expect(ring.size()).toBe(2);
  });

  it('clear 清空', () => {
    const ring = createFrameRing(4);
    ring.push(16);
    ring.push(16);
    ring.clear();
    expect(ring.size()).toBe(0);
    expect(ring.fps()).toBe(0);
  });
});

describe('countCanvasDom / roundPerf', () => {
  it('空根返回 0', () => {
    expect(countCanvasDom(null)).toEqual({ domNodes: 0, studioDomNodes: 0 });
  });

  it('统计 * 与 data-node-id', () => {
    const root = document.createElement('div');
    root.innerHTML = '<span data-node-id="a"></span><i></i><b data-node-id="b"><em></em></b>';
    const counted = countCanvasDom(root);
    expect(counted.studioDomNodes).toBe(2);
    expect(counted.domNodes).toBe(4);
  });

  it('roundPerf 一位小数', () => {
    expect(roundPerf(12.34)).toBe(12.3);
    expect(roundPerf(Number.NaN)).toBe(0);
  });

  it('emptyPerfSnapshot 默认零', () => {
    expect(emptyPerfSnapshot(1).fps).toBe(0);
    expect(emptyPerfSnapshot(1).updatedAt).toBe(1);
  });
});
