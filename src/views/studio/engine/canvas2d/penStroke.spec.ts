/**
 * 画笔折线单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  PEN_MAX_DRAFT_POINTS,
  appendPenDraftPoint,
  appendPenDraftSample,
  distToSeg,
  fitPenStrokeToCanvas,
  flattenLocalPoints,
  flattenLocalPressures,
  hitPenStroke,
  penBoundsWorld,
  penPathLength,
  penSimplifyEps,
  shouldDiscardPenStroke,
  shouldSamplePenPoint,
  simplifyPenSamples,
  simplifyPenWorld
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

  // —— 压感管线（D3-3.22，20260930-chenweihua）——

  it('simplifyPenSamples 与 simplifyPenWorld 保留同一点集且压力平行', () => {
    const samples = [
      { x: 0, y: 0, p: 1 },
      { x: 1, y: 0.01, p: 0.8 },
      { x: 2, y: 0, p: 0.5 },
      { x: 10, y: 0, p: 0.2 }
    ];
    const plain = simplifyPenWorld(samples, 1, 0.8);
    const kept = simplifyPenSamples(samples, 1, 0.8);
    expect(kept.length).toBe(plain.length);
    expect(kept[0]).toEqual({ x: 0, y: 0, p: 1 });
    expect(kept[kept.length - 1]!.p).toBe(0.2);
    for (let i = 0; i < kept.length; i += 1) {
      expect(kept[i]!.x).toBe(plain[i]!.x);
      expect(kept[i]!.y).toBe(plain[i]!.y);
    }
  });

  it('appendPenDraftSample 触顶抽稀后追加，压力同步过滤', () => {
    const draft: { x: number; y: number; p: number }[] = [];
    for (let i = 0; i < PEN_MAX_DRAFT_POINTS; i += 1) {
      draft.push({ x: i, y: Math.sin(i) * 0.01, p: 0.3 + (i % 7) / 10 });
    }
    const next = appendPenDraftSample(draft, { x: PEN_MAX_DRAFT_POINTS + 10, y: 0, p: 0.9 }, 1, 0.8);
    expect(next.length).toBeLessThanOrEqual(PEN_MAX_DRAFT_POINTS);
    expect(next[next.length - 1]).toEqual({ x: PEN_MAX_DRAFT_POINTS + 10, y: 0, p: 0.9 });
    for (const s of next) {
      expect(s.p).toBeGreaterThanOrEqual(0);
      expect(s.p).toBeLessThanOrEqual(1);
    }
  });

  it('flattenLocalPressures 与点位一一对应、保留两位精度', () => {
    const samples = [
      { x: 0, y: 0, p: 1 },
      { x: 5, y: 4, p: 0.33333 },
      { x: 9, y: 8, p: 0 }
    ];
    expect(flattenLocalPressures(samples)).toEqual([1, 0.33, 0]);
  });

  it('fitPenStrokeToCanvas 泛型保留压力字段', () => {
    const samples = [{ x: -10, y: 5, p: 0.7 }];
    const { points } = fitPenStrokeToCanvas(samples, 2, { width: 1000, height: 800 });
    expect(points[0]!.p).toBe(0.7);
  });
});
