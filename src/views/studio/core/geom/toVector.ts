/**
 * 参数化图形 → VectorNode（文档 07 §1.1.3 / M9 转曲）。
 *
 * 依赖：id、shapePath 类型、schema
 * 被依赖：document.booleanOp / convertToVector
 * 约束：输出 subPaths 为节点局部坐标；椭圆用 4 段三次近似（κ=0.5522847498）。
 * 20260918-chenweihua
 */

import { nextId } from '../id';
import { isShapePathType, shapePathD } from '../shapePath';
import { ellipseArcPath } from '../specific/geom';
import { readEllipseArc } from '../specific/read';
import type { ComponentSchema, PathAnchor, SubPath, VectorNode } from '../../types/schema';

const KAPPA = 0.5522847498307936;

function anchor(
  x: number,
  y: number,
  hIn: { x: number; y: number } | null = null,
  hOut: { x: number; y: number } | null = null,
  smooth = false
): PathAnchor {
  return { id: nextId('an'), x, y, hIn, hOut, smooth };
}

function closedPoly(points: { x: number; y: number }[]): SubPath {
  return {
    id: nextId('sp'),
    closed: true,
    anchors: points.map(p => anchor(p.x, p.y))
  };
}

/** 单位矩形 [0,w]×[0,h] 直角四角 */
function rectSubPath(w: number, h: number, r = 0): SubPath {
  if (r <= 0) {
    return closedPoly([
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h }
    ]);
  }
  const rr = Math.min(r, w / 2, h / 2);
  const k = rr * KAPPA;
  // 圆角矩形：每角一段三次
  return {
    id: nextId('sp'),
    closed: true,
    anchors: [
      anchor(rr, 0, null, { x: 0, y: 0 }),
      anchor(w - rr, 0, null, { x: k, y: 0 }, true),
      anchor(w, rr, { x: 0, y: -k }, { x: 0, y: 0 }, true),
      anchor(w, h - rr, null, { x: 0, y: k }, true),
      anchor(w - rr, h, { x: k, y: 0 }, { x: 0, y: 0 }, true),
      anchor(rr, h, null, { x: -k, y: 0 }, true),
      anchor(0, h - rr, { x: 0, y: k }, { x: 0, y: 0 }, true),
      anchor(0, rr, null, { x: 0, y: -k }, true)
    ]
  };
}

/** 椭圆：四段三次贝塞尔（标准近似） */
function ellipseSubPath(w: number, h: number): SubPath {
  const rx = w / 2;
  const ry = h / 2;
  const cx = rx;
  const cy = ry;
  const kx = rx * KAPPA;
  const ky = ry * KAPPA;
  return {
    id: nextId('sp'),
    closed: true,
    anchors: [
      anchor(cx, 0, { x: -kx, y: 0 }, { x: kx, y: 0 }, true),
      anchor(w, cy, { x: 0, y: -ky }, { x: 0, y: ky }, true),
      anchor(cx, h, { x: kx, y: 0 }, { x: -kx, y: 0 }, true),
      anchor(0, cy, { x: 0, y: ky }, { x: 0, y: -ky }, true)
    ]
  };
}

function regularPolygon(w: number, h: number, sides: number): SubPath {
  const n = Math.max(3, Math.floor(sides));
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return closedPoly(pts);
}

function starPolygon(w: number, h: number, points = 5, ratio = 0.42): SubPath {
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) / 2;
  const r2 = R * ratio;
  const pts: { x: number; y: number }[] = [];
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rr = i % 2 ? r2 : R;
    pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr });
  }
  return closedPoly(pts);
}

/**
 * 粗解析 SVG path d → 折线锚点（仅 M/L/H/V/Z/Q/C/A 常用子集）。
 * 白板 shapePath 输出以 M/L/A/Q/H/V/Z 为主；无法解析时退回包围矩形。
 */
