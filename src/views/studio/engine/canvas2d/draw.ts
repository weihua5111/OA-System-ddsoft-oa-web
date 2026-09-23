/**
 * Canvas2D 节点绘制（便签/形状/文本/图片/表格/画笔）（P1-T28-01～04）。
 *
 * 世界坐标绘制；调用方已把 ctx 变换到视口。20260923-chenweihua
 */

import { isShapePathType, shapePathD } from '../../core/shapePath';
import { cellSize, normalizeCells, readTableHeader } from '../../core/table/cells';
import { wrapCached } from '../../core/text/wrapCached';
import type { Paint } from '../../types/paint';
import type { ComponentSchema } from '../../types/schema';

/** 图片解码缓存：同 URL 共用，避免每帧 new Image。20260923-chenweihua */
const imageCache = new Map<string, HTMLImageElement | 'loading' | 'error'>();

/** 解码完成通知（用于 requestRender）；单监听即可。20260923-chenweihua */
let imageReadyListener: ((url: string) => void) | null = null;

export function setImageDrawReadyListener(fn: ((url: string) => void) | null): void {
  imageReadyListener = fn;
}

/** 解码缓存命中则返回 Image；否则异步加载并在完成后通知。导出给背景层复用。20260923-chenweihua */
export function loadImage(url: string): HTMLImageElement | null {
  const hit = imageCache.get(url);
  if (hit === 'loading' || hit === 'error') return null;
  if (hit) return hit;
  if (typeof Image === 'undefined') return null;
  imageCache.set(url, 'loading');
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    imageCache.set(url, img);
    imageReadyListener?.(url);
  };
  img.onerror = () => {
    imageCache.set(url, 'error');
  };
  img.src = url;
  return null;
}

/** 测试可清空缓存 */
export function clearImageDrawCache(): void {
  imageCache.clear();
}

/** 从 Paint 取纯色；渐变/图一期退回兜底色。20260923-chenweihua */
export function resolveSolidFill(paint: Paint | undefined, fallback: string): string {
  if (!paint || paint.type === 'none') return fallback;
  if (paint.type === 'solid') {
    return paint.color;
  }
  if (paint.type === 'linear' || paint.type === 'radial') {
    return paint.stops[0]?.color ?? fallback;
  }
  return fallback;
}

function applyNodeAlpha(ctx: CanvasRenderingContext2D, node: ComponentSchema): number {
  const prev = ctx.globalAlpha;
  const op = typeof node.opacity === 'number' ? node.opacity : 1;
  ctx.globalAlpha = prev * Math.max(0, Math.min(1, op));
  return prev;
}

function fillAndStroke(
  ctx: CanvasRenderingContext2D,
  node: ComponentSchema,
  path: Path2D | null,
  fallbackFill: string
): void {
  const fill = resolveSolidFill(node.style?.fill, fallbackFill);
  const stroke = node.style?.stroke;
  if (fill !== 'transparent') {
    ctx.fillStyle = fill;
    if (path) ctx.fill(path);
    else {
      const r = typeof node.radius === 'number' ? node.radius : 0;
      if (r > 0 && typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(0, 0, node.width, node.height, r);
        ctx.fill();
      } else {
        ctx.fillRect(0, 0, node.width, node.height);
      }
    }
  }
  if (stroke && stroke.width > 0) {
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    if (stroke.dash?.length) ctx.setLineDash(stroke.dash);
    else ctx.setLineDash([]);
    if (path) ctx.stroke(path);
    else {
      const r = typeof node.radius === 'number' ? node.radius : 0;
      if (r > 0 && typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(0, 0, node.width, node.height, r);
        ctx.stroke();
      } else {
        ctx.strokeRect(0, 0, node.width, node.height);
      }
    }
  }
}

/**
 * 多行文本：复用 wrapCached（与 DOM 布局同算法）。
 * 20260923-chenweihua（T28-03）
 */
