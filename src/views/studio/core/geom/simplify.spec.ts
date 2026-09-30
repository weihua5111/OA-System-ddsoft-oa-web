/**
 * Douglas-Peucker 简化（simplify / simplifyKeep）单测。20260930-chenweihua
 * simplifyKeep 为 D3-3.22 画笔压感同步过滤新增，须与 simplify 保留点集一致。
 */

import { describe, expect, it } from 'vitest';
import type { Point } from '../../types/geometry';
import { simplify, simplifyKeep } from './simplify';

describe('core/geom/simplify', () => {
  it('simplifyKeep 与 simplify 保留点集一致', () => {
    const pts: Point[] = [
      { x: 0, y: 0 },
      { x: 2, y: 0.1 },
      { x: 5, y: 0 },
      { x: 8, y: 3 },
      { x: 10, y: 0 }
    ];
    const keep = simplifyKeep(pts, 0.5);
    const out = simplify(pts, 0.5);
    const keptIdx = pts.map((_, i) => (keep[i] ? i : -1)).filter(i => i >= 0);
    expect(keptIdx.length).toBe(out.length);
    for (let i = 0; i < out.length; i += 1) {
      expect(out[i]).toEqual(pts[keptIdx[i]!]);
    }
  });

  it('点数不足 3 全部保留，端点恒保留', () => {
    const two: Point[] = [
      { x: 0, y: 0 },
      { x: 1, y: 1 }
    ];
    expect([...simplifyKeep(two, 0.01)]).toEqual([1, 1]);
    const five: Point[] = [
      { x: 0, y: 0 },
      { x: 1, y: 100 },
      { x: 2, y: -100 },
      { x: 3, y: 100 },
      { x: 4, y: 0 }
    ];
    const keep = simplifyKeep(five, 1000);
    expect(keep[0]).toBe(1);
    expect(keep[keep.length - 1]).toBe(1);
  });

  it('容差越大保留越少（单调不增）', () => {
    const pts: Point[] = [];
    for (let i = 0; i <= 20; i += 1) {
      pts.push({ x: i, y: Math.sin(i * 0.4) * 10 });
    }
    const lo = simplify(pts, 0.1).length;
    const hi = simplify(pts, 5).length;
    expect(hi).toBeLessThanOrEqual(lo);
    expect(lo).toBeGreaterThanOrEqual(2);
  });
});
