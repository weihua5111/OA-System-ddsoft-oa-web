/**
 * 布尔运算（文档 07 §1.4 / P9-04）：flatten → clipper → simplify。
 *
 * 依赖：clipper-lib、constants、toVector、pathFlat、simplify、id
 * 被依赖：stores/document
 * 约束：纯函数；结果为折线锚点；空结果返回 subPaths=[] 的 vector（不删对象）。
 * 20260918-chenweihua
 */

import ClipperLib from 'clipper-lib';
import { BOOL_SCALE, FLATTEN_TOLERANCE } from '../constants';
import { nextId } from '../id';
import type { Point, Rect } from '../../types/geometry';
import type { BoolOp, ComponentSchema, PathAnchor, SubPath, VectorNode } from '../../types/schema';
import { flattenSubPaths } from './pathFlat';
import { simplify } from './simplify';
import { toVector } from './toVector';

type ClipPoint = { X: number; Y: number };

const CLIP_TYPE: Record<BoolOp, number> = {
  union: ClipperLib.ClipType.ctUnion,
  subtract: ClipperLib.ClipType.ctDifference,
  intersect: ClipperLib.ClipType.ctIntersection,
  exclude: ClipperLib.ClipType.ctXor
};

/** 世界点 → 节点局部（localToWorld 的逆） */
export function worldToLocalPoint(world: Point, node: ComponentSchema): Point {
  const rad = -((node.rotate || 0) * Math.PI) / 180;
  const cx = node.left + node.width / 2;
  const cy = node.top + node.height / 2;
  const dx = world.x - cx;
  const dy = world.y - cy;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: node.width / 2 + dx * cos - dy * sin,
    y: node.height / 2 + dx * sin + dy * cos
  };
}

/** 局部点 → 世界（绕节点中心旋转，与 es-drager 视觉一致） */
export function localToWorld(lx: number, ly: number, node: ComponentSchema): Point {
  const rad = ((node.rotate || 0) * Math.PI) / 180;
  if (!rad) return { x: node.left + lx, y: node.top + ly };
  const cx = node.left + node.width / 2;
  const cy = node.top + node.height / 2;
  const dx = lx - node.width / 2;
  const dy = ly - node.height / 2;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
}

function ringsInWorld(node: VectorNode, tol: number): Point[][] {
  const localRings = flattenSubPaths(node.subPaths, tol);
  return localRings.map(ring => ring.map(p => localToWorld(p.x, p.y, node)));
}

function toClipPaths(rings: Point[][]): ClipPoint[][] {
  return rings.map(ring =>
    ring.map(p => ({
      X: Math.round(p.x * BOOL_SCALE),
      Y: Math.round(p.y * BOOL_SCALE)
    }))
  );
}

function fromClipPaths(paths: ClipPoint[][], tol: number): Point[][] {
  const out: Point[][] = [];
  for (const path of paths) {
    if (!path || path.length < 3) continue;
    const pts = path.map(p => ({ x: p.X / BOOL_SCALE, y: p.Y / BOOL_SCALE }));
    const simplified = simplify(pts, tol);
    if (simplified.length >= 3) out.push(simplified);
  }
  return out;
}

function ringBounds(rings: Point[][]): Rect | null {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  let any = false;
  for (const ring of rings) {
    for (const p of ring) {
      any = true;
      if (p.x < left) left = p.x;
      if (p.y < top) top = p.y;
      if (p.x > right) right = p.x;
      if (p.y > bottom) bottom = p.y;
    }
  }
  if (!any) return null;
  return { left, top, width: right - left, height: bottom - top };
}

function ringsToSubPaths(rings: Point[][], origin: Point): SubPath[] {
  return rings.map(ring => {
    const anchors: PathAnchor[] = ring.map(p => ({
      id: nextId('an'),
      x: p.x - origin.x,
      y: p.y - origin.y,
      hIn: null,
      hOut: null,
      smooth: false
    }));
    return { id: nextId('sp'), closed: true, anchors };
  });
}

/** 两路 clipper：subj 为 subject，clip 为 clip（差集语义） */
function executeClip(subj: Point[][], clip: Point[][], op: BoolOp, tol: number): Point[][] {
  const cpr = new ClipperLib.Clipper();
  const subjPaths = toClipPaths(subj);
  const clipPaths = toClipPaths(clip);
  if (subjPaths.length) cpr.AddPaths(subjPaths, ClipperLib.PolyType.ptSubject, true);
  if (clipPaths.length) cpr.AddPaths(clipPaths, ClipperLib.PolyType.ptClip, true);
  const solution = new ClipperLib.Paths() as ClipPoint[][];
  const ok = cpr.Execute(
    CLIP_TYPE[op],
    solution,
    ClipperLib.PolyFillType.pftNonZero,
    ClipperLib.PolyFillType.pftNonZero
  );
  if (!ok) return [];
  return fromClipPaths(solution, tol);
}

/**
 * 对 ≥2 个节点做布尔。左结合：(((A op B) op C) …)。
 * 样式 / 名称取自第一个可转曲节点；结果放在并集包围盒上。
 */
export function booleanOperate(nodes: ComponentSchema[], op: BoolOp, opts?: { tol?: number }): VectorNode | null {
  if (nodes.length < 2) return null;
  const tol = opts?.tol ?? FLATTEN_TOLERANCE;

  const vectors: VectorNode[] = [];
  for (const node of nodes) {
    const v = toVector(node);
    if (!v) return null;
    vectors.push(v);
  }

  let rings = ringsInWorld(vectors[0], tol);
  for (let i = 1; i < vectors.length; i++) {
    const next = ringsInWorld(vectors[i], tol);
    rings = executeClip(rings, next, op, tol);
  }

  const first = vectors[0];
  const bounds = ringBounds(rings);
  const origin = bounds ? { x: bounds.left, y: bounds.top } : { x: first.left, y: first.top };
  const subPaths = bounds ? ringsToSubPaths(rings, origin) : [];

  return {
    ...first,
    id: nextId('vec'),
    type: 'vector',
    left: origin.x,
    top: origin.y,
    width: bounds ? Math.max(1, bounds.width) : Math.max(1, first.width),
    height: bounds ? Math.max(1, bounds.height) : Math.max(1, first.height),
    rotate: 0,
    fillRule: 'nonzero',
    subPaths,
    boolFrom: { op, nodeIds: nodes.map(n => n.id) },
    name: first.name || '布尔',
    props: { ...first.props },
    style: { ...first.style }
  };
}

/** 多边形面积（鞋带公式，绝对值）；单测用 */
export function polygonArea(pts: Point[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

export function vectorWorldArea(node: VectorNode, tol = FLATTEN_TOLERANCE): number {
  const rings = ringsInWorld(node, tol);
  let area = 0;
  for (const ring of rings) area += polygonArea(ring);
  return area;
}
