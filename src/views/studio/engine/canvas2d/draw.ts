/**
 * Canvas2D 节点绘制（便签/形状/文本/图片/表格/画笔/连线）（P1-T28-01～05）。
 *
 * 世界坐标绘制；调用方已把 ctx 变换到视口。20260923-chenweihua
 */

import { isShapePathType, shapePathD } from '../../core/shapePath';
import { isActiveMask, maskByTargetId, maskPath2DForChild } from '../../core/mask';
import { ellipseArcPath, polygonPath, starPath } from '../../core/specific/geom';
import { imageClipShapePathD, readImageClipShape } from '../../core/specific/clipShape';
import { peekFilteredImage, readImageFilters } from '../../core/imageFilters';
import { buildPenWidthSegments, readPenPressures } from '../../core/specific/penPressure';
import {
  readEllipseArc,
  readFrameShowLabel,
  readInnerRatio,
  readPoints,
  readPolygonRotate,
  readShapeStar,
  readSides
} from '../../core/specific/read';
import { cellSize, normalizeCells, readTableHeader } from '../../core/table/cells';
import { wrapCached } from '../../core/text/wrapCached';
import { readTextRuns, resolveSpanVisual, textToSegments } from '../../core/text/runs';
import { resolveNodeTextStyle } from '../../core/text/styles';
import { nodeWithResolvedTokens } from '../../core/token/applyBindings';
import type { TokenCollection } from '../../types/token';
import type { Paint, StrokeStyle } from '../../types/paint';
import { paintToCanvas } from '../../core/paint';
import type { ComponentSchema } from '../../types/schema';
import type { TextStyleDef } from '../../types/textStyle';
import { type NodeOffset2, paintConnectorWorld } from './connectorGeom';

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
  const fillPaint = node.style?.fill;
  const fill = resolveSolidFill(fillPaint, fallbackFill);
  const stroke = node.style?.stroke;
  if (fill !== 'transparent') {
    // 渐变填充：canvas 直接吃 CanvasGradient；solid/none/image 维持原有纯色口径。20261004-chenweihua
    const gradFill =
      fillPaint && (fillPaint.type === 'linear' || fillPaint.type === 'radial')
        ? paintToCanvas(ctx, fillPaint, node.width, node.height)
        : null;
    ctx.fillStyle = gradFill ?? fill;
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
    // 渐变描边：canvas 可直接吃 CanvasGradient，无需 DOM 那套双层 background。20261004-chenweihua
    const grad = strokeGradientPaint(stroke);
    ctx.strokeStyle =
      grad === null ? stroke.color : (paintToCanvas(ctx, grad, node.width, node.height) ?? stroke.color);
    ctx.lineWidth = stroke.width;
    // 拐角：仅在用户显式选择时覆盖，未设置保持 ctx 默认 miter ——
    // 与加入本字段前的画布渲染逐像素一致（B13，20261005-chenweihua）。
    // ctx 状态由 drawNodeWorld 的 save/restore 隔离，不会外溢到其它节点。
    if (stroke.lineJoin) ctx.lineJoin = stroke.lineJoin;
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

/** 描边的渐变值；无渐变返回 null 走纯色 */
function strokeGradientPaint(stroke: StrokeStyle): Paint | null {
  return stroke.paint ?? null;
}

/**
 * 帧名条：框外上方，对齐 DOM .studio-node__frame-label。20260923-chenweihua（T28-08）
 */
function drawFrameTitle(ctx: CanvasRenderingContext2D, node: ComponentSchema, title: string): void {
  const size = 11;
  ctx.fillStyle = '#6b7280';
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  let text = title;
  const maxW = Math.max(8, node.width);
  if (ctx.measureText(text).width > maxW) {
    while (text.length > 1 && ctx.measureText(`${text}…`).width > maxW) {
      text = text.slice(0, -1);
    }
    text = `${text}…`;
  }
  ctx.fillText(text, 0, -2);
}

/**
 * 多行文本：复用 wrapCached（与 DOM 布局同算法）。
 * 有 props.runs 时按段绘制字级样式（P3-T39-02）。
 * 20260923-chenweihua（T28-03）
 */
export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  node: ComponentSchema,
  text: string,
  opts?: { pad?: number; maxLines?: number; textStyles?: readonly TextStyleDef[] | null }
): void {
  if (!text) return;
  const baseStyle =
    typeof node.props?.textStyleId === 'string' && opts?.textStyles?.length
      ? resolveNodeTextStyle(node.style, node.props.textStyleId, opts.textStyles)
      : node.style;
  const st = baseStyle ?? {};
  const size = st?.fontSize ?? 14;
  const family = st?.fontFamily ?? 'system-ui, sans-serif';
  const weight = st?.fontWeight ?? 400;
  const lineHeight = st?.lineHeight ?? 1.4;
  const pad = opts?.pad ?? 8;
  const maxW = Math.max(1, node.width - pad * 2);
  const runs = readTextRuns(node.props?.runs, text.length);

  // 有区间样式：按段量测并逐段 fillText（同行内多 run）。20260923-chenweihua
  if (runs.length > 0) {
    const segments = textToSegments(text, runs);
    const lh = size * lineHeight;
    const maxLines = opts?.maxLines ?? Math.max(1, Math.floor((node.height - pad * 2) / lh));
    const align = st?.textAlign ?? 'left';
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, node.width, node.height);
    ctx.clip();
    ctx.textBaseline = 'top';
    // 先按基线字号折行：用基样式 wrap 得行边界，再在行内切段绘制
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
    let charAt = 0;
    const lines = wrapped.lines.slice(0, maxLines);
    for (let li = 0; li < lines.length; li += 1) {
      const line = lines[li]!;
      const lineStart = charAt;
      const lineEnd = charAt + line.length;
      charAt = lineEnd;
      // 跳过换行符（wrap 按 \n 分段时 lines 不含 \n，但原文可能多 1）
      if (text[charAt] === '\n') charAt += 1;
      const y = pad + li * lh;
      if (y > node.height - pad) break;
      // 行内 runs：只取与 [lineStart,lineEnd) 相交的段
      const parts: { text: string; style: ReturnType<typeof resolveSpanVisual> }[] = [];
      for (const seg of segments) {
        const a = Math.max(seg.start, lineStart);
        const b = Math.min(seg.end, lineEnd);
        if (b <= a) continue;
        parts.push({
          text: text.slice(a, b),
          style: resolveSpanVisual(st, seg.style)
        });
      }
      if (parts.length === 0) continue;
      let totalW = 0;
      const widths: number[] = [];
      for (const part of parts) {
        ctx.font = `${part.style.fontStyle === 'italic' ? 'italic ' : ''}${part.style.fontWeight} ${part.style.fontSize}px ${part.style.fontFamily}`;
        const w = ctx.measureText(part.text).width + part.style.letterSpacing * Math.max(0, part.text.length - 1);
        widths.push(w);
        totalW += w;
      }
      let x = align === 'center' ? (node.width - totalW) / 2 : align === 'right' ? node.width - pad - totalW : pad;
      for (let pi = 0; pi < parts.length; pi += 1) {
        const part = parts[pi]!;
        ctx.fillStyle = part.style.color;
        ctx.font = `${part.style.fontStyle === 'italic' ? 'italic ' : ''}${part.style.fontWeight} ${part.style.fontSize}px ${part.style.fontFamily}`;
        if (part.style.letterSpacing) ctx.letterSpacing = `${part.style.letterSpacing}px`;
        else ctx.letterSpacing = '0px';
        ctx.fillText(part.text, x, y);
        if (part.style.textDecoration === 'underline' || part.style.href) {
          ctx.strokeStyle = part.style.color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y + part.style.fontSize);
          ctx.lineTo(x + widths[pi]!, y + part.style.fontSize);
          ctx.stroke();
        }
        if (part.style.textDecoration === 'line-through') {
          ctx.strokeStyle = part.style.color;
          ctx.lineWidth = 1;
          const mid = y + part.style.fontSize * 0.55;
          ctx.beginPath();
          ctx.moveTo(x, mid);
          ctx.lineTo(x + widths[pi]!, mid);
          ctx.stroke();
        }
        x += widths[pi]!;
      }
    }
    ctx.restore();
    return;
  }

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
export function drawNodeLocal(
  ctx: CanvasRenderingContext2D,
  node: ComponentSchema,
  textStyles?: readonly TextStyleDef[] | null
): void {
  if (node.hidden) return;
  const prevAlpha = applyNodeAlpha(ctx, node);
  const wrapBase = textStyles?.length ? { textStyles } : undefined;
  try {
    const type = node.type;
    if (type === 'sticky') {
      fillAndStroke(ctx, node, null, '#fef08a');
      const text = String(node.props?.text ?? node.name ?? '');
      if (text) drawWrappedText(ctx, node, text, wrapBase);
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
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      // 压感落库（D3-3.22）：props.pressure 与点一一对应时按连续同宽段分段渲染。
      // 无/非法压力 = 固定宽，走原单条路径（旧数据兼容）。20260930-chenweihua
      const pressures = readPenPressures(node.props?.pressure, pts.length / 2);
      const segs = pressures ? buildPenWidthSegments(pressures, width) : null;
      if (segs) {
        for (const seg of segs) {
          ctx.lineWidth = seg.width;
          const start = seg.start;
          const end = Math.min(pts.length / 2, start + seg.count);
          if (end - start === 1) {
            ctx.beginPath();
            ctx.arc(pts[start * 2]!, pts[start * 2 + 1]!, seg.width / 2, 0, Math.PI * 2);
            ctx.fill();
            continue;
          }
          ctx.beginPath();
          ctx.moveTo(pts[start * 2]!, pts[start * 2 + 1]!);
          for (let i = start + 1; i + 1 < end; i += 1) {
            const x = pts[i * 2]!;
            const y = pts[i * 2 + 1]!;
            const nx = pts[(i + 1) * 2]!;
            const ny = pts[(i + 1) * 2 + 1]!;
            ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
          }
          ctx.lineTo(pts[(end - 1) * 2]!, pts[(end - 1) * 2 + 1]!);
          ctx.stroke();
        }
        return;
      }
      ctx.lineWidth = width;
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
    // connector 走 drawNodesWorld 世界坐标分支，不在此画。20260923-chenweihua（T28-05）
    if (type === 'connector') {
      return;
    }
    if (isShapePathType(type)) {
      // shapeEllipse 可带弧参数。20260924-chenweihua（D3.15）
      let d: string | null = null;
      if (type === 'shapeEllipse') {
        const arc = readEllipseArc(node.props);
        d = shapePathD(type, node.width, node.height, {
          ellipseArc: arc.legacy
            ? undefined
            : { startAngle: arc.startAngle, endAngle: arc.endAngle, innerRatio: arc.innerRatio }
        });
      } else if (type === 'shapeStar') {
        const star = readShapeStar(node.props);
        d = star.legacy
          ? shapePathD(type, node.width, node.height)
          : starPath(node.width, node.height, star.points, star.innerRatio);
      } else {
        d = shapePathD(type, node.width, node.height);
      }
      const path = d ? new Path2D(d) : null;
      fillAndStroke(ctx, node, path, '#93c5fd');
      const label = String(node.props?.text ?? '');
      if (label) drawWrappedText(ctx, node, label, { pad: 6, ...wrapBase });
      return;
    }
    // 基础椭圆/多边形/星形与 Dom 同径。20260924-chenweihua（D3.15）
    if (type === 'ellipse') {
      const arc = readEllipseArc(node.props);
      const d = arc.legacy
        ? ellipseArcPath(node.width, node.height, 0, 360, 0)
        : ellipseArcPath(node.width, node.height, arc.startAngle, arc.endAngle, arc.innerRatio);
      fillAndStroke(ctx, node, new Path2D(d), '#93c5fd');
      return;
    }
    if (type === 'polygon') {
      const d = polygonPath(
        node.width,
        node.height,
        readSides(node.props?.sides),
        readPolygonRotate(node.props?.rotate)
      );
      fillAndStroke(ctx, node, new Path2D(d), '#93c5fd');
      return;
    }
    if (type === 'star') {
      const d = starPath(
        node.width,
        node.height,
        readPoints(node.props?.points),
        readInnerRatio(node.props?.innerRatio)
      );
      fillAndStroke(ctx, node, new Path2D(d), '#93c5fd');
      return;
    }
    if (type === 'shapeRound' || type === 'shapeRect' || type === 'rect' || type === 'frame' || type === 'frameBoard') {
      const isFrame = type === 'frame' || type === 'frameBoard';
      fillAndStroke(ctx, node, null, isFrame ? 'rgba(255,255,255,0.6)' : '#e5e7eb');
      // 帧名条对齐 DOM showLabel；其它形状走 props.text。20260923-chenweihua（T28-08）
      if (isFrame && readFrameShowLabel(node.props?.showLabel)) {
        const title = String(node.name || node.props?.title || '画框').trim();
        if (title) drawFrameTitle(ctx, node, title);
      } else {
        const label = String(node.props?.text ?? '');
        if (label) drawWrappedText(ctx, node, label, { pad: 6, ...wrapBase });
      }
      return;
    }
    if (type === 'text' || type === 'button' || type === 'comment' || type === 'badge' || type === 'tag') {
      fillAndStroke(ctx, node, null, type === 'button' ? '#2563eb' : 'transparent');
      const text = String(node.props?.text ?? node.props?.label ?? node.name ?? '');
      if (text) drawWrappedText(ctx, node, text, wrapBase);
      return;
    }
    if (type === 'image') {
      const src = String(node.props?.src ?? '');
      if (src) {
        const img = loadImage(src);
        // 图片滤镜（A3，20261005-chenweihua）：位图已备好就用它，否则先用原图画一帧，
        // 预取完成后由 Canvas2D 组件请求重绘补上。无滤镜时 peek 返回 null，行为与改前一致。
        const filtered = peekFilteredImage(src, readImageFilters(node.props));
        const usable = filtered?.canvas ?? (img && img.complete && img.naturalWidth > 0 ? img : null);
        if (usable) {
          // 图片形状裁剪（D3-3.19）：canvas2d 为简化渲染（无 object-fit / 矩形裁剪），
          // 形状 clip 与 DOM 模式一致；无裁剪时保持原 drawImage 行为不变。20260930-chenweihua
          const shape = readImageClipShape(node.props?.clipShape);
          const d = imageClipShapePathD(shape, node.width, node.height);
          if (d) {
            ctx.save();
            ctx.clip(new Path2D(d));
            ctx.drawImage(usable, 0, 0, node.width, node.height);
            ctx.restore();
          } else {
            ctx.drawImage(usable, 0, 0, node.width, node.height);
          }
          return;
        }
      }
      fillAndStroke(ctx, node, null, '#e5e7eb');
      drawWrappedText(ctx, node, '图片', wrapBase);
      return;
    }
    // 非白板专用类型（tabs/input/card/nav 等）占位：色块 + 名称，避免拖入后「看不见」。20260923-chenweihua
    fillAndStroke(ctx, node, null, '#e5e7eb');
    const stub = String(node.name || node.props?.label || node.props?.title || node.type || '').trim();
    if (stub) drawWrappedText(ctx, node, stub, wrapBase);
  } finally {
    ctx.globalAlpha = prevAlpha;
  }
}

/**
 * 世界坐标绘制：translate + 可选 rotate。
 * 连线勿走本函数（见 drawNodesWorld）。20260923-chenweihua
 */
export function drawNodeWorld(
  ctx: CanvasRenderingContext2D,
  node: ComponentSchema,
  tokenCollections?: readonly TokenCollection[] | null,
  tokenMode?: string | null,
  /** 同级蒙版节点；有则 clip 到其轮廓（P3-T39-01）。20260923-chenweihua */
  maskNode?: ComponentSchema | null,
  textStyles?: readonly TextStyleDef[] | null
): void {
  if (node.hidden || node.type === 'connector') return;
  const paintNode =
    tokenCollections && tokenCollections.length > 0 && tokenMode
      ? nodeWithResolvedTokens(node, tokenCollections, tokenMode)
      : node;
  ctx.save();
  const cx = paintNode.left + paintNode.width / 2;
  const cy = paintNode.top + paintNode.height / 2;
  const rot = paintNode.rotate || 0;
  if (rot) {
    ctx.translate(cx, cy);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.translate(-paintNode.width / 2, -paintNode.height / 2);
  } else {
    ctx.translate(paintNode.left, paintNode.top);
  }
  // 蒙版：在 child 局部坐标系 clip（与 DOM clip-path path() 同口径）
  if (maskNode && !isActiveMask(paintNode)) {
    const clip = maskPath2DForChild(maskNode, {
      left: paintNode.left,
      top: paintNode.top,
      width: paintNode.width,
      height: paintNode.height,
      rotate: paintNode.rotate
    });
    if (clip) {
      ctx.clip(clip);
    }
  }
  drawNodeLocal(ctx, paintNode, textStyles);
  ctx.restore();
}

/** 绘制索引：byId + z 序；nodes 引用不变则复用。20260923-chenweihua */
export interface DrawIndex {
  nodes: readonly ComponentSchema[];
  byId: ReadonlyMap<string, ComponentSchema>;
  sorted: readonly ComponentSchema[];
}

export function buildDrawIndex(nodes: readonly ComponentSchema[]): DrawIndex {
  const byId = new Map<string, ComponentSchema>();
  for (let i = 0; i < nodes.length; i += 1) byId.set(nodes[i]!.id, nodes[i]!);
  const sorted = nodes.slice().sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  return { nodes, byId, sorted };
}

/**
 * 按 zIndex 升序绘制。连线用端口解析画世界路径（拖移可跟手）。
 * 传入 DrawIndex 时零分配 Map/sort。20260923-chenweihua（T28-05）
 */
export function drawNodesWorld(
  ctx: CanvasRenderingContext2D,
  nodes: readonly ComponentSchema[],
  visibleIds?: ReadonlySet<string> | null,
  getOffset?: (id: string) => NodeOffset2 | null | undefined,
  index?: DrawIndex | null,
  tokenCollections?: readonly TokenCollection[] | null,
  tokenMode?: string | null,
  zoom = 1,
  textStyles?: readonly TextStyleDef[] | null
): void {
  const idx = index && index.nodes === nodes ? index : buildDrawIndex(nodes);
  const byId = idx.byId;
  const list = idx.sorted;
  // 一页一次蒙版决议；无 isMask 时 map 为空，开销可忽略。20260923-chenweihua
  const masks = maskByTargetId(nodes);
  for (let i = 0; i < list.length; i += 1) {
    const n = list[i]!;
    if (visibleIds && !visibleIds.has(n.id)) continue;
    if (n.hidden) continue;
    if (n.type === 'connector') {
      const prev = ctx.globalAlpha;
      const op = typeof n.opacity === 'number' ? n.opacity : 1;
      ctx.globalAlpha = prev * Math.max(0, Math.min(1, op));
      paintConnectorWorld(ctx, n, byId, getOffset, zoom);
      ctx.globalAlpha = prev;
      continue;
    }
    const mask = masks.get(n.id) ?? null;
    const off = getOffset?.(n.id);
    if (off && (off.dx !== 0 || off.dy !== 0)) {
      ctx.save();
      ctx.translate(off.dx, off.dy);
      drawNodeWorld(ctx, n, tokenCollections, tokenMode, mask, textStyles);
      ctx.restore();
    } else {
      drawNodeWorld(ctx, n, tokenCollections, tokenMode, mask, textStyles);
    }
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
