/**
 * 贝塞尔自适应展平（文档 07 §1.3 / P9-02）。
 *
 * 依赖：bezier、constants.FLATTEN_TOLERANCE
 * 被依赖：bool、命中测试
 * 约束：深度上限 16，防止病态手柄爆炸点数。
 * 20260918-chenweihua
 */

import { FLATTEN_TOLERANCE } from '../constants';
import type { Point } from '../../types/geometry';
import { evalCubic } from './bezier';
import type { CubicSeg } from './types';

const MAX_DEPTH = 16;

/** 弦中点与曲线中点距离平方是否超过 tol² */
function needsSplit(seg: CubicSeg, tol2: number): boolean {
  const mid = evalCubic(seg, 0.5);
  const chordX = (seg.p0.x + seg.p3.x) * 0.5;
  const chordY = (seg.p0.y + seg.p3.y) * 0.5;
  const dx = mid.x - chordX;
  const dy = mid.y - chordY;
  return dx * dx + dy * dy > tol2;
}

function flattenSeg(seg: CubicSeg, tol2: number, depth: number, out: Point[]): void {
  if (depth >= MAX_DEPTH || !needsSplit(seg, tol2)) {
    out.push({ x: seg.p3.x, y: seg.p3.y });
    return;
  }
  // 内联 de Casteljau，避免每次分配两个 CubicSeg 对象
  const t = 0.5;
  const a = { x: (seg.p0.x + seg.p1.x) * t, y: (seg.p0.y + seg.p1.y) * t };
  const b = { x: (seg.p1.x + seg.p2.x) * t, y: (seg.p1.y + seg.p2.y) * t };
  const c = { x: (seg.p2.x + seg.p3.x) * t, y: (seg.p2.y + seg.p3.y) * t };
  const d = { x: (a.x + b.x) * t, y: (a.y + b.y) * t };
  const e = { x: (b.x + c.x) * t, y: (b.y + c.y) * t };
  const f = { x: (d.x + e.x) * t, y: (d.y + e.y) * t };
  flattenSeg({ p0: seg.p0, p1: a, p2: d, p3: f }, tol2, depth + 1, out);
  flattenSeg({ p0: f, p1: e, p2: c, p3: seg.p3 }, tol2, depth + 1, out);
}

/** 单段展平：含起点，不含重复终点外的冗余 */
export function flattenCubic(seg: CubicSeg, tol = FLATTEN_TOLERANCE): Point[] {
  const tol2 = tol * tol;
  const out: Point[] = [{ x: seg.p0.x, y: seg.p0.y }];
  flattenSeg(seg, tol2, 0, out);
  return out;
}

/**
 * 多段折线连接：相邻段共享端点时去重。
 * 返回折线点列（闭合由调用方决定是否再 push 首点）。
 */
export function flattenCubics(segs: CubicSeg[], tol = FLATTEN_TOLERANCE): Point[] {
  if (segs.length === 0) return [];
  const tol2 = tol * tol;
  const out: Point[] = [{ x: segs[0].p0.x, y: segs[0].p0.y }];
  for (const seg of segs) {
    flattenSeg(seg, tol2, 0, out);
  }
  return out;
}
