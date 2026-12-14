/**
 * Douglas-Peucker 折线简化（文档 07 §1.3 / 布尔出口）。
 * 20260918-chenweihua
 *
 * D3-3.22（20260930-chenweihua）：新增 simplifyKeep 暴露保留索引，
 * 供画笔压感（pressure）与点位平行数组同步过滤，simplify 行为不变。
 */

import type { Point } from '../../types/geometry';

function perpDist2(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-18) {
    const ex = p.x - a.x;
    const ey = p.y - a.y;
    return ex * ex + ey * ey;
  }
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  const ex = p.x - projX;
  const ey = p.y - projY;
  return ex * ex + ey * ey;
}

function dp(pts: readonly Point[], first: number, last: number, tol2: number, keep: Uint8Array): void {
  if (last <= first + 1) return;
  let maxD = 0;
  let idx = first;
  const a = pts[first];
  const b = pts[last];
  for (let i = first + 1; i < last; i++) {
    const d = perpDist2(pts[i], a, b);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > tol2) {
    keep[idx] = 1;
    dp(pts, first, idx, tol2, keep);
    dp(pts, idx, last, tol2, keep);
  }
}

/**
 * 计算保留索引（1=保留），两端恒保留。用于与点位平行的数据（如画笔压力）
 * 做同步过滤。入参只读，便于直接传 readonly 采样数组（如 PenSample[]）。
 * 20260930-chenweihua
 */
export function simplifyKeep(pts: readonly Point[], tol: number): Uint8Array {
  if (pts.length < 3) {
    const all = new Uint8Array(pts.length);
    all.fill(1);
    return all;
  }
  const tol2 = tol * tol;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  dp(pts, 0, pts.length - 1, tol2, keep);
  return keep;
}

/** 简化折线；点数 < 3 原样返回。闭合环由调用方保证首尾点相同或另行处理。 */
export function simplify(pts: readonly Point[], tol: number): Point[] {
  const keep = simplifyKeep(pts, tol);
  let count = 0;
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) count++;
  }
  const out: Point[] = Array.from({ length: count });
  let j = 0;
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out[j++] = { x: pts[i].x, y: pts[i].y };
  }
  return out;
}
