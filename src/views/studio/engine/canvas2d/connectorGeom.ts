/**
 * Canvas2D 连线绘制 / 命中（P1-T28-05）。
 *
 * 意图：路由走 core/connector/computeConnectorWorldRoute；不写 store。
 * 箭头/标签按屏幕像素恒定；热路径少分配。
 * 20260923-chenweihua
 */

import {
  computeConnectorWorldRoute,
  connectorLabelPoint,
  inferSide,
  routePoints,
  type ConnectorRouteKind,
  type NodeGeomOffset,
  type Pt
} from '../../core/connector/route';
import { readConnectorLabel, readDash, readLineCap } from '../../core/specific/read';
import type { ComponentSchema } from '../../types/schema';
import { distToSegXY } from './penStroke';

export type { ConnectorRouteKind, NodeGeomOffset, Pt };
export { connectorLabelPoint };

export type NodeOffset2 = NodeGeomOffset;

/** 屏幕空间箭头边长（px） */
const ARROW_SCREEN_PX = 8;
/** 屏幕空间标签字号（px） */
const LABEL_SCREEN_PX = 12;
/** 草稿采样：屏幕至少移动这么多才更新终点 */
export const CONN_SAMPLE_SCREEN_PX = 2;

const labelWidthCache = new Map<string, number>();

function measureLabelWidth(ctx: CanvasRenderingContext2D, label: string, font: string): number {
  const key = `${font}\0${label}`;
  const hit = labelWidthCache.get(key);
  if (hit != null) return hit;
  if (labelWidthCache.size > 256) labelWidthCache.clear();
  const w = ctx.measureText(label).width;
  labelWidthCache.set(key, w);
  return w;
}

/** 世界路由（跟手 offset）。 */
export function resolveConnectorWorldPoints(
  node: ComponentSchema,
  byId: ReadonlyMap<string, ComponentSchema>,
  getOffset?: (id: string) => NodeOffset2 | null | undefined
): { points: Pt[]; kind: ConnectorRouteKind } {
  const r = computeConnectorWorldRoute(node, byId, getOffset);
  return { points: r.points, kind: r.kind };
}

/** 无挂靠：局部 from/to → 世界折线；可跟 getOffset。 */
export function connectorLocalRoute(
  node: ComponentSchema,
  getOffset?: (id: string) => NodeOffset2 | null | undefined
): { points: Pt[]; kind: ConnectorRouteKind } {
  return resolveConnectorWorldPoints(node, new Map([[node.id, node]]), getOffset);
}

/** 曲线采样成折线（命中用）；直线/折线原样返回，不拷贝。20260923-chenweihua */
export function connectorHitPolyline(worldPts: readonly Pt[], kind: ConnectorRouteKind): readonly Pt[] {
  if (kind === 'curve' && worldPts.length >= 3) {
    const a = worldPts[0]!;
    const c = worldPts[1]!;
    const b = worldPts[worldPts.length - 1]!;
    const out: Pt[] = [];
    const steps = 12;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const u = 1 - t;
      out.push({
        x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
        y: u * u * a.y + 2 * u * t * c.y + t * t * b.y
      });
    }
    return out;
  }
  return worldPts;
}

export function hitConnectorStroke(
  world: { x: number; y: number },
  node: ComponentSchema,
  byId: ReadonlyMap<string, ComponentSchema>,
  padWorld: number,
  getOffset?: (id: string) => NodeOffset2 | null | undefined
): boolean {
  const { points, kind } = resolveConnectorWorldPoints(node, byId, getOffset);
  const poly = connectorHitPolyline(points, kind);
  const sw = node.style?.stroke?.width ?? 2;
  const tol = Math.max(padWorld, sw / 2 + padWorld);
  if (poly.length < 2) {
    if (poly.length === 1) {
      return Math.hypot(world.x - poly[0]!.x, world.y - poly[0]!.y) <= tol;
    }
    return false;
  }
  for (let i = 1; i < poly.length; i += 1) {
    const a = poly[i - 1]!;
    const b = poly[i]!;
    if (distToSegXY(world.x, world.y, a.x, a.y, b.x, b.y) <= tol) return true;
  }
  return false;
}

