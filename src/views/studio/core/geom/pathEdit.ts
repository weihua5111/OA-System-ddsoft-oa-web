/**
 * 路径锚点编辑纯函数（文档 07 §1.2 / M9 二期）。
 * 加锚点走 de Casteljau，形状不变。
 *
 * 20260918-chenweihua
 * 20260924-chenweihua：角点/平滑/对称三态（D3.20）。
 */

import { nextId } from '../id';
import type { Point } from '../../types/geometry';
import type { PathAnchor, SubPath } from '../../types/schema';
import { splitCubic } from './bezier';
import { flattenSubPath } from './pathFlat';
import { simplify } from './simplify';
import type { CubicSeg } from './types';

/** 端点类型：角点 / 平滑（独立长度）/ 对称（等长）。文档 11 §7.2 3.20 */
export type AnchorKind = 'corner' | 'smooth' | 'symmetric';

function cloneAnchor(a: PathAnchor): PathAnchor {
  return {
    id: a.id,
    x: a.x,
    y: a.y,
    hIn: a.hIn ? { ...a.hIn } : null,
    hOut: a.hOut ? { ...a.hOut } : null,
    smooth: a.smooth,
    ...(a.symmetric ? { symmetric: true } : {})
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

export function resolveAnchorKind(a: PathAnchor): AnchorKind {
  if (!a.smooth) return 'corner';
  if (a.symmetric) return 'symmetric';
  return 'smooth';
}

/** 无手柄时按邻点合成默认切线手柄（转平滑/对称用） */
function ensureHandles(anchor: PathAnchor, prev?: PathAnchor | null, next?: PathAnchor | null): PathAnchor {
  const out = cloneAnchor(anchor);
  if (out.hIn || out.hOut) return out;
  const px = prev ? prev.x : out.x - 20;
  const py = prev ? prev.y : out.y;
  const nx = next ? next.x : out.x + 20;
  const ny = next ? next.y : out.y;
  const tx = (nx - px) / 6;
  const ty = (ny - py) / 6;
  if (Math.hypot(tx, ty) < 1e-4) {
    out.hOut = { x: 20, y: 0 };
    out.hIn = { x: -20, y: 0 };
  } else {
    out.hOut = { x: tx, y: ty };
    out.hIn = { x: -tx, y: -ty };
  }
  return out;
}

/**
 * 设端点类型。neighbors 用于角点→平滑时合成手柄。
 * 20260924-chenweihua（D3.20）
 */
export function setAnchorKind(
  anchor: PathAnchor,
  kind: AnchorKind,
  neighbors?: { prev?: PathAnchor | null; next?: PathAnchor | null }
): PathAnchor {
  if (kind === 'corner') {
    const next = cloneAnchor(anchor);
    next.smooth = false;
    delete next.symmetric;
    return next;
  }
  const next = ensureHandles(anchor, neighbors?.prev, neighbors?.next);
  next.smooth = true;
  if (kind === 'symmetric') {
    next.symmetric = true;
    const src = next.hOut ?? next.hIn;
    if (src) {
      const len = Math.hypot(src.x, src.y) || 1;
      const ux = src.x / len;
      const uy = src.y / len;
      next.hOut = { x: ux * len, y: uy * len };
      next.hIn = { x: -ux * len, y: -uy * len };
    }
  } else {
    delete next.symmetric;
    if (next.hOut) {
      const len = next.hIn ? Math.hypot(next.hIn.x, next.hIn.y) : Math.hypot(next.hOut.x, next.hOut.y);
      const src = Math.hypot(next.hOut.x, next.hOut.y) || 1;
      const s = len / src;
      next.hIn = { x: -next.hOut.x * s, y: -next.hOut.y * s };
    }
  }
  return next;
}

/** 角点 → 平滑 → 对称 → 角点 */
export function cycleAnchorKind(
  anchor: PathAnchor,
  neighbors?: { prev?: PathAnchor | null; next?: PathAnchor | null }
): PathAnchor {
  const order: AnchorKind[] = ['corner', 'smooth', 'symmetric'];
  const i = (order.indexOf(resolveAnchorKind(anchor)) + 1) % order.length;
  return setAnchorKind(anchor, order[i]!, neighbors);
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
  if (anchor.smooth) return setAnchorKind(anchor, 'corner');
  return setAnchorKind(anchor, 'smooth');
}

/**
 * 拖手柄。smooth/symmetric 且未按 Alt 时，对侧按切线镜像。
 * symmetric 时等长；smooth 时保留对侧长度。
 * which='in' | 'out'，offset 为相对锚点的新手柄。
 */
export function dragHandle(anchor: PathAnchor, which: 'in' | 'out', offset: Point, altBreak: boolean): PathAnchor {
  const next = cloneAnchor(anchor);
  if (altBreak) {
    next.smooth = false;
    delete next.symmetric;
  }
  if (which === 'out') next.hOut = offset;
  else next.hIn = offset;
  if (next.smooth && !altBreak) {
    const src = which === 'out' ? next.hOut : next.hIn;
    const other = which === 'out' ? next.hIn : next.hOut;
    if (src) {
      const srcLen = Math.hypot(src.x, src.y) || 1;
      const keep = next.symmetric ? srcLen : other ? Math.hypot(other.x, other.y) : srcLen;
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

/**
 * 反转子路径方向：锚点顺序倒置，并交换出入手柄。
 * 20260924-chenweihua（D3.21）
 */
export function reverseSubPath(sub: SubPath): SubPath {
  const next = cloneSubPath(sub);
  next.anchors.reverse();
  for (const a of next.anchors) {
    const hin = a.hIn;
    a.hIn = a.hOut;
    a.hOut = hin;
  }
  return next;
}

/**
 * 展平后 Douglas-Peucker 简化为折线角点（布尔同口径 tol）。
 * 20260924-chenweihua（D3.21）
 */
export function simplifySubPath(sub: SubPath, tol = 0.2): SubPath {
  if (sub.anchors.length < 3) return cloneSubPath(sub);
  const pts = flattenSubPath(sub, tol);
  const simplified = simplify(pts, tol);
  if (simplified.length < 2) return cloneSubPath(sub);
  const minPts = sub.closed ? 3 : 2;
  if (simplified.length < minPts) return cloneSubPath(sub);
  return {
    id: sub.id,
    closed: sub.closed,
    anchors: simplified.map(p => ({
      id: nextId('an'),
      x: p.x,
      y: p.y,
      hIn: null,
      hOut: null,
      smooth: false
    }))
  };
}

/** 在子路径内对指定锚点应用 map，回写邻居上下文。 */
export function mapAnchorsInSub(
  sub: SubPath,
  ids: ReadonlySet<string>,
  map: (a: PathAnchor, prev: PathAnchor | null, next: PathAnchor | null) => PathAnchor
): SubPath {
  const out = cloneSubPath(sub);
  const n = out.anchors.length;
  for (let i = 0; i < n; i++) {
    const a = out.anchors[i]!;
    if (!ids.has(a.id)) continue;
    const prev = n > 1 ? out.anchors[(i - 1 + n) % n]! : null;
    const next = n > 1 ? out.anchors[(i + 1) % n]! : null;
    const prevA = !sub.closed && i === 0 ? null : prev;
    const nextA = !sub.closed && i === n - 1 ? null : next;
    out.anchors[i] = map(a, prevA, nextA);
  }
  return out;
}