function parsePathDToSubPath(d: string, w: number, h: number): SubPath {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const pts: { x: number; y: number }[] = [];
  let i = 0;
  let cx = 0;
  let cy = 0;
  let cmd = '';

  const num = (): number => {
    const v = Number(tokens[i]);
    i += 1;
    return Number.isFinite(v) ? v : 0;
  };

  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[a-zA-Z]$/.test(t)) {
      cmd = t;
      i += 1;
    }
    if (!cmd) break;
    const lower = cmd.toLowerCase();
    const rel = cmd === lower;
    if (lower === 'z') {
      break;
    }
    if (lower === 'm' || lower === 'l') {
      let x = num();
      let y = num();
      if (rel) {
        x += cx;
        y += cy;
      }
      cx = x;
      cy = y;
      pts.push({ x, y });
      // 隐式后续坐标按 L
      cmd = lower === 'm' ? (rel ? 'l' : 'L') : cmd;
      continue;
    }
    if (lower === 'h') {
      let x = num();
      if (rel) x += cx;
      cx = x;
      pts.push({ x: cx, y: cy });
      continue;
    }
    if (lower === 'v') {
      let y = num();
      if (rel) y += cy;
      cy = y;
      pts.push({ x: cx, y: cy });
      continue;
    }
    if (lower === 'c') {
      num();
      num();
      num();
      num();
      let x = num();
      let y = num();
      if (rel) {
        x += cx;
        y += cy;
      }
      cx = x;
      cy = y;
      pts.push({ x, y });
      continue;
    }
    if (lower === 'q') {
      num();
      num();
      let x = num();
      let y = num();
      if (rel) {
        x += cx;
        y += cy;
      }
      cx = x;
      cy = y;
      pts.push({ x, y });
      continue;
    }
    if (lower === 'a') {
      num();
      num();
      num();
      num();
      num();
      let x = num();
      let y = num();
      if (rel) {
        x += cx;
        y += cy;
      }
      cx = x;
      cy = y;
      pts.push({ x, y });
      continue;
    }
    // 未知命令：跳过一个数字以免死循环
    i += 1;
  }

  if (pts.length < 3) return rectSubPath(w, h);
  return closedPoly(pts);
}

function cloneBase(node: ComponentSchema): Omit<VectorNode, 'type' | 'subPaths' | 'fillRule' | 'boolFrom'> {
  const { type: _t, ...rest } = node;
  return {
    ...rest,
    props: { ...node.props },
    style: { ...node.style }
  };
}

/**
 * 将参数化/形状节点转为矢量。已是 vector 时深拷贝 subPaths。
 * 不支持的类型（text/ pen/ connector…）返回 null。
 */
export function toVector(node: ComponentSchema): VectorNode | null {
  if (node.type === 'vector') {
    const v = node as VectorNode;
    return {
      ...cloneBase(node),
      type: 'vector',
      fillRule: v.fillRule ?? 'nonzero',
      boolFrom: v.boolFrom ? { ...v.boolFrom, nodeIds: [...v.boolFrom.nodeIds] } : undefined,
      subPaths: (v.subPaths ?? []).map(sp => ({
        id: sp.id || nextId('sp'),
        closed: sp.closed,
        anchors: sp.anchors.map(a => ({
          id: a.id || nextId('an'),
          x: a.x,
          y: a.y,
          hIn: a.hIn ? { ...a.hIn } : null,
          hOut: a.hOut ? { ...a.hOut } : null,
          smooth: a.smooth
        }))
      }))
    };
  }

  const w = Math.max(1, node.width);
  const h = Math.max(1, node.height);
  let sub: SubPath | null = null;

  switch (node.type) {
    case 'rect':
    case 'shapeRect':
    case 'frame':
    case 'card':
    case 'button':
    case 'shapeRound': {
      const r = typeof node.radius === 'number' ? node.radius : Array.isArray(node.radius) ? node.radius[0] : 0;
      sub = rectSubPath(w, h, r);
      break;
    }
    case 'ellipse':
    case 'shapeEllipse': {
      // 有弧参数时走 path 折线采样；否则四段 κ 椭圆。20260924-chenweihua（D3.15）
      const arc = readEllipseArc(node.props);
      if (arc.legacy) {
        sub = ellipseSubPath(w, h);
      } else {
        const d = ellipseArcPath(w, h, arc.startAngle, arc.endAngle, arc.innerRatio);
        sub = parsePathDToSubPath(d, w, h);
      }
      break;
    }
    case 'polygon': {
      const sides = Number(node.props?.sides ?? 6) || 6;
      sub = regularPolygon(w, h, sides);
      break;
    }
    case 'star':
    case 'shapeStar':
      sub = starPolygon(w, h);
      break;
    default:
      if (isShapePathType(node.type)) {
        const d = shapePathD(node.type, w, h);
        sub = d ? parsePathDToSubPath(d, w, h) : rectSubPath(w, h);
      } else {
        return null;
      }
  }

  return {
    ...cloneBase(node),
    type: 'vector',
    fillRule: 'nonzero',
    subPaths: sub ? [sub] : []
  };
}

/** 是否可转曲 */
export function canConvertToVector(node: ComponentSchema): boolean {
  if (node.type === 'vector') return true;
  if (
    node.type === 'rect' ||
    node.type === 'ellipse' ||
    node.type === 'polygon' ||
    node.type === 'star' ||
    node.type === 'frame' ||
    node.type === 'card' ||
    node.type === 'button' ||
    node.type === 'shapeRect' ||
    node.type === 'shapeRound'
  ) {
    return true;
  }
  return isShapePathType(node.type);
}
