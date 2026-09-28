/**
 * 20260918-chenweihua
 * 标尺内核单测：阶梯表主档 + 舒适区 + 标签格式。
 */

import { describe, expect, it } from 'vitest';
import { computeSteps, formatLabel, visibleTicks } from './ruler';

describe('core/ruler', () => {
  it('computeSteps：文档 11 §4.3 主刻度档位', () => {
    const cases: Array<[number, number]> = [
      [0.05, 2000],
      [0.25, 500],
      [1, 100],
      [4, 20],
      [16, 5],
      [64, 2],
      [256, 0.5]
    ];
    for (const [zoom, major] of cases) {
      expect(computeSteps(zoom).majorStep).toBe(major);
    }
  });

  it('computeSteps：主刻度屏幕间距落在 60–160，次刻度 ≥5', () => {
    const zooms = [0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8, 16, 32, 64, 128, 256];
    for (const zoom of zooms) {
      const { majorStep, minorStep } = computeSteps(zoom);
      const majorScreen = majorStep * zoom;
      const minorScreen = minorStep * zoom;
      expect(majorScreen).toBeGreaterThanOrEqual(60);
      expect(majorScreen).toBeLessThanOrEqual(160);
      expect(minorScreen).toBeGreaterThanOrEqual(5);
    }
  });

  it('formatLabel：0 / 千分 / 百万 / 高 zoom 小数', () => {
    expect(formatLabel(0, 1)).toBe('0');
    expect(formatLabel(100, 1)).toBe('100');
    expect(formatLabel(12500, 1)).toBe('12.5k');
    expect(formatLabel(1_200_000, 1)).toBe('1.2M');
    expect(formatLabel(-500, 1)).toBe('-500');
    expect(formatLabel(0.5, 64)).toBe('0.5');
    expect(formatLabel(0.25, 200)).toBe('0.25');
  });

  it('visibleTicks：范围内含 0 与主刻度', () => {
    const steps = computeSteps(1);
    const buffers = {
      minor: new Float32Array(512),
      major: new Float32Array(128)
    };
    const { minorCount, majorCount } = visibleTicks({ from: -50, to: 250 }, steps, buffers);
    expect(minorCount).toBeGreaterThan(0);
    expect(majorCount).toBeGreaterThan(0);
    const majors = Array.from(buffers.major.subarray(0, majorCount));
    expect(majors).toContain(0);
    expect(majors).toContain(100);
    expect(majors).toContain(200);
  });

  /**
   * P1-T22-09：阶梯 + 可见刻度纯函数预算。
   * 画布重绘含 DOM/合成；此处守住「每帧内核 ≤0.3ms」量级（1000 次均值）。
   * 20260923-chenweihua
   */
  it('性能：1000 次 computeSteps+visibleTicks 均值 ≤0.3ms', () => {
    const buffers = {
      minor: new Float32Array(512),
      major: new Float32Array(128)
    };
    const zooms = [0.25, 1, 4, 16];
    // 预热
    for (let i = 0; i < 50; i += 1) {
      const steps = computeSteps(zooms[i % zooms.length]);
      visibleTicks({ from: -2000, to: 4000 }, steps, buffers);
    }
    const n = 1000;
    const t0 = performance.now();
    for (let i = 0; i < n; i += 1) {
      const steps = computeSteps(zooms[i % zooms.length]);
      visibleTicks({ from: -2000, to: 4000 }, steps, buffers);
    }
    const avg = (performance.now() - t0) / n;
    expect(avg).toBeLessThanOrEqual(0.3);
  });
});
