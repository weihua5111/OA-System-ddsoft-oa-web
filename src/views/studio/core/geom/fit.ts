/**
 * Schneider 风格曲线重拟合（文档 07 §1.4.4 / P9-05）。
 * 误差超限则在最大偏差处二分；深度耗尽时回退为折线三次段（不抛错）。
 *
 * 20260918-chenweihua
 */

import type { Point } from '../../types/geometry';
import { nextId } from '../id';
import type { PathAnchor, SubPath } from '../../types/schema';
import { evalCubic } from './bezier';
import type { CubicSeg } from './types';

const MAX_DEPTH = 12;

function lineCubic(a: Point, b: Point): CubicSeg {
  return {
    p0: { ...a },
    p1: { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 },
    p2: { x: a.x + ((b.x - a.x) * 2) / 3, y: a.y + ((b.y - a.y) * 2) / 3 },
    p3: { ...b }
  };
}

function tangent(pts: Point[], i: number, dir: 1 | -1): Point {
  const j = Math.min(pts.length - 1, Math.max(0, i + dir));
  const dx = pts[j].x - pts[i].x;
  const dy = pts[j].y - pts[i].y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/** 单段拟合：控制点沿端切线，长度取弦长 1/3 */
function fitOne(pts: Point[], i0: number, i1: number): CubicSeg {
  const a = pts[i0];
  const b = pts[i1];
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const t0 = tangent(pts, i0, 1);
  const t1 = tangent(pts, i1, -1);
  const len = dist / 3;
  return {
    p0: { ...a },
    p1: { x: a.x + t0.x * len, y: a.y + t0.y * len },
    p2: { x: b.x + t1.x * len, y: b.y + t1.y * len },
    p3: { ...b }
  };
}

function maxDev(pts: Point[], i0: number, i1: number, seg: CubicSeg): { err: number; index: number } {
  let err = 0;
  let index = i0;
  const span = Math.max(1, i1 - i0);
  for (let i = i0; i <= i1; i++) {
    const t = (i - i0) / span;
    const q = evalCubic(seg, t);
    const d = Math.hypot(q.x - pts[i].x, q.y - pts[i].y);
    if (d > err) {
      err = d;
      index = i;
    }
  }
  return { err, index };
}

function fitRange(pts: Point[], i0: number, i1: number, err: number, depth: number, out: CubicSeg[]): void {
  if (i1 <= i0) return;
  if (i1 === i0 + 1 || depth >= MAX_DEPTH) {
    out.push(lineCubic(pts[i0], pts[i1]));
    return;
  }
  const seg = fitOne(pts, i0, i1);
  const worst = maxDev(pts, i0, i1, seg);
  if (worst.err <= err || worst.index <= i0 || worst.index >= i1) {
    out.push(seg);
    return;
  }
  fitRange(pts, i0, worst.index, err, depth + 1, out);
  fitRange(pts, worst.index, i1, err, depth + 1, out);
}

/**
 * 折线 → 三次段。点数 < 2 返回空；拟合失败已在深度上限回退折线，不抛错。
 */
export function fitCubic(pts: Point[], err = 0.5): CubicSeg[] {
  if (pts.length < 2) return [];
  const out: CubicSeg[] = [];
  fitRange(pts, 0, pts.length - 1, err, 0, out);
  return out;
}

/** 三次段还原为锚点。相邻段端点重合；手柄为相对偏移。 */
export function cubicsToSubPath(segs: CubicSeg[], closed: boolean): SubPath {
  if (segs.length === 0) return { id: nextId('sp'), closed, anchors: [] };
  const anchors: PathAnchor[] = [];
  const first = segs[0];
  anchors.push({
    id: nextId('an'),
    x: first.p0.x,
    y: first.p0.y,
    hIn: null,
    hOut: { x: first.p1.x - first.p0.x, y: first.p1.y - first.p0.y },
    smooth: true
  });
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const prev = anchors[anchors.length - 1];
    if (i > 0) {
      prev.hOut = { x: seg.p1.x - prev.x, y: seg.p1.y - prev.y };
    }
    const isLast = i === segs.length - 1;
    if (isLast && closed) {
      anchors[0].hIn = { x: seg.p2.x - anchors[0].x, y: seg.p2.y - anchors[0].y };
      break;
    }
    anchors.push({
      id: nextId('an'),
      x: seg.p3.x,
      y: seg.p3.y,
      hIn: { x: seg.p2.x - seg.p3.x, y: seg.p2.y - seg.p3.y },
      hOut: null,
      smooth: true
    });
  }
  return { id: nextId('sp'), closed, anchors };
}
