/**
 * 画笔折线单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  distToSeg,
  fitPenStrokeToCanvas,
  flattenLocalPoints,
  hitPenStroke,
  penBoundsWorld,
  penPathLength,
  shouldDiscardPenStroke,
  shouldSamplePenPoint,
  appendPenDraftPoint,
  penSimplifyEps,
  simplifyPenWorld,
  PEN_MAX_DRAFT_POINTS
} from './penStroke';

describe('canvas2d/penStroke', () => {
  it('采样阈值随 zoom', () => {
    const a = { x: 0, y: 0 };
    expect(shouldSamplePenPoint(undefined, a, 1)).toBe(true);
    expect(shouldSamplePenPoint(a, { x: 0.5, y: 0 }, 1)).toBe(false);
    expect(shouldSamplePenPoint(a, { x: 2, y: 0 }, 1)).toBe(true);
    expect(shouldSamplePenPoint(a, { x: 0.5, y: 0 }, 0.1)).toBe(false);
  });

  it('distToSeg 端点与中点', () => {
    const a = { x: 0, y: 0 };
    const b = { x: 10, y: 0 };
    expect(distToSeg({ x: 5, y: 3 }, a, b)).toBeCloseTo(3, 5);
    expect(distToSeg({ x: -2, y: 0 }, a, b)).toBeCloseTo(2, 5);
  });

  it('hitPenStroke 段命中 / 空白不中', () => {
    const pts = [0, 0, 100, 0];
    expect(hitPenStroke({ x: 50, y: 22 }, 10, 20, pts, 2, 4)).toBe(true);
    expect(hitPenStroke({ x: 50, y: 40 }, 10, 20, pts, 2, 4)).toBe(false);
  });

  it('penBounds + flattenLocal', () => {
    const pts = [
      { x: 10, y: 20 },
      { x: 30, y: 40 }
    ];
    const b = penBoundsWorld(pts, 4);
    expect(b.left).toBe(8);
    expect(b.top).toBe(18);
    expect(b.width).toBe(24);
    expect(b.height).toBe(24);
    expect(flattenLocalPoints(pts, b.left, b.top)).toEqual([2, 2, 22, 22]);
  });

  it('simplifyPenWorld 保留端点；smoothing 越大越狠', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 1, y: 0.01 },
      { x: 2, y: 0 },
      { x: 10, y: 0 }
    ];
    const lo = simplifyPenWorld(pts, 1, 0);
    const hi = simplifyPenWorld(pts, 1, 1);
    expect(lo[0]).toEqual({ x: 0, y: 0 });
    expect(lo[lo.length - 1]).toEqual({ x: 10, y: 0 });
    expect(penSimplifyEps(1, 1)).toBeGreaterThan(penSimplifyEps(1, 0));
    expect(hi.length).toBeLessThanOrEqual(lo.length);
  });

  it('appendPenDraftPoint 触顶后抽稀再追加', () => {
    const draft: { x: number; y: number }[] = [];
    for (let i = 0; i < PEN_MAX_DRAFT_POINTS; i += 1) {
      draft.push({ x: i, y: Math.sin(i) * 0.01 });
    }
    const next = appendPenDraftPoint(draft, { x: PEN_MAX_DRAFT_POINTS + 10, y: 0 }, 1, 0.8);
    expect(next.length).toBeLessThanOrEqual(PEN_MAX_DRAFT_POINTS);
    expect(next[next.length - 1]!.x).toBe(PEN_MAX_DRAFT_POINTS + 10);
  });

  it('路径总长丢弃误点击，闭环不丢', () => {
    expect(shouldDiscardPenStroke([{ x: 0, y: 0 }])).toBe(true);
    expect(
      shouldDiscardPenStroke([
        { x: 0, y: 0 },
        { x: 1, y: 0 }
      ])
    ).toBe(true);
    // 小圆环：首尾近但路径长
    const ring = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 0.5, y: 0.5 }
    ];
    expect(penPathLength(ring)).toBeGreaterThan(4);
    expect(shouldDiscardPenStroke(ring)).toBe(false);
  });

  it('fitPenStrokeToCanvas 平移后框与点对齐', () => {
    const pts = [
      { x: -20, y: 10 },
      { x: -5, y: 10 }
    ];
    const { points, bounds } = fitPenStrokeToCanvas(pts, 2, { width: 1000, height: 800 });
    expect(bounds.left).toBeGreaterThanOrEqual(0);
    expect(bounds.top).toBeGreaterThanOrEqual(0);
    const flat = flattenLocalPoints(points, bounds.left, bounds.top);
    // 世界还原 = left + local，应落在 bounds 内
    for (let i = 0; i + 1 < flat.length; i += 2) {
      const wx = bounds.left + flat[i]!;
      const wy = bounds.top + flat[i + 1]!;
      expect(wx).toBeGreaterThanOrEqual(bounds.left - 0.5);
      expect(wx).toBeLessThanOrEqual(bounds.left + bounds.width + 0.5);
      expect(wy).toBeGreaterThanOrEqual(bounds.top - 0.5);
      expect(wy).toBeLessThanOrEqual(bounds.top + bounds.height + 0.5);
    }
  });
});
