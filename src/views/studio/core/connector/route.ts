/**
 * 连线路径：直线 / 曲线 / 正交折线。挂到节点端口后，包围盒跟着端点走。
 * 20260919-chenweihua
 */

import type { ComponentSchema, PortSide } from '../../types/schema';

export type ConnectorRouteKind = 'straight' | 'curve' | 'elbow';

export interface Pt {
  x: number;
  y: number;
}

const STUB = 24;

export function readRouteKind(value: unknown): ConnectorRouteKind {
  if (value === 'curve' || value === 'elbow' || value === 'straight') return value;
  return 'straight';
}

export function portPoint(box: { left: number; top: number; width: number; height: number }, side: PortSide): Pt {
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  switch (side) {
    case 'left':
      return { x: box.left, y: cy };
    case 'right':
      return { x: box.left + box.width, y: cy };
    case 'top':
      return { x: cx, y: box.top };
    default:
      return { x: cx, y: box.top + box.height };
  }
}

/** 朝向目标点时，盒子上最近的端口。 */
export function nearestPort(box: { left: number; top: number; width: number; height: number }, toward: Pt): PortSide {
  const sides: PortSide[] = ['left', 'right', 'top', 'bottom'];
  let best: PortSide = 'right';
  let bestD = Number.POSITIVE_INFINITY;
  for (const side of sides) {
    const p = portPoint(box, side);
    const d = (p.x - toward.x) ** 2 + (p.y - toward.y) ** 2;
    if (d < bestD) {
      best = side;
      bestD = d;
    }
  }
  return best;
}

/** 自由端没有端口时，按位移主轴推断出线方向。 */
export function inferSide(from: Pt, to: Pt): PortSide {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'bottom' : 'top';
}

function outward(side: PortSide): Pt {
  switch (side) {
    case 'left':
      return { x: -1, y: 0 };
    case 'right':
      return { x: 1, y: 0 };
    case 'top':
      return { x: 0, y: -1 };
    default:
      return { x: 0, y: 1 };
  }
}

export function routePoints(from: Pt, fromSide: PortSide, to: Pt, toSide: PortSide, kind: ConnectorRouteKind): Pt[] {
  if (kind === 'elbow') {
    const d1 = outward(fromSide);
    const d2 = outward(toSide);
    const a = { x: from.x + d1.x * STUB, y: from.y + d1.y * STUB };
    const b = { x: to.x + d2.x * STUB, y: to.y + d2.y * STUB };
    const mid = d1.x !== 0 ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
    return [from, a, mid, b, to];
  }
  if (kind === 'curve') {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const off = Math.min(80, len * 0.25);
    return [from, { x: (from.x + to.x) / 2 + (-dy / len) * off, y: (from.y + to.y) / 2 + (dx / len) * off }, to];
  }
  return [from, to];
}

