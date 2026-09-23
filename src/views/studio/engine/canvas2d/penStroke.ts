/**
 * 画笔折线纯函数：采样 / RDP 简化 / AABB / 段命中（P1-T28-04）。
 *
 * 意图：与 document 解耦；落库坐标与 DOM 模式一致（相对节点左上的扁平 points）。
 * 20260923-chenweihua
 */

import { simplify } from '../../core/geom/simplify';
import type { Point, Rect } from '../../types/geometry';

/** 与素材 whiteboard.pen 默认描边一致 */
export const PEN_DEFAULT_COLOR = '#111827';
export const PEN_DEFAULT_WIDTH = 2;

/** 误点击：路径总长低于此（世界 px）则丢弃；闭环首尾近但路径长仍保留。20260923-chenweihua */
export const PEN_MIN_PATH_LENGTH = 4;

/** 拖拽中草稿点数上限，防长按采样爆内存。20260923-chenweihua */
export const PEN_MAX_DRAFT_POINTS = 2000;

/** 世界点距离上次采样够远才追加（缩放越大阈值越小）。 */
export function shouldSamplePenPoint(last: Point | undefined, next: Point, zoom: number): boolean {
  if (!last) return true;
  const minDist = 1.2 / Math.max(zoom, 0.01);
  const dx = next.x - last.x;
  const dy = next.y - last.y;
  return dx * dx + dy * dy >= minDist * minDist;
}

/** 折线路径总长（世界坐标）。 */
export function penPathLength(pts: readonly Point[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return len;
}

/** 点数不足或路径过短视为误点击。 */
export function shouldDiscardPenStroke(pts: readonly Point[]): boolean {
  if (pts.length < 2) return true;
  return penPathLength(pts) < PEN_MIN_PATH_LENGTH;
}

/** 点到线段距离（含端点）。 */
export function distToSeg(p: Point, a: Point, b: Point): number {
  return distToSegXY(p.x, p.y, a.x, a.y, b.x, b.y);
}

/** 无临时对象的段距离（橡皮热路径）。20260923-chenweihua */
export function distToSegXY(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-18) {
    return Math.hypot(px - ax, py - ay);
  }
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * 画笔命中：局部扁平 points（相对 left/top）+ 半宽容差。
 * 热路径不分配临时 Point。20260923-chenweihua
 */
export function hitPenStroke(
  world: Point,
  nodeLeft: number,
  nodeTop: number,
  points: readonly number[] | undefined,
  strokeWidth: number,
  padWorld: number
): boolean {
  if (!points || points.length < 2) return false;
  const tol = Math.max(padWorld, strokeWidth / 2 + padWorld);
  const wx = world.x;
  const wy = world.y;
  if (points.length === 2) {
    return Math.hypot(wx - (nodeLeft + points[0]!), wy - (nodeTop + points[1]!)) <= tol;
  }
  for (let i = 0; i + 3 < points.length; i += 2) {
    const ax = nodeLeft + points[i]!;
    const ay = nodeTop + points[i + 1]!;
    const bx = nodeLeft + points[i + 2]!;
    const by = nodeTop + points[i + 3]!;
    if (distToSegXY(wx, wy, ax, ay, bx, by) <= tol) return true;
  }
  return false;
}

/** 世界折线 → AABB，半宽垫边便于选中框与空间索引。 */
export function penBoundsWorld(pts: readonly Point[], strokeWidth: number): Rect {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]!;
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const pad = Math.max(1, strokeWidth / 2);
  return {
    left: minX - pad,
    top: minY - pad,
    width: Math.max(1, maxX - minX + pad * 2),
    height: Math.max(1, maxY - minY + pad * 2)
  };
}

/**
 * 把折线整体平移，使 AABB 落在画布内（不改相对形状）。
 * 避免 clamp 挪框却不挪 points 导致索引/命中错位。20260923-chenweihua
 */
export function fitPenStrokeToCanvas(
  pts: readonly Point[],
  strokeWidth: number,
  canvas: { width: number; height: number }
): { points: Point[]; bounds: Rect } {
  const src = pts.map(p => ({ x: p.x, y: p.y }));
  let bounds = penBoundsWorld(src, strokeWidth);
  let dx = 0;
  let dy = 0;
  if (bounds.left < 0) dx = -bounds.left;
  else if (bounds.left + bounds.width > canvas.width) {
    dx = canvas.width - (bounds.left + bounds.width);
  }
  if (bounds.top < 0) dy = -bounds.top;
  else if (bounds.top + bounds.height > canvas.height) {
    dy = canvas.height - (bounds.top + bounds.height);
  }
  // 比画布还大：贴左上，允许溢出右侧/下侧（框与点仍对齐）
  if (bounds.width > canvas.width) dx = -bounds.left;
  if (bounds.height > canvas.height) dy = -bounds.top;
  if (dx !== 0 || dy !== 0) {
    for (let i = 0; i < src.length; i += 1) {
      src[i]!.x += dx;
      src[i]!.y += dy;
    }
    bounds = penBoundsWorld(src, strokeWidth);
  }
  return { points: src, bounds };
}

/** 世界点 → 相对左上角的扁平数组（取整，与 DOM 提交一致）。 */
export function flattenLocalPoints(pts: readonly Point[], originLeft: number, originTop: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]!;
    out.push(Math.round(p.x - originLeft), Math.round(p.y - originTop));
  }
  return out;
}

/** 松手时 RDP；eps 随缩放变细。 */
export function simplifyPenWorld(pts: readonly Point[], zoom: number): Point[] {
  if (pts.length <= 2) return pts.map(p => ({ x: p.x, y: p.y }));
  return simplify(pts as Point[], 0.7 / Math.max(zoom, 0.01));
}
