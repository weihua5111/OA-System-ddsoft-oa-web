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

/** 折线避障用外接矩形（通常为其它节点）。20260923-chenweihua */
export interface RouteObstacle {
  left: number;
  top: number;
  width: number;
  height: number;
}

function expandBox(o: RouteObstacle, pad: number): RouteObstacle {
  return {
    left: o.left - pad,
    top: o.top - pad,
    width: o.width + pad * 2,
    height: o.height + pad * 2
  };
}

/** 竖直走廊是否穿过障碍。 */
function vertCorridorHits(x: number, y0: number, y1: number, o: RouteObstacle, pad: number): boolean {
  const b = expandBox(o, pad);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  if (x < b.left || x > b.left + b.width) return false;
  return !(maxY < b.top || minY > b.top + b.height);
}

/** 水平走廊是否穿过障碍。 */
function horizCorridorHits(y: number, x0: number, x1: number, o: RouteObstacle, pad: number): boolean {
  const b = expandBox(o, pad);
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  if (y < b.top || y > b.top + b.height) return false;
  return !(maxX < b.left || minX > b.left + b.width);
}

function anyVertHit(x: number, y0: number, y1: number, obstacles: readonly RouteObstacle[]): boolean {
  for (let i = 0; i < obstacles.length; i += 1) {
    if (vertCorridorHits(x, y0, y1, obstacles[i]!, 6)) return true;
  }
  return false;
}

function anyHorizHit(y: number, x0: number, x1: number, obstacles: readonly RouteObstacle[]): boolean {
  for (let i = 0; i < obstacles.length; i += 1) {
    if (horizCorridorHits(y, x0, x1, obstacles[i]!, 6)) return true;
  }
  return false;
}

/** 竖直中线避障：左右试探。 */
function nudgeMidX(
  midX: number,
  y0: number,
  y1: number,
  obstacles: readonly RouteObstacle[],
  prefer: number
): number {
  if (!obstacles.length || !anyVertHit(midX, y0, y1, obstacles)) return midX;
  for (let step = 1; step <= 12; step += 1) {
    const d = step * STUB;
    const a = midX + prefer * d;
    if (!anyVertHit(a, y0, y1, obstacles)) return a;
    const b = midX - prefer * d;
    if (!anyVertHit(b, y0, y1, obstacles)) return b;
  }
  return midX;
}

/** 水平中线避障：上下试探。 */
function nudgeMidY(
  midY: number,
  x0: number,
  x1: number,
  obstacles: readonly RouteObstacle[],
  prefer: number
): number {
  if (!obstacles.length || !anyHorizHit(midY, x0, x1, obstacles)) return midY;
  for (let step = 1; step <= 12; step += 1) {
    const d = step * STUB;
    const a = midY + prefer * d;
    if (!anyHorizHit(a, x0, x1, obstacles)) return a;
    const b = midY - prefer * d;
    if (!anyHorizHit(b, x0, x1, obstacles)) return b;
  }
  return midY;
}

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

/** 正交折线：对边走双弯中线；同边 U 形外扩；邻边单弯。20260923-chenweihua */
function elbowRoute(
  from: Pt,
  fromSide: PortSide,
  to: Pt,
  toSide: PortSide,
  obstacles: readonly RouteObstacle[] = []
): Pt[] {
  const d1 = outward(fromSide);
  const d2 = outward(toSide);
  const a = { x: from.x + d1.x * STUB, y: from.y + d1.y * STUB };
  const b = { x: to.x + d2.x * STUB, y: to.y + d2.y * STUB };

  const oppH =
    (fromSide === 'right' && toSide === 'left') || (fromSide === 'left' && toSide === 'right');
  const oppV =
    (fromSide === 'bottom' && toSide === 'top') || (fromSide === 'top' && toSide === 'bottom');

  if (oppH) {
    // 对边过近：外绕一圈，避免自交
    if ((fromSide === 'right' && a.x >= b.x) || (fromSide === 'left' && a.x <= b.x)) {
      const outY = Math.min(a.y, b.y) - STUB * 2;
      return [from, a, { x: a.x, y: outY }, { x: b.x, y: outY }, b, to];
    }
    let midX = (a.x + b.x) / 2;
    midX = nudgeMidX(midX, a.y, b.y, obstacles, fromSide === 'right' ? 1 : -1);
    return [from, a, { x: midX, y: a.y }, { x: midX, y: b.y }, b, to];
  }
  if (oppV) {
    if ((fromSide === 'bottom' && a.y >= b.y) || (fromSide === 'top' && a.y <= b.y)) {
      const outX = Math.min(a.x, b.x) - STUB * 2;
      return [from, a, { x: outX, y: a.y }, { x: outX, y: b.y }, b, to];
    }
    let midY = (a.y + b.y) / 2;
    midY = nudgeMidY(midY, a.x, b.x, obstacles, fromSide === 'bottom' ? 1 : -1);
    return [from, a, { x: a.x, y: midY }, { x: b.x, y: midY }, b, to];
  }

  if (fromSide === toSide) {
    if (fromSide === 'left' || fromSide === 'right') {
      const outX = fromSide === 'right' ? Math.max(a.x, b.x) + STUB : Math.min(a.x, b.x) - STUB;
      return [from, a, { x: outX, y: a.y }, { x: outX, y: b.y }, b, to];
    }
    const outY = fromSide === 'bottom' ? Math.max(a.y, b.y) + STUB : Math.min(a.y, b.y) - STUB;
    return [from, a, { x: a.x, y: outY }, { x: b.x, y: outY }, b, to];
  }

  // 邻边：先出 stub，再正交到对端 stub
  if (d1.x !== 0) {
    return [from, a, { x: a.x, y: b.y }, b, to];
  }
  return [from, a, { x: b.x, y: a.y }, b, to];
}

