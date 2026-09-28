/**
 * 基础图形的局部坐标路径。原点在节点左上角，不引用 DOM。
 * 20260920-chenweihua
 */

import type { LineCap, LineDash } from './read';

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** 铺满宽高的椭圆。 */
export function ellipsePath(w: number, h: number): string {
  const rx = w / 2;
  const ry = h / 2;
  return `M${rx} 0 A${rx} ${ry} 0 1 1 ${rx} ${h} A${rx} ${ry} 0 1 1 ${rx} 0 Z`;
}

/**
 * 椭圆弧 / 扇形 / 环扇。0°=顶点（上），角度逆时针增大（与 polygon/star 一致）。
 * innerRatio=0 为扇形；>0 为环扇；扫角≈360° 且内径=0 退回整椭圆。
 * 20260924-chenweihua（D3.15）
 */
export function ellipseArcPath(
  w: number,
  h: number,
  startDeg: number,
  endDeg: number,
  innerRatio = 0
): string {
  const start = ((startDeg % 360) + 360) % 360;
  const end = ((endDeg % 360) + 360) % 360;
  let sweep = end - start;
  if (sweep <= 0) sweep += 360;
  const ir = Math.min(0.95, Math.max(0, innerRatio));
  if (sweep >= 359.9 && ir < 1e-6) return ellipsePath(w, h);

  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const pt = (deg: number, scale: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return { x: round(cx + Math.cos(a) * rx * scale), y: round(cy + Math.sin(a) * ry * scale) };
  };
  const large = sweep > 180 ? 1 : 0;
  const o0 = pt(start, 1);
  const o1 = pt(end, 1);
  const srx = round(rx);
  const sry = round(ry);

  if (ir < 1e-6) {
    return `M${o0.x} ${o0.y} A${srx} ${sry} 0 ${large} 0 ${o1.x} ${o1.y} L${round(cx)} ${round(cy)} Z`;
  }

  const i0 = pt(start, ir);
  const i1 = pt(end, ir);
  const irx = round(rx * ir);
  const iry = round(ry * ir);

  if (sweep >= 359.9) {
    // 整环：外顺时针/内逆时针由两整椭圆相对绕向打洞。20260924-chenweihua
    const midO = pt(start + 180, 1);
    const midI = pt(start + 180, ir);
    return [
      `M${o0.x} ${o0.y} A${srx} ${sry} 0 1 0 ${midO.x} ${midO.y} A${srx} ${sry} 0 1 0 ${o0.x} ${o0.y} Z`,
      `M${i0.x} ${i0.y} A${irx} ${iry} 0 1 1 ${midI.x} ${midI.y} A${irx} ${iry} 0 1 1 ${i0.x} ${i0.y} Z`
    ].join(' ');
  }

  return `M${o0.x} ${o0.y} A${srx} ${sry} 0 ${large} 0 ${o1.x} ${o1.y} L${i1.x} ${i1.y} A${irx} ${iry} 0 ${large} 1 ${i0.x} ${i0.y} Z`;
}

/** 内接于节点矩形的正多边形。第一顶点默认朝上；rotateDeg 为起始角偏移。20260922-chenweihua */
export function polygonPath(w: number, h: number, sides: number, rotateDeg = 0): string {
  return radialPath(w, h, sides, rotateDeg);
}

/** 星形。innerRatio 是内径相对外径。 */
export function starPath(w: number, h: number, points: number, innerRatio: number): string {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const parts: string[] = [];
  const count = points * 2;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const scale = i % 2 === 0 ? 1 : innerRatio;
    const px = round(cx + Math.cos(a) * rx * scale);
    const py = round(cy + Math.sin(a) * ry * scale);
    parts.push(`${i === 0 ? 'M' : 'L'}${px} ${py}`);
  }
  return `${parts.join(' ')} Z`;
}

function radialPath(w: number, h: number, sides: number, rotateDeg: number): string {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const rot = (rotateDeg * Math.PI) / 180;
  const parts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = -Math.PI / 2 + rot + (i * 2 * Math.PI) / sides;
    const px = round(cx + Math.cos(a) * rx);
    const py = round(cy + Math.sin(a) * ry);
    parts.push(`${i === 0 ? 'M' : 'L'}${px} ${py}`);
  }
  return `${parts.join(' ')} Z`;
}

