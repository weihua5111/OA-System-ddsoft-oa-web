/**
 * 20260918-chenweihua
 * 贝塞尔 / 展平 / 包围盒 / 简化单测（文档 20 / M9）。
 */

import { describe, expect, it } from 'vitest';
import { bboxOfCubic } from './bbox';
import { evalCubic, splitCubic } from './bezier';
import { flattenCubic } from './flatten';
import { simplify } from './simplify';
import type { CubicSeg } from './types';

function seg(p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number]): CubicSeg {
  return {
    p0: { x: p0[0], y: p0[1] },
    p1: { x: p1[0], y: p1[1] },
    p2: { x: p2[0], y: p2[1] },
    p3: { x: p3[0], y: p3[1] }
  };
}

describe('splitCubic', () => {
  it('分割后左右段与原点列在采样上重合（偏差 < 1e-6）', () => {
    const s = seg([0, 0], [50, 100], [100, 100], [150, 0]);
    const [left, right] = splitCubic(s, 0.37);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const expected = evalCubic(s, t);
      if (t <= 0.37) {
        const u = t / 0.37;
        const got = evalCubic(left, u);
        expect(Math.hypot(got.x - expected.x, got.y - expected.y)).toBeLessThan(1e-6);
      } else {
        const u = (t - 0.37) / (1 - 0.37);
        const got = evalCubic(right, u);
        expect(Math.hypot(got.x - expected.x, got.y - expected.y)).toBeLessThan(1e-6);
      }
    }
  });
});

describe('flattenCubic', () => {
  it('直线段只产出两端点', () => {
    const s = seg([0, 0], [0, 0], [10, 0], [10, 0]);
    const pts = flattenCubic(s, 0.2);
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[pts.length - 1]).toEqual({ x: 10, y: 0 });
    expect(pts.length).toBeLessThanOrEqual(3);
  });

  it('自适应展平：叶段弦中点与曲线中点偏差 ≤ tol', () => {
    const s = seg([0, 0], [0, 80], [100, 80], [100, 0]);
    const tol = 0.2;
    const pts = flattenCubic(s, tol);
    expect(pts.length).toBeGreaterThan(2);
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[pts.length - 1]).toEqual({ x: 100, y: 0 });
    // 用与实现相同的 mid-point 判据复核：相邻折线点对应叶段应已平坦
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      // 在原曲线上找与弦端点最近的参数，取中点参数处的曲线点近似叶段 mid
      let t0 = 0;
      let t1 = 1;
      let d0 = Infinity;
      let d1 = Infinity;
      for (let k = 0; k <= 64; k++) {
        const t = k / 64;
        const q = evalCubic(s, t);
        const da = Math.hypot(q.x - a.x, q.y - a.y);
        const db = Math.hypot(q.x - b.x, q.y - b.y);
        if (da < d0) {
          d0 = da;
          t0 = t;
        }
        if (db < d1) {
          d1 = db;
          t1 = t;
        }
      }
      const tm = (t0 + t1) / 2;
      const mid = evalCubic(s, tm);
      const chordX = (a.x + b.x) / 2;
      const chordY = (a.y + b.y) / 2;
      expect(Math.hypot(mid.x - chordX, mid.y - chordY)).toBeLessThanOrEqual(tol + 0.05);
    }
  });
});

describe('bboxOfCubic', () => {
  it('直线 bbox 等于端点盒', () => {
    const s = seg([10, 20], [10, 20], [40, 60], [40, 60]);
    const b = bboxOfCubic(s);
    expect(b.left).toBeCloseTo(10, 6);
    expect(b.top).toBeCloseTo(20, 6);
    expect(b.width).toBeCloseTo(30, 6);
    expect(b.height).toBeCloseTo(40, 6);
  });

  it('拱形曲线 bbox 含极值（高于端点）', () => {
    const s = seg([0, 0], [0, 100], [100, 100], [100, 0]);
    const b = bboxOfCubic(s);
    expect(b.top).toBeLessThan(1);
    expect(b.top + b.height).toBeGreaterThan(70);
  });
});

describe('simplify', () => {
  it('共线点被压掉', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 }
    ];
    const out = simplify(pts, 0.01);
    expect(out).toEqual([
      { x: 0, y: 0 },
      { x: 3, y: 0 }
    ]);
  });
});
