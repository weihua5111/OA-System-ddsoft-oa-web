/**
 * SubPath ↔ 展平折线 / CubicSeg（布尔与命中共用）。
 * 20260918-chenweihua
 */

import type { Point } from '../../types/geometry';
import type { PathAnchor, SubPath } from '../../types/schema';
import { flattenCubics } from './flatten';
import type { CubicSeg } from './types';

function absHandle(a: PathAnchor, h: { x: number; y: number } | null): Point {
  if (!h) return { x: a.x, y: a.y };
  return { x: a.x + h.x, y: a.y + h.y };
}

/** 子路径拆成三次段（直线用退化手柄） */
export function subPathToCubics(sub: SubPath): CubicSeg[] {
  const anchors = sub.anchors;
  if (anchors.length < 2) return [];
  const n = anchors.length;
  const count = sub.closed ? n : n - 1;
  const segs: CubicSeg[] = [];
  for (let i = 0; i < count; i++) {
    const a = anchors[i];
    const b = anchors[(i + 1) % n];
    const p0 = { x: a.x, y: a.y };
    const p3 = { x: b.x, y: b.y };
    const p1 = absHandle(a, a.hOut);
    const p2 = absHandle(b, b.hIn);
    segs.push({ p0, p1, p2, p3 });
  }
  return segs;
}

/** 展平一条子路径为折线；闭合时不重复压入首点（clipper 自行闭合） */
export function flattenSubPath(sub: SubPath, tol: number): Point[] {
  const segs = subPathToCubics(sub);
  if (segs.length === 0) {
    return sub.anchors.map(a => ({ x: a.x, y: a.y }));
  }
  return flattenCubics(segs, tol);
}

/** 整节点：多子路径 → 多环 */
export function flattenSubPaths(subPaths: SubPath[], tol: number): Point[][] {
  return subPaths.map(sp => flattenSubPath(sp, tol)).filter(ring => ring.length >= 3);
}
