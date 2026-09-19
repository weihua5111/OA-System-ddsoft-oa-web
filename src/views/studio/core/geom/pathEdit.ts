/**
 * 路径锚点编辑纯函数（文档 07 §1.2 / M9 二期）。
 * 加锚点走 de Casteljau，形状不变。
 *
 * 20260918-chenweihua
 */

import { nextId } from '../id';
import type { Point } from '../../types/geometry';
import type { PathAnchor, SubPath } from '../../types/schema';
import { splitCubic } from './bezier';
import type { CubicSeg } from './types';

function cloneAnchor(a: PathAnchor): PathAnchor {
  return {
    id: a.id,
    x: a.x,
    y: a.y,
    hIn: a.hIn ? { ...a.hIn } : null,
    hOut: a.hOut ? { ...a.hOut } : null,
    smooth: a.smooth
  };
}

export function cloneSubPath(sub: SubPath): SubPath {
  return { id: sub.id, closed: sub.closed, anchors: sub.anchors.map(cloneAnchor) };
}

function abs(a: PathAnchor, h: Point | null): Point {
  if (!h) return { x: a.x, y: a.y };
  return { x: a.x + h.x, y: a.y + h.y };
}

function rel(origin: Point, p: Point): Point {
  return { x: p.x - origin.x, y: p.y - origin.y };
}

function toSeg(a: PathAnchor, b: PathAnchor): CubicSeg {
  return {
    p0: { x: a.x, y: a.y },
    p1: abs(a, a.hOut),
    p2: abs(b, b.hIn),
    p3: { x: b.x, y: b.y }
  };
}

function nearlyZero(p: Point): boolean {
  return Math.hypot(p.x, p.y) < 1e-4;
}

/**
 * 在第 index 段的参数 t 处插入锚点。
 * index 指向段起点锚点；闭合路径最后一段连回 0。
 */
export function insertAnchor(sub: SubPath, index: number, t: number): SubPath {
  const next = cloneSubPath(sub);
  const n = next.anchors.length;
  if (n < 2 || t <= 0.001 || t >= 0.999) return next;
  const end = next.closed ? (index + 1) % n : index + 1;
  if (!next.closed && end >= n) return next;
  const a = next.anchors[index];
  const b = next.anchors[end];
  const [left, right] = splitCubic(toSeg(a, b), t);
  const mid = left.p3;
  const hIn = rel(mid, left.p2);
  const hOut = rel(mid, right.p1);
  a.hOut = nearlyZero(rel(a, left.p1)) ? null : rel({ x: a.x, y: a.y }, left.p1);
  b.hIn = nearlyZero(rel(b, right.p2)) ? null : rel({ x: b.x, y: b.y }, right.p2);
  const created: PathAnchor = {
    id: nextId('an'),
    x: mid.x,
    y: mid.y,
    hIn: nearlyZero(hIn) ? null : hIn,
    hOut: nearlyZero(hOut) ? null : hOut,
    smooth: !nearlyZero(hIn) && !nearlyZero(hOut)
  };
  const insertAt = end === 0 ? n : end;
  next.anchors.splice(insertAt, 0, created);
  return next;
}

/** 删除指定锚点。闭合路径少于 3 点则改为开放；开放少于 2 点则清空该子路径锚点。 */
export function removeAnchors(sub: SubPath, ids: ReadonlySet<string>): SubPath {
  const next = cloneSubPath(sub);
  next.anchors = next.anchors.filter(a => !ids.has(a.id));
  if (next.closed && next.anchors.length < 3) next.closed = false;
  return next;
}

/** 平滑开关：开启时把出手柄镜像到入手柄（保持入手柄长度）。 */
export function toggleSmooth(anchor: PathAnchor): PathAnchor {
  const next = cloneAnchor(anchor);
  next.smooth = !next.smooth;
  if (next.smooth && next.hOut) {
    const len = next.hIn ? Math.hypot(next.hIn.x, next.hIn.y) : Math.hypot(next.hOut.x, next.hOut.y);
    const src = Math.hypot(next.hOut.x, next.hOut.y) || 1;
    const s = len / src;
    next.hIn = { x: -next.hOut.x * s, y: -next.hOut.y * s };
  }
  return next;
}

/**
 * 拖手柄。smooth 且未按 Alt 时，对侧按切线镜像（保留对侧长度）。
 * which='in' | 'out'，offset 为相对锚点的新手柄。
 */
export function dragHandle(anchor: PathAnchor, which: 'in' | 'out', offset: Point, altBreak: boolean): PathAnchor {
  const next = cloneAnchor(anchor);
  if (altBreak) next.smooth = false;
  if (which === 'out') next.hOut = offset;
  else next.hIn = offset;
  if (next.smooth && !altBreak) {
    const src = which === 'out' ? next.hOut : next.hIn;
    const other = which === 'out' ? next.hIn : next.hOut;
    if (src) {
      const srcLen = Math.hypot(src.x, src.y) || 1;
      const keep = other ? Math.hypot(other.x, other.y) : srcLen;
      const mirrored = { x: (-src.x / srcLen) * keep, y: (-src.y / srcLen) * keep };
      if (which === 'out') next.hIn = mirrored;
      else next.hOut = mirrored;
    }
  }
  return next;
}

/** 在锚点处断开：闭合路径变为开放（该点成为终点）；开放路径拆成两条子路径。 */
export function breakAt(sub: SubPath, anchorId: string): SubPath[] {
  const idx = sub.anchors.findIndex(a => a.id === anchorId);
  if (idx < 0) return [cloneSubPath(sub)];
  if (sub.closed) {
    const rotated = [...sub.anchors.slice(idx), ...sub.anchors.slice(0, idx)].map(cloneAnchor);
    return [{ id: sub.id, closed: false, anchors: rotated }];
  }
  if (idx <= 0 || idx >= sub.anchors.length - 1) return [cloneSubPath(sub)];
  const left = sub.anchors.slice(0, idx + 1).map(cloneAnchor);
  const right = sub.anchors.slice(idx).map(cloneAnchor);
  right[0] = { ...right[0], id: nextId('an') };
  return [
    { id: sub.id, closed: false, anchors: left },
    { id: nextId('sp'), closed: false, anchors: right }
  ];
}

/** 开放路径首尾合并为闭合。点数 < 3 则不变。 */
export function closeSubPath(sub: SubPath): SubPath {
  const next = cloneSubPath(sub);
  if (next.anchors.length >= 3) next.closed = true;
  return next;
}