/** 草稿终点采样：随 zoom 折算到世界阈值。20260923-chenweihua */
export function shouldSampleConnectorPoint(
  prev: Pt | undefined,
  next: Pt,
  zoom: number
): boolean {
  if (!prev) return true;
  const thr = CONN_SAMPLE_SCREEN_PX / Math.max(zoom, 0.01);
  return Math.hypot(next.x - prev.x, next.y - prev.y) >= thr;
}

function strokeRoute(ctx: CanvasRenderingContext2D, points: readonly Pt[], kind: ConnectorRouteKind): void {
  if (points.length < 2) return;
  const p0 = points[0]!;
  ctx.moveTo(p0.x, p0.y);
  if (kind === 'curve' && points.length >= 3) {
    const c = points[1]!;
    const b = points[points.length - 1]!;
    ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
    return;
  }
  for (let i = 1; i < points.length; i += 1) {
    const p = points[i]!;
    ctx.lineTo(p.x, p.y);
  }
}

function quadTangent(a: Pt, c: Pt, b: Pt, t: number): Pt {
  return {
    x: 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x),
    y: 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y)
  };
}

/** 世界坐标下画屏恒定尺寸箭头。zoom 为当前视口缩放。 */
function fillArrowScreen(
  ctx: CanvasRenderingContext2D,
  points: readonly Pt[],
  end: 'start' | 'end',
  kind: ConnectorRouteKind,
  zoom: number
): void {
  if (points.length < 2) return;
  const z = Math.max(zoom, 0.01);
  const size = ARROW_SCREEN_PX / z;
  const minLen = size;
  let tip: Pt;
  let dx: number;
  let dy: number;
  if (kind === 'curve' && points.length >= 3) {
    const a = points[0]!;
    const c = points[1]!;
    const b = points[points.length - 1]!;
    tip = end === 'end' ? b : a;
    const tan = quadTangent(a, c, b, end === 'end' ? 1 : 0);
    dx = end === 'end' ? tan.x : -tan.x;
    dy = end === 'end' ? tan.y : -tan.y;
  } else {
    tip = end === 'end' ? points[points.length - 1]! : points[0]!;
    const base = end === 'end' ? points[points.length - 2]! : points[1]!;
    dx = tip.x - base.x;
    dy = tip.y - base.y;
  }
  const length = Math.hypot(dx, dy);
  if (length < minLen) return;
  const ux = dx / length;
  const uy = dy / length;
  const bx = tip.x - ux * size;
  const by = tip.y - uy * size;
  const px = -uy * (size / 2);
  const py = ux * (size / 2);
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(bx + px, by + py);
  ctx.lineTo(bx - px, by - py);
  ctx.closePath();
  ctx.fill();
}

/**
 * Canvas 描边 + 箭头 + 标签（世界坐标，调用方已设视口变换）。
 * zoom：用于箭头/标签屏空间恒定。20260923-chenweihua
 */