export function routePoints(
  from: Pt,
  fromSide: PortSide,
  to: Pt,
  toSide: PortSide,
  kind: ConnectorRouteKind,
  obstacles: readonly RouteObstacle[] = []
): Pt[] {
  if (kind === 'elbow') return elbowRoute(from, fromSide, to, toSide, obstacles);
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

/** 标签落点：曲线用 t=0.5；折线用半路径长。20260923-chenweihua */
export function connectorLabelPoint(points: readonly Pt[], kind: ConnectorRouteKind): Pt {
  if (kind === 'curve' && points.length >= 3) {
    const a = points[0]!;
    const c = points[1]!;
    const b = points[points.length - 1]!;
    const t = 0.5;
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * c.y + t * t * b.y
    };
  }
  return polylineMidpoint(points);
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

/** 二次贝塞尔端点切线（未归一）。t=0 → 2(c-a)；t=1 → 2(b-c)。20260923-chenweihua */
function quadTangent(a: Pt, c: Pt, b: Pt, t: number): Pt {
  return {
    x: 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x),
    y: 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y)
  };
}

/**
 * 沿路径端点画箭头。end=终点（默认），start=起点。太短不画。
 * 曲线用端点切线，勿把控制点当折线顶点。20260920/20260923-chenweihua
 */
