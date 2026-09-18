/**
 * computeMeasure 单测：尺寸、原点偏移、两框间距、同框不重复。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import { computeMeasure } from './measure';

const A: Rect = { left: 0, top: 0, width: 100, height: 80 };
const B: Rect = { left: 150, top: 0, width: 50, height: 80 };
const C: Rect = { left: 0, top: 120, width: 100, height: 40 };

describe('core/measure', () => {
  it('无 target 返回空', () => {
    expect(computeMeasure({ reference: A, target: null })).toEqual([]);
  });

  it('无选区：尺寸 + 到原点', () => {
    const box: Rect = { left: 40, top: 30, width: 20, height: 10 };
    const marks = computeMeasure({ reference: null, target: box });
    expect(marks.every(m => m.dashed === true)).toBe(true);
    const gaps = marks.map(m => ({ axis: m.axis, gap: m.gap }));
    expect(gaps).toContainEqual({ axis: 'x', gap: 20 });
    expect(gaps).toContainEqual({ axis: 'y', gap: 10 });
    expect(gaps).toContainEqual({ axis: 'x', gap: 40 });
    expect(gaps).toContainEqual({ axis: 'y', gap: 30 });
  });

  it('水平间距：A 在 B 左侧', () => {
    const marks = computeMeasure({ reference: A, target: B });
    const xGap = marks.find(m => m.axis === 'x' && m.from === 100 && m.to === 150);
    expect(xGap).toBeDefined();
    expect(xGap!.gap).toBe(50);
  });

  it('竖直间距：A 在 C 上方', () => {
    const marks = computeMeasure({ reference: A, target: C });
    const yGap = marks.find(m => m.axis === 'y' && m.from === 80 && m.to === 120);
    expect(yGap).toBeDefined();
    expect(yGap!.gap).toBe(40);
  });

  it('同框只出尺寸、不出间距', () => {
    const marks = computeMeasure({ reference: A, target: { ...A } });
    expect(marks).toHaveLength(2);
    expect(marks.map(m => m.gap).sort((a, b) => a - b)).toEqual([80, 100]);
  });

  it('数值与世界坐标一致（缩放无关——内核只吃世界坐标）', () => {
    const ref: Rect = { left: 10.5, top: 20, width: 30, height: 40 };
    const tgt: Rect = { left: 50.5, top: 20, width: 10, height: 40 };
    const marks = computeMeasure({ reference: ref, target: tgt });
    const x = marks.find(m => m.axis === 'x' && m.from === 40.5);
    expect(x?.gap).toBe(10);
  });
});
