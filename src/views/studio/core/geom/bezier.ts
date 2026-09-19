/**
 * 三次贝塞尔纯函数工具集（文档 07 §1.3 / P9-01）。
 *
 * 依赖：core/geom/types
 * 被依赖：flatten、bbox、toVector、path 编辑
 * 约束：无 Vue / DOM；全部 O(1) 段级运算。
 * 20260918-chenweihua
 */

import type { Point } from '../../types/geometry';
import type { CubicSeg } from './types';

function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** 段上参数 t∈[0,1] 的点 */
export function evalCubic(seg: CubicSeg, t: number): Point {
  const a = lerp(seg.p0, seg.p1, t);
  const b = lerp(seg.p1, seg.p2, t);
  const c = lerp(seg.p2, seg.p3, t);
  const d = lerp(a, b, t);
  const e = lerp(b, c, t);
  return lerp(d, e, t);
}

/**
 * de Casteljau 分割：左右两段与原曲线几何重合（浮点误差除外）。
 * 用于「加锚点形状不变」。
 */
export function splitCubic(seg: CubicSeg, t: number): [CubicSeg, CubicSeg] {
  const clamped = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const a = lerp(seg.p0, seg.p1, clamped);
  const b = lerp(seg.p1, seg.p2, clamped);
  const c = lerp(seg.p2, seg.p3, clamped);
  const d = lerp(a, b, clamped);
  const e = lerp(b, c, clamped);
  const f = lerp(d, e, clamped);
  return [
    { p0: { ...seg.p0 }, p1: a, p2: d, p3: f },
    { p0: f, p1: e, p2: c, p3: { ...seg.p3 } }
  ];
}

/** 一阶导数 B'(t)（未归一化切线） */
export function cubicDerivative(seg: CubicSeg, t: number): Point {
  const mt = 1 - t;
  const x =
    3 * mt * mt * (seg.p1.x - seg.p0.x) + 6 * mt * t * (seg.p2.x - seg.p1.x) + 3 * t * t * (seg.p3.x - seg.p2.x);
  const y =
    3 * mt * mt * (seg.p1.y - seg.p0.y) + 6 * mt * t * (seg.p2.y - seg.p1.y) + 3 * t * t * (seg.p3.y - seg.p2.y);
  return { x, y };
}

/**
 * 最近点（采样 + 局部牛顿精炼）。命中测试 / 路径吸附用。
 * 采样步数固定，避免病态曲线拖垮帧预算。
 */
export function closestPoint(seg: CubicSeg, p: Point, samples = 32): { t: number; dist: number; point: Point } {
  let bestT = 0;
  let bestDist = Infinity;
  let bestPt = seg.p0;
  const steps = Math.max(8, samples);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const q = evalCubic(seg, t);
    const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestT = t;
      bestPt = q;
    }
  }
  // 牛顿一步：投影到切线
  for (let k = 0; k < 4; k++) {
    const q = evalCubic(seg, bestT);
    const d1 = cubicDerivative(seg, bestT);
    const num = (p.x - q.x) * d1.x + (p.y - q.y) * d1.y;
    const den = d1.x * d1.x + d1.y * d1.y;
    if (den < 1e-12) break;
    bestT = Math.min(1, Math.max(0, bestT + num / den));
  }
  bestPt = evalCubic(seg, bestT);
  bestDist = Math.hypot(bestPt.x - p.x, bestPt.y - p.y);
  return { t: bestT, dist: bestDist, point: bestPt };
}