export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  node: ComponentSchema,
  text: string,
  opts?: { pad?: number; maxLines?: number }
): void {
  if (!text) return;
  const st = node.style;
  const size = st?.fontSize ?? 14;
  const family = st?.fontFamily ?? 'system-ui, sans-serif';
  const weight = st?.fontWeight ?? 400;
  const lineHeight = st?.lineHeight ?? 1.4;
  const pad = opts?.pad ?? 8;
  const maxW = Math.max(1, node.width - pad * 2);
  const wrapped = wrapCached({
    text,
    style: {
      fontFamily: family,
      fontSize: size,
      fontWeight: weight,
      fontStyle: st?.fontStyle,
      lineHeight,
      letterSpacing: st?.letterSpacing
    },
    maxWidth: maxW
  });
  ctx.fillStyle = st?.color ?? '#111827';
  ctx.font = `${st?.fontStyle === 'italic' ? 'italic ' : ''}${weight} ${size}px ${family}`;
  ctx.textBaseline = 'top';
  const align = st?.textAlign ?? 'left';
  ctx.textAlign = align === 'justify' ? 'left' : (align as CanvasTextAlign);
  const lh = size * lineHeight;
  const maxLines = opts?.maxLines ?? Math.max(1, Math.floor((node.height - pad * 2) / lh));
  const lines = wrapped.lines.slice(0, maxLines);
  const clipH = node.height - pad;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, node.width, node.height);
  ctx.clip();
  for (let i = 0; i < lines.length; i += 1) {
    const y = pad + i * lh;
    if (y > clipH) break;
    let line = lines[i]!;
    if (i === maxLines - 1 && wrapped.lines.length > maxLines) {
      while (line.length > 1 && ctx.measureText(`${line}…`).width > maxW) {
        line = line.slice(0, -1);
      }
      line = `${line}…`;
    }
    const x = align === 'center' ? node.width / 2 : align === 'right' ? node.width - pad : pad;
    ctx.fillText(line, x, y);
  }
  ctx.restore();
}