/** 折线中点（半路径长）。供连线标签定位。20260922-chenweihua */
export function polylineMidpoint(points: readonly Pt[]): Pt {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return { ...points[0]! };
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (total <= 0) {
    const a = points[0]!;
    const b = points[points.length - 1]!;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  let remain = total / 2;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (remain <= seg) {
      const t = seg === 0 ? 0 : remain / seg;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    remain -= seg;
  }
  return { ...points[points.length - 1]! };
}

export function routePathD(points: readonly Pt[], kind: ConnectorRouteKind): string {
  if (points.length < 2) return '';
  if (kind === 'curve' && points.length >= 3) {
    const a = points[0];
    const c = points[1];
    const b = points[points.length - 1];
    return `M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`;
  }
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
}

/** 沿路径端点画箭头。end=终点（默认），start=起点。太短不画。20260920-chenweihua */
export function arrowPathD(points: readonly Pt[], end: 'start' | 'end' = 'end'): string {
  if (points.length < 2) return '';
  const tip = end === 'end' ? points[points.length - 1]! : points[0]!;
  const base = end === 'end' ? points[points.length - 2]! : points[1]!;
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const length = Math.hypot(dx, dy);
  if (length < 8) return '';
  const ux = dx / length;
  const uy = dy / length;
  const size = 8;
  const baseX = tip.x - ux * size;
  const baseY = tip.y - uy * size;
  const px = -uy * (size / 2);
  const py = ux * (size / 2);
  return `M${tip.x} ${tip.y} L${baseX + px} ${baseY + py} L${baseX - px} ${baseY - py} Z`;
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.5;
}

/**
 * 把已挂端口的连线包围盒收到端点上。自由连线（两端都没 id）不动。
 * 返回是否改了几何。
 */
export function layoutConnector(node: ComponentSchema, byId: Map<string, ComponentSchema>): boolean {
  if (node.type !== 'connector') return false;
  const fromId = node.from?.id;
  const toId = node.to?.id;
  if (!fromId && !toId) return false;
  const fromNode = fromId ? byId.get(fromId) : undefined;
  const toNode = toId ? byId.get(toId) : undefined;
  if ((fromId && !fromNode) || (toId && !toNode)) return false;

  const fromGuess = fromNode
    ? { x: fromNode.left + fromNode.width / 2, y: fromNode.top + fromNode.height / 2 }
    : { x: node.left + (node.from?.x ?? 0), y: node.top + (node.from?.y ?? 0) };
  const toGuess = toNode
    ? { x: toNode.left + toNode.width / 2, y: toNode.top + toNode.height / 2 }
    : { x: node.left + (node.to?.x ?? node.width), y: node.top + (node.to?.y ?? node.height / 2) };

  const fromSide = fromNode
    ? (node.from?.port ?? nearestPort(fromNode, toGuess))
    : (node.from?.port ?? inferSide(fromGuess, toGuess));
  const toSide = toNode
    ? (node.to?.port ?? nearestPort(toNode, fromGuess))
    : (node.to?.port ?? inferSide(toGuess, fromGuess));
  const fromW = fromNode ? portPoint(fromNode, fromSide) : fromGuess;
  const toW = toNode ? portPoint(toNode, toSide) : toGuess;
  const world = routePoints(fromW, fromSide, toW, toSide, readRouteKind(node.props?.route));

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const p of world) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const pad = 8;
  const left = Math.floor(minX - pad);
  const top = Math.floor(minY - pad);
  const width = Math.max(1, Math.ceil(maxX + pad - left));
  const height = Math.max(1, Math.ceil(maxY + pad - top));
  const fromLocal = { x: fromW.x - left, y: fromW.y - top };
  const toLocal = { x: toW.x - left, y: toW.y - top };

  const same =
    near(node.left, left) &&
    near(node.top, top) &&
    near(node.width, width) &&
    near(node.height, height) &&
    node.from?.port === fromSide &&
    node.to?.port === toSide &&
    near(node.from?.x ?? 0, fromLocal.x) &&
    near(node.from?.y ?? 0, fromLocal.y) &&
    near(node.to?.x ?? 0, toLocal.x) &&
    near(node.to?.y ?? 0, toLocal.y);
  if (same) return false;

  node.left = left;
  node.top = top;
  node.width = width;
  node.height = height;
  node.from = { id: fromId, port: fromSide, x: fromLocal.x, y: fromLocal.y };
  node.to = { id: toId, port: toSide, x: toLocal.x, y: toLocal.y };
  return true;
}

/** dirtyIds 缺省时全量重排。只重排碰到这些 id 的连线。 */
export function syncConnectors(nodes: ComponentSchema[], dirtyIds?: ReadonlySet<string>): boolean {
  const byId = new Map(nodes.map(item => [item.id, item]));
  let changed = false;
  for (const node of nodes) {
    if (node.type !== 'connector') continue;
    if (dirtyIds) {
      const hit =
        dirtyIds.has(node.id) ||
        (node.from?.id !== undefined && dirtyIds.has(node.from.id)) ||
        (node.to?.id !== undefined && dirtyIds.has(node.to.id));
      if (!hit) continue;
    }
    if (layoutConnector(node, byId)) changed = true;
  }
  return changed;
}

/** 落笔时找端点下的节点。连线 / 画笔自己不能当端口。 */
export function pickAttachTarget(nodes: readonly ComponentSchema[], world: Pt): ComponentSchema | null {
  let best: ComponentSchema | null = null;
  let z = -Infinity;
  for (const node of nodes) {
    if (node.hidden || node.type === 'connector' || node.type === 'pen') continue;
    if (
      world.x < node.left ||
      world.y < node.top ||
      world.x > node.left + node.width ||
      world.y > node.top + node.height
    ) {
      continue;
    }
    if (node.zIndex >= z) {
      best = node;
      z = node.zIndex;
    }
  }
  return best;
}