export function arrowPathD(
  points: readonly Pt[],
  end: 'start' | 'end' = 'end',
  kind: ConnectorRouteKind = 'straight'
): string {
  if (points.length < 2) return '';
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

export type NodeGeomOffset = { dx: number; dy: number };

export interface ConnectorWorldRoute {
  kind: ConnectorRouteKind;
  points: Pt[];
  fromW: Pt;
  toW: Pt;
  fromSide: PortSide;
  toSide: PortSide;
  fromId: string | undefined;
  toId: string | undefined;
}

function boxWithOffset(
  n: ComponentSchema,
  getOffset?: (id: string) => NodeGeomOffset | null | undefined
): { left: number; top: number; width: number; height: number } {
  const off = getOffset?.(n.id);
  return {
    left: n.left + (off?.dx ?? 0),
    top: n.top + (off?.dy ?? 0),
    width: n.width,
    height: n.height
  };
}

/** 仅 elbow 需要障碍；直线/曲线跳过全表扫描。20260923-chenweihua */
function collectElbowObstacles(
  byId: ReadonlyMap<string, ComponentSchema>,
  exclude: ReadonlySet<string>,
  getOffset?: (id: string) => NodeGeomOffset | null | undefined
): RouteObstacle[] {
  const obstacles: RouteObstacle[] = [];
  for (const other of byId.values()) {
    if (exclude.has(other.id) || other.hidden || other.type === 'connector') continue;
    const off = getOffset?.(other.id);
    obstacles.push({
      left: other.left + (off?.dx ?? 0),
      top: other.top + (off?.dy ?? 0),
      width: other.width,
      height: other.height
    });
  }
  return obstacles;
}

/**
 * 统一世界路由：paint / hit / layout 共用，避免双写。
 * 20260923-chenweihua
 */
export function computeConnectorWorldRoute(
  node: ComponentSchema,
  byId: ReadonlyMap<string, ComponentSchema>,
  getOffset?: (id: string) => NodeGeomOffset | null | undefined
): ConnectorWorldRoute {
  const kind = readRouteKind(node.props?.route);
  const fromId = node.from?.id;
  const toId = node.to?.id;
  const fromNode = fromId ? byId.get(fromId) : undefined;
  const toNode = toId ? byId.get(toId) : undefined;
  const attached = !!(fromId || toId);

  if (!attached) {
    const off = getOffset?.(node.id);
    const ox = node.left + (off?.dx ?? 0);
    const oy = node.top + (off?.dy ?? 0);
    const from = { x: node.from?.x ?? 0, y: node.from?.y ?? 0 };
    const to = { x: node.to?.x ?? node.width, y: node.to?.y ?? node.height };
    const fromSide = node.from?.port ?? inferSide(from, to);
    const toSide = node.to?.port ?? inferSide(to, from);
    const locals = routePoints(from, fromSide, to, toSide, kind);
    const fromW = { x: ox + from.x, y: oy + from.y };
    const toW = { x: ox + to.x, y: oy + to.y };
    return {
      kind,
      fromW,
      toW,
      fromSide,
      toSide,
      fromId: undefined,
      toId: undefined,
      points: locals.map(p => ({ x: ox + p.x, y: oy + p.y }))
    };
  }

  const fromBox = fromNode ? boxWithOffset(fromNode, getOffset) : null;
  const toBox = toNode ? boxWithOffset(toNode, getOffset) : null;
  const selfOff = getOffset?.(node.id);
  const sx = node.left + (selfOff?.dx ?? 0);
  const sy = node.top + (selfOff?.dy ?? 0);

  const fromGuess = fromBox
    ? { x: fromBox.left + fromBox.width / 2, y: fromBox.top + fromBox.height / 2 }
    : { x: sx + (node.from?.x ?? 0), y: sy + (node.from?.y ?? 0) };
  const toGuess = toBox
    ? { x: toBox.left + toBox.width / 2, y: toBox.top + toBox.height / 2 }
    : {
        x: sx + (node.to?.x ?? node.width),
        y: sy + (node.to?.y ?? node.height / 2)
      };

  const fromSide = fromBox
    ? (node.from?.port ?? nearestPort(fromBox, toGuess))
    : (node.from?.port ?? inferSide(fromGuess, toGuess));
  const toSide = toBox
    ? (node.to?.port ?? nearestPort(toBox, fromGuess))
    : (node.to?.port ?? inferSide(toGuess, fromGuess));

  const fromW = fromBox ? portPoint(fromBox, fromSide) : fromGuess;
  const toW = toBox ? portPoint(toBox, toSide) : toGuess;

  const exclude = new Set<string>();
  if (fromId) exclude.add(fromId);
  if (toId) exclude.add(toId);
  exclude.add(node.id);
  const obstacles =
    kind === 'elbow' ? collectElbowObstacles(byId, exclude, getOffset) : ([] as RouteObstacle[]);

  return {
    kind,
    fromW,
    toW,
    fromSide,
    toSide,
    fromId,
    toId,
    points: routePoints(fromW, fromSide, toW, toSide, kind, obstacles)
  };
}

/**
 * 把已挂端口的连线包围盒收到端点上。
 * 自由连线（两端都没 id）按路由点收盒，避免 curve/elbow 鼓出 AABB。20260923-chenweihua
 * 返回是否改了几何。
 */
export function layoutConnector(node: ComponentSchema, byId: Map<string, ComponentSchema>): boolean {
  if (node.type !== 'connector') return false;
  const fromId = node.from?.id;
  const toId = node.to?.id;
  if ((fromId && !byId.get(fromId)) || (toId && !byId.get(toId))) return false;
  const route = computeConnectorWorldRoute(node, byId);
  return applyConnectorWorldBounds(
    node,
    route.points,
    route.fromW,
    route.toW,
    route.fromSide,
    route.toSide,
    route.fromId,
    route.toId
  );
}

function applyConnectorWorldBounds(
  node: ComponentSchema,
  world: readonly Pt[],
  fromW: Pt,
  toW: Pt,
  fromSide: PortSide,
  toSide: PortSide,
  fromId: string | undefined,
  toId: string | undefined
): boolean {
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

/**
 * 删节点时一并带上挂在其上的连线 id（任一端命中即带）。
 * 一次扫描，避免删便签留下孤儿折线。20260923-chenweihua
 */
export function expandDeleteWithConnectors(
  ids: readonly string[],
  nodes: readonly ComponentSchema[]
): string[] {
  if (ids.length === 0) return [];
  const removing = new Set(ids);
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i]!;
    if (node.type !== 'connector') continue;
    if (removing.has(node.id)) continue;
    if ((node.from?.id && removing.has(node.from.id)) || (node.to?.id && removing.has(node.to.id))) {
      removing.add(node.id);
    }
  }
  return [...removing];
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
