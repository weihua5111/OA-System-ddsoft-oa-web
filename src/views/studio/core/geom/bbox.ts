/**
 * 三次贝塞尔精确轴对齐包围盒（文档 07 §1.3 / P9-03）。
 * 对 x/y 分别解 B'(t)=0 的二次极值，再与端点取 min/max —— 不采样。
 *
 * 20260918-chenweihua
 */

import type { Rect } from '../../types/geometry';
import type { CubicSeg } from './types';

/** 解 at² + bt + c = 0，收集 t∈(0,1) */
function roots01(a: number, b: number, c: number, out: number[]): void {
  const eps = 1e-12;
  if (Math.abs(a) < eps) {
    if (Math.abs(b) < eps) return;
    const t = -c / b;
    if (t > 0 && t < 1) out.push(t);
    return;
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) return;
  const s = Math.sqrt(disc);
  const t1 = (-b + s) / (2 * a);
  const t2 = (-b - s) / (2 * a);
  if (t1 > 0 && t1 < 1) out.push(t1);
  if (t2 > 0 && t2 < 1) out.push(t2);
}

function evalAxis(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

/** 单段精确 bbox */
export function bboxOfCubic(seg: CubicSeg): Rect {
  const ts: number[] = [0, 1];
  const dx0 = seg.p1.x - seg.p0.x;
  const dx1 = seg.p2.x - seg.p1.x;
  const dx2 = seg.p3.x - seg.p2.x;
  roots01(3 * (dx0 - 2 * dx1 + dx2), 6 * (dx1 - dx0), 3 * dx0, ts);

  const dy0 = seg.p1.y - seg.p0.y;
  const dy1 = seg.p2.y - seg.p1.y;
  const dy2 = seg.p3.y - seg.p2.y;
  roots01(3 * (dy0 - 2 * dy1 + dy2), 6 * (dy1 - dy0), 3 * dy0, ts);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const t of ts) {
    const x = evalAxis(seg.p0.x, seg.p1.x, seg.p2.x, seg.p3.x, t);
    const y = evalAxis(seg.p0.y, seg.p1.y, seg.p2.y, seg.p3.y, t);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return {
    left: minX,
    top: minY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY)
  };
}

/** 多段并集 bbox */
export function bboxOfCubics(segs: CubicSeg[]): Rect | null {
  if (segs.length === 0) return null;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const seg of segs) {
    const b = bboxOfCubic(seg);
    const r = b.left + b.width;
    const bot = b.top + b.height;
    if (b.left < left) left = b.left;
    if (b.top < top) top = b.top;
    if (r > right) right = r;
    if (bot > bottom) bottom = bot;
  }
  return { left, top, width: right - left, height: bottom - top };
}
