/**
 * computeMeasure 单测：尺寸、原点、两框间距、Alt 画布四边距。
 * 20260918-chenweihua
 * 20260922-chenweihua Alt 四边距。
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import { boxEdgeMarks, computeMeasure } from './measure';

const A: Rect = { left: 0, top: 0, width: 100, height: 80 };
const B: Rect = { left: 150, top: 0, width: 50, height: 80 };
const C: Rect = { left: 0, top: 120, width: 100, height: 40 };
const PAGE: Rect = { left: 0, top: 0, width: 1000, height: 800 };

describe('core/measure', () => {
  it('无 target 且无选区返回空', () => {
    expect(computeMeasure({ reference: null, target: null })).toEqual([]);
  });

  it('无选区：尺寸 + 到原点（无 page 兜底）', () => {
    const box: Rect = { left: 40, top: 30, width: 20, height: 10 };
    const marks = computeMeasure({ reference: null, target: box });
    expect(marks.every(m => m.dashed === true)).toBe(true);
    const gaps = marks.map(m => ({ axis: m.axis, gap: m.gap }));
    expect(gaps).toContainEqual({ axis: 'x', gap: 20 });
    expect(gaps).toContainEqual({ axis: 'y', gap: 10 });
    expect(gaps).toContainEqual({ axis: 'x', gap: 40 });
    expect(gaps).toContainEqual({ axis: 'y', gap: 30 });
  });

  it('有选区空悬停 + page：只画选区到画布四边', () => {
    const marks = computeMeasure({
      reference: { left: 100, top: 50, width: 80, height: 60 },
      target: null,
      page: PAGE
    });
    expect(marks).toHaveLength(4);
    expect(marks.every(m => m.kind === 'page' && m.dashed)).toBe(true);
  });

  it('无选区 + page：尺寸 + 画布四边距', () => {
    const box: Rect = { left: 40, top: 30, width: 20, height: 10 };
    const marks = computeMeasure({ reference: null, target: box, page: PAGE });
    expect(marks.filter(m => m.kind === 'page')).toHaveLength(4);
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

  it('同框：尺寸 + 四边距', () => {
    const marks = computeMeasure({ reference: A, target: { ...A }, page: PAGE });
    expect(marks.filter(m => m.kind !== 'page')).toHaveLength(2);
    expect(marks.filter(m => m.kind === 'page')).toHaveLength(4);
  });

  it('boxEdgeMarks 给出四边边长', () => {
    const marks = boxEdgeMarks({ left: 10, top: 20, width: 100, height: 80 });
    expect(marks).toHaveLength(4);
    expect(marks.every(m => m.dashed && m.related)).toBe(true);
    expect(marks.filter(m => m.axis === 'x').map(m => m.gap)).toEqual([100, 100]);
    expect(marks.filter(m => m.axis === 'y').map(m => m.gap)).toEqual([80, 80]);
  });

  it('boxEdgeMarks 零尺寸为空', () => {
    expect(boxEdgeMarks({ left: 0, top: 0, width: 0, height: 10 })).toEqual([]);
  });

  it('数值与世界坐标一致（缩放无关——内核只吃世界坐标）', () => {
    const ref: Rect = { left: 10.5, top: 20, width: 30, height: 40 };
    const tgt: Rect = { left: 50.5, top: 20, width: 10, height: 40 };
    const marks = computeMeasure({ reference: ref, target: tgt });
    const x = marks.find(m => m.axis === 'x' && m.from === 40.5);
    expect(x?.gap).toBe(10);
  });
});
