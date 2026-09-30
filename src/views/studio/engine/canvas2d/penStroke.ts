/**
 * 画笔折线纯函数：采样 / RDP 简化 / AABB / 段命中（P1-T28-04）。
 *
 * 意图：与 document 解耦；落库坐标与 DOM 模式一致（相对节点左上的扁平 points）。
 * 命中与绘制共用二次中点路径；smoothing 驱动 RDP ε。
 * 20260923-chenweihua
 */

import { simplify, simplifyKeep } from '../../core/geom/simplify';
import { readSmoothing } from '../../core/whiteboard/attrs';
import type { Point, Rect } from '../../types/geometry';

/**
 * 带压感的采样点：p 为 PointerEvent.pressure（0~1）。
 * 仅数位板笔尖（pointerType==='pen'）写入真实压力；鼠标/触屏恒 1（保持既有粗细观感）。
 * 20260930-chenweihua（D3-3.22）
 */
export interface PenSample extends Point {
  p: number;
}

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
 * 与 draw 二次中点平滑同几何：在局部扁平 points 上采样成折线（命中用）。
 * stepsPerSeg=4 足够命中；热路径仅在命中时分配一次。20260923-chenweihua
 */
export function samplePenDrawPolylineLocal(points: readonly number[], stepsPerSeg = 4): number[] {
  if (!points || points.length < 2) return [];
  if (points.length === 2) return [points[0]!, points[1]!];
  const out: number[] = [points[0]!, points[1]!];
  for (let i = 2; i + 3 < points.length; i += 2) {
    const x0 = out[out.length - 2]!;
    const y0 = out[out.length - 1]!;
    const cx = points[i]!;
    const cy = points[i + 1]!;
    const nx = points[i + 2]!;
    const ny = points[i + 3]!;
    const ex = (cx + nx) / 2;
    const ey = (cy + ny) / 2;
    for (let s = 1; s <= stepsPerSeg; s += 1) {
      const t = s / stepsPerSeg;
      const u = 1 - t;
      out.push(u * u * x0 + 2 * u * t * cx + t * t * ex, u * u * y0 + 2 * u * t * cy + t * t * ey);
    }
  }
  out.push(points[points.length - 2]!, points[points.length - 1]!);
  return out;
}

/**
 * 画笔命中：与绘制同路径（二次中点采样折线）+ 半宽容差。
 * 20260923-chenweihua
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
  const poly = samplePenDrawPolylineLocal(points, 4);
  for (let i = 0; i + 3 < poly.length; i += 2) {
    const ax = nodeLeft + poly[i]!;
    const ay = nodeTop + poly[i + 1]!;
    const bx = nodeLeft + poly[i + 2]!;
    const by = nodeTop + poly[i + 3]!;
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
 * 避免 clamp 挪框却不挪 points 导致索引/命中错位。
 * 泛型 T 保留扩展字段（如 PenSample.p 压力），供压感管线穿越不丢数据。20260923、20260930-chenweihua（D3-3.22）
 */
export function fitPenStrokeToCanvas<T extends Point>(
  pts: readonly T[],
  strokeWidth: number,
  canvas: { width: number; height: number }
): { points: T[]; bounds: Rect } {
  const src = pts.map(p => ({ ...p }));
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

/**
 * RDP ε：zoom 越细越小；smoothing∈[0,1] 越大越狠抽稀（文档 10 §9.4）。
 * eps = (0.25 + 1.2 * smoothing) / zoom
 * 20260923-chenweihua
 */
export function penSimplifyEps(zoom: number, smoothing: unknown = 0.5): number {
  const s = readSmoothing(smoothing, 0.5);
  return (0.25 + 1.2 * s) / Math.max(zoom, 0.01);
}

/** 松手时 RDP；smoothing 控制简化强度。 */
export function simplifyPenWorld(pts: readonly Point[], zoom: number, smoothing: unknown = 0.5): Point[] {
  if (pts.length <= 2) return pts.map(p => ({ x: p.x, y: p.y }));
  return simplify(pts, penSimplifyEps(zoom, smoothing));
}

/**
 * 草稿触顶：原地 RDP 抽稀再追加，避免前缀冻结。
 * 返回新数组（可能仍触顶则改末点）。20260923-chenweihua
 */
export function appendPenDraftPoint(draft: Point[], next: Point, zoom: number, smoothing: unknown = 0.5): Point[] {
  if (draft.length < PEN_MAX_DRAFT_POINTS) {
    draft.push({ x: next.x, y: next.y });
    return draft;
  }
  const simplified = simplifyPenWorld(draft, zoom, smoothing);
  if (simplified.length < PEN_MAX_DRAFT_POINTS) {
    simplified.push({ x: next.x, y: next.y });
    return simplified;
  }
  simplified[simplified.length - 1] = { x: next.x, y: next.y };
  return simplified;
}

// —— 压感管线（D3-3.22，20260930-chenweihua）——

/** 草稿触顶抽稀（压力平行）：与 appendPenDraftPoint 同语义，但同步过滤压力字段。 */
export function appendPenDraftSample(
  draft: PenSample[],
  next: PenSample,
  zoom: number,
  smoothing: unknown = 0.5
): PenSample[] {
  if (draft.length < PEN_MAX_DRAFT_POINTS) {
    draft.push({ x: next.x, y: next.y, p: next.p });
    return draft;
  }
  const simplified = simplifyPenSamples(draft, zoom, smoothing);
  if (simplified.length < PEN_MAX_DRAFT_POINTS) {
    simplified.push({ x: next.x, y: next.y, p: next.p });
    return simplified;
  }
  simplified[simplified.length - 1] = { x: next.x, y: next.y, p: next.p };
  return simplified;
}

/** 松手 RDP（压力平行）：与 simplifyPenWorld 同语义，但同步过滤压力字段。 */
export function simplifyPenSamples(pts: readonly PenSample[], zoom: number, smoothing: unknown = 0.5): PenSample[] {
  if (pts.length <= 2) return pts.map(p => ({ x: p.x, y: p.y, p: p.p }));
  const keep = simplifyKeep(pts, penSimplifyEps(zoom, smoothing));
  let count = 0;
  for (let i = 0; i < pts.length; i += 1) {
    if (keep[i]) count++;
  }
  const out: PenSample[] = new Array(count);
  let j = 0;
  for (let i = 0; i < pts.length; i += 1) {
    if (keep[i]) out[j++] = { x: pts[i]!.x, y: pts[i]!.y, p: pts[i]!.p };
  }
  return out;
}

/** 压力扁平数组：与 flattenLocalPoints 一一对应（点序一致，保留两位精度）。 */
export function flattenLocalPressures(pts: readonly PenSample[]): number[] {
  const n = pts.length;
  const out: number[] = new Array(n);
  for (let i = 0; i < n; i += 1) {
    out[i] = Math.round(pts[i]!.p * 100) / 100;
  }
  return out;
}