export function paintConnectorWorld(
  ctx: CanvasRenderingContext2D,
  node: ComponentSchema,
  byId: ReadonlyMap<string, ComponentSchema>,
  getOffset?: (id: string) => NodeOffset2 | null | undefined,
  zoom = 1
): void {
  const { points, kind } = resolveConnectorWorldPoints(node, byId, getOffset);
  if (points.length < 2) return;

  const color = node.style?.stroke?.color ?? '#9ca3af';
  const width = node.style?.stroke?.width ?? 2;
  const z = Math.max(zoom, 0.01);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (readDash(node.props?.dash) === 'dashed') {
    ctx.setLineDash([Math.max(4, width * 3), Math.max(3, width * 2)]);
  } else {
    ctx.setLineDash([]);
  }

  ctx.beginPath();
  strokeRoute(ctx, points, kind);
  ctx.stroke();
  ctx.setLineDash([]);

  if (readLineCap(node.props?.startCap, 'none') === 'arrow') {
    fillArrowScreen(ctx, points, 'start', kind, z);
  }
  if (readLineCap(node.props?.endCap, 'arrow') === 'arrow') {
    fillArrowScreen(ctx, points, 'end', kind, z);
  }

  const label = readConnectorLabel(node.props?.label);
  if (label) {
    const mid = connectorLabelPoint(points, kind);
    const fontPx = LABEL_SCREEN_PX / z;
    const font = `${fontPx}px system-ui, sans-serif`;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = measureLabelWidth(ctx, label, font);
    const pad = 4 / z;
    const hh = 16 / z;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(mid.x - tw / 2 - pad, mid.y - hh / 2, tw + pad * 2, hh);
    ctx.fillStyle = color;
    ctx.fillText(label, mid.x, mid.y);
  }
}

/** 草稿连线（世界两点 → 屏幕；覆盖层用）。 */
export function paintDraftConnector(
  ctx: CanvasRenderingContext2D,
  from: Pt,
  to: Pt,
  view: { x: number; y: number; zoom: number },
  opts?: { color?: string; width?: number; route?: ConnectorRouteKind }
): void {
  const kind = opts?.route ?? 'straight';
  const fromSide = inferSide(from, to);
  const toSide = inferSide(to, from);
  const pts = routePoints(from, fromSide, to, toSide, kind);
  if (pts.length < 2) return;
  const color = opts?.color ?? '#9ca3af';
  const width = (opts?.width ?? 2) * view.zoom;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1, width);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const p0 = pts[0]!;
  ctx.moveTo(p0.x * view.zoom + view.x, p0.y * view.zoom + view.y);
  if (kind === 'curve' && pts.length >= 3) {
    const c = pts[1]!;
    const b = pts[pts.length - 1]!;
    ctx.quadraticCurveTo(
      c.x * view.zoom + view.x,
      c.y * view.zoom + view.y,
      b.x * view.zoom + view.x,
      b.y * view.zoom + view.y
    );
  } else {
    for (let i = 1; i < pts.length; i += 1) {
      const p = pts[i]!;
      ctx.lineTo(p.x * view.zoom + view.x, p.y * view.zoom + view.y);
    }
  }
  ctx.stroke();
  const tip = pts[pts.length - 1]!;
  let dx: number;
  let dy: number;
  if (kind === 'curve' && pts.length >= 3) {
    const tan = quadTangent(pts[0]!, pts[1]!, tip, 1);
    dx = tan.x;
    dy = tan.y;
  } else {
    const base = pts[pts.length - 2]!;
    dx = tip.x - base.x;
    dy = tip.y - base.y;
  }
  const sx = tip.x * view.zoom + view.x;
  const sy = tip.y * view.zoom + view.y;
  const len = Math.hypot(dx, dy) || 1;
  if (len < 1e-6) return;
  const size = ARROW_SCREEN_PX;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy * (size / 2);
  const py = ux * (size / 2);
  const ox = sx - ux * size;
  const oy = sy - uy * size;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ox + px, oy + py);
  ctx.lineTo(ox - px, oy - py);
  ctx.closePath();
  ctx.fill();
}

/** 拖移节点时把挂靠连线并入活跃集。20260923-chenweihua */
export function expandActiveWithConnectors(
  nodes: readonly ComponentSchema[],
  onlyIds: ReadonlySet<string>
): Set<string> {
  const expanded = new Set(onlyIds);
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (n.type !== 'connector') continue;
    if ((n.from?.id && onlyIds.has(n.from.id)) || (n.to?.id && onlyIds.has(n.to.id))) {
      expanded.add(n.id);
    }
  }
  return expanded;
}