function drawTable(ctx: CanvasRenderingContext2D, node: ComponentSchema): void {
  const cells = normalizeCells(node.props?.cells);
  const { rows, cols } = cellSize(cells);
  if (rows <= 0 || cols <= 0) return;
  const header = readTableHeader(node.props);
  const cw = node.width / cols;
  const ch = node.height / rows;
  ctx.fillStyle = resolveSolidFill(node.style?.fill, '#ffffff');
  ctx.fillRect(0, 0, node.width, node.height);
  ctx.strokeStyle = node.style?.stroke?.color ?? '#d1d5db';
  ctx.lineWidth = node.style?.stroke?.width ?? 1;
  ctx.beginPath();
  for (let c = 0; c <= cols; c += 1) {
    const x = c * cw;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, node.height);
  }
  for (let r = 0; r <= rows; r += 1) {
    const y = r * ch;
    ctx.moveTo(0, y);
    ctx.lineTo(node.width, y);
  }
  ctx.stroke();
  const fontSize = Math.min(13, Math.max(10, ch * 0.35));
  ctx.font = `${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const pad = 4;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const raw = cells[r]?.[c] ?? '';
      if (!raw) continue;
      if (header && r === 0) {
        ctx.fillStyle = 'rgba(243,244,246,0.95)';
        ctx.fillRect(c * cw + 0.5, r * ch + 0.5, cw - 1, ch - 1);
        ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
      } else {
        ctx.font = `${fontSize}px system-ui, sans-serif`;
      }
      ctx.fillStyle = node.style?.color ?? '#111827';
      let text = raw;
      const maxW = cw - pad * 2;
      if (ctx.measureText(text).width > maxW) {
        while (text.length > 1 && ctx.measureText(`${text}…`).width > maxW) {
          text = text.slice(0, -1);
        }
        text = `${text}…`;
      }
      ctx.fillText(text, c * cw + pad, r * ch + ch / 2);
    }
  }
}

/**
 * 在节点局部坐标绘制单个节点（原点=左上）。
 */
export function drawNodeLocal(ctx: CanvasRenderingContext2D, node: ComponentSchema): void {
  if (node.hidden) return;
  const prevAlpha = applyNodeAlpha(ctx, node);
  try {
    const type = node.type;
    if (type === 'sticky') {
      fillAndStroke(ctx, node, null, '#fef08a');
      const text = String(node.props?.text ?? node.name ?? '');
      if (text) drawWrappedText(ctx, node, text);
      return;
    }
    if (type === 'table') {
      drawTable(ctx, node);
      return;
    }
    if (type === 'pen') {
      // 中点二次平滑；单点画圆点。points 相对节点原点。20260923-chenweihua（T28-04）
      const pts = node.points;
      if (!pts || pts.length < 2) return;
      const color = node.style?.stroke?.color ?? '#111827';
      const width = node.style?.stroke?.width ?? 2;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (pts.length === 2) {
        ctx.beginPath();
        ctx.arc(pts[0]!, pts[1]!, width / 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.beginPath();
      ctx.moveTo(pts[0]!, pts[1]!);
      for (let i = 2; i + 3 < pts.length; i += 2) {
        const x = pts[i]!;
        const y = pts[i + 1]!;
        const nx = pts[i + 2]!;
        const ny = pts[i + 3]!;
        ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      }
      ctx.lineTo(pts[pts.length - 2]!, pts[pts.length - 1]!);
      ctx.stroke();
      return;
    }
    if (isShapePathType(type)) {
      const d = shapePathD(type, node.width, node.height);
      const path = d ? new Path2D(d) : null;
      fillAndStroke(ctx, node, path, '#93c5fd');
      const label = String(node.props?.text ?? '');
      if (label) drawWrappedText(ctx, node, label, { pad: 6 });
      return;
    }
    if (type === 'shapeRound' || type === 'shapeRect' || type === 'rect' || type === 'frame' || type === 'frameBoard') {
      fillAndStroke(ctx, node, null, type.startsWith('frame') ? 'rgba(255,255,255,0.6)' : '#e5e7eb');
      const label = String(node.props?.text ?? '');
      if (label) drawWrappedText(ctx, node, label, { pad: 6 });
      return;
    }
    if (type === 'text' || type === 'button' || type === 'comment' || type === 'badge' || type === 'tag') {
      fillAndStroke(ctx, node, null, type === 'button' ? '#2563eb' : 'transparent');
      const text = String(node.props?.text ?? node.props?.label ?? node.name ?? '');
      if (text) drawWrappedText(ctx, node, text);
      return;
    }
    if (type === 'image') {
      const src = String(node.props?.src ?? '');
      if (src) {
        const img = loadImage(src);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, 0, 0, node.width, node.height);
          return;
        }
      }
      fillAndStroke(ctx, node, null, '#e5e7eb');
      drawWrappedText(ctx, node, '图片');
      return;
    }
    fillAndStroke(ctx, node, null, '#d1d5db');
  } finally {
    ctx.globalAlpha = prevAlpha;
  }
}

/**
 * 世界坐标绘制：translate + 可选 rotate。
 */
export function drawNodeWorld(ctx: CanvasRenderingContext2D, node: ComponentSchema): void {
  if (node.hidden) return;
  ctx.save();
  const cx = node.left + node.width / 2;
  const cy = node.top + node.height / 2;
  const rot = node.rotate || 0;
  if (rot) {
    ctx.translate(cx, cy);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.translate(-node.width / 2, -node.height / 2);
  } else {
    ctx.translate(node.left, node.top);
  }
  drawNodeLocal(ctx, node);
  ctx.restore();
}

/** 按 zIndex 升序绘制（后画在上） */
export function drawNodesWorld(
  ctx: CanvasRenderingContext2D,
  nodes: readonly ComponentSchema[],
  visibleIds?: ReadonlySet<string> | null
): void {
  const list = nodes.slice().sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  for (let i = 0; i < list.length; i += 1) {
    const n = list[i]!;
    if (visibleIds && !visibleIds.has(n.id)) continue;
    drawNodeWorld(ctx, n);
  }
}

/** 世界点落在表格哪一格；非表格返回 null。20260923-chenweihua */
export function hitTableCell(
  node: ComponentSchema,
  world: { x: number; y: number }
): { row: number; col: number } | null {
  if (node.type !== 'table') return null;
  const cells = normalizeCells(node.props?.cells);
  const { rows, cols } = cellSize(cells);
  if (rows <= 0 || cols <= 0) return null;
  const lx = world.x - node.left;
  const ly = world.y - node.top;
  if (lx < 0 || ly < 0 || lx > node.width || ly > node.height) return null;
  const col = Math.min(cols - 1, Math.max(0, Math.floor((lx / node.width) * cols)));
  const row = Math.min(rows - 1, Math.max(0, Math.floor((ly / node.height) * rows)));
  return { row, col };
}