export interface LineDraw {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** 起点箭头的 polygon points。无箭头为 null */
  start: string | null;
  end: string | null;
  dash: string;
}

/**
 * 线段与两端箭头，都在节点盒内。
 * 箭头沿中线，长度随描边变，但不超出盒高的 80%。
 */
export function lineDraw(
  w: number,
  h: number,
  stroke: number,
  dash: LineDash,
  startCap: LineCap,
  endCap: LineCap,
  vertical: boolean
): LineDraw {
  const thickness = Math.max(1, stroke);
  const along = vertical ? h : w;
  const cross = vertical ? w : h;
  const ah = Math.min(cross * 0.8, Math.max(8, thickness * 3.5));
  const aw = round(ah * 0.9);
  let from = 0;
  let to = along;
  if (startCap === 'arrow') from = Math.min(aw, along / 2);
  if (endCap === 'arrow') to = Math.max(along - aw, along / 2);
  if (to < from) {
    const mid = along / 2;
    from = mid;
    to = mid;
  }
  const mid = cross / 2;
  const dashText = dash === 'dashed' ? `${Math.max(4, thickness * 3)} ${Math.max(3, thickness * 2)}` : '';
  if (!vertical) {
    return {
      x1: round(from),
      y1: round(mid),
      x2: round(to),
      y2: round(mid),
      start: startCap === 'arrow' ? arrowPoints(0, mid, aw, ah, 'left') : null,
      end: endCap === 'arrow' ? arrowPoints(w, mid, aw, ah, 'right') : null,
      dash: dashText
    };
  }
  return {
    x1: round(mid),
    y1: round(from),
    x2: round(mid),
    y2: round(to),
    start: startCap === 'arrow' ? arrowPoints(mid, 0, aw, ah, 'up') : null,
    end: endCap === 'arrow' ? arrowPoints(mid, h, aw, ah, 'down') : null,
    dash: dashText
  };
}

function arrowPoints(
  tipX: number,
  tipY: number,
  aw: number,
  ah: number,
  dir: 'left' | 'right' | 'up' | 'down'
): string {
  const half = ah / 2;
  if (dir === 'right')
    return `${round(tipX)},${round(tipY)} ${round(tipX - aw)},${round(tipY - half)} ${round(tipX - aw)},${round(tipY + half)}`;
  if (dir === 'left')
    return `${round(tipX)},${round(tipY)} ${round(tipX + aw)},${round(tipY - half)} ${round(tipX + aw)},${round(tipY + half)}`;
  if (dir === 'down')
    return `${round(tipX)},${round(tipY)} ${round(tipX - half)},${round(tipY - aw)} ${round(tipX + half)},${round(tipY - aw)}`;
  return `${round(tipX)},${round(tipY)} ${round(tipX - half)},${round(tipY + aw)} ${round(tipX + half)},${round(tipY + aw)}`;
}

/**
 * 素材拖入画笔时的示例折线（相对节点原点）。
 * 已有点数时不要覆盖。20260920-chenweihua
 */
export function penSamplePoints(width: number, height: number): number[] {
  const w = Math.max(40, width);
  const h = Math.max(30, height);
  return [
    round(w * 0.08),
    round(h * 0.72),
    round(w * 0.28),
    round(h * 0.28),
    round(w * 0.48),
    round(h * 0.68),
    round(w * 0.68),
    round(h * 0.22),
    round(w * 0.88),
    round(h * 0.58)
  ];
}

/**
 * 评论气泡 clip-path：圆角主体 + 左下尾角。
 * 20260920-chenweihua
 */
export function commentClipPath(width: number, height: number, radius: number): string {
  const w = Math.max(32, width);
  const h = Math.max(28, height);
  const tail = Math.min(14, h * 0.2);
  const bh = h - tail;
  const r = Math.min(Math.max(0, radius), w / 2, bh / 2);
  const tx = Math.min(28, w * 0.22);
  return `path('M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${bh - r} Q ${w} ${bh} ${w - r} ${bh} H ${tx + 8} L ${tx - 4} ${h} L ${tx + 2} ${bh} H ${r} Q 0 ${bh} 0 ${bh - r} V ${r} Q 0 0 ${r} 0 Z')`;
}
