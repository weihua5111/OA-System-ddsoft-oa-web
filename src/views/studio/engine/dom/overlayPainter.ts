/**
 * 20260917-chenweihua
 * 覆盖层绘制：框选矩形、参考线、等间距标记。
 *
 * 依赖：types/geometry.ts、types/schema.ts（ViewState）、core/coords.ts
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. 全部按**屏幕像素**绘制：世界坐标要先经 worldToLocal 换算。
 *      覆盖层 canvas 放在 .world 之外，不受 transform 影响，
 *      因此线宽恒为 1px —— 放进 .world 会随缩放到 400% 变粗 4 倍（文档 09 §2.8）。
 *   2. **不往文档里插节点、不读 getComputedStyle**：拖动帧不触发样式重算。
 *      静态同距画进一张离屏 canvas，几何没变时整张贴上，不逐条重建路径。
 *   3. 颜色由调用方从 CSS 变量取好后传进来：拖拽中读 getComputedStyle 会强制样式重算。
 */

import { gapInView, sameStaticGaps } from '../../core/spacing';
import { worldToLocal } from '../../core/coords';
import type { ContainerSize } from '../../core/coords';
import type { GapMark, GuideLine, Point, Rect } from '../../types/geometry';
import type { CommentPin, ViewState } from '../../types/schema';

export interface OverlayPalette {
  /** 对齐辅助线颜色：浅色 #f24822 / 深色 #ff6b57 */
  guide: string;
  /** 持久参考线颜色（与对齐线可辨） */
  pageGuide: string;
  /** 等间距标记颜色 */
  gap: string;
  /** 框选描边 */
  marquee: string;
  /** 框选填充 */
  marqueeFill: string;
  /** 辅助网格线。刻意比参考线弱得多：网格是背景参照，抢眼会盖住真正的对齐信息 */
  grid: string;
}

export interface PaintTarget {
  ctx: CanvasRenderingContext2D;
  /** 覆盖层可视尺寸（CSS 像素） */
  size: ContainerSize;
  view: ViewState;
  palette: OverlayPalette;
}

/** 间距标记两端短线的长度（屏幕像素）。与 Figma 的间距标记视觉一致 */
const TICK = 6;
/**
 * 相同间距按缝宽取色：同一距离值始终同一对颜色，不同距离值错开。
 * 同距才铺浅色大块；常规邻距只画线。20260921-chenweihua / 20260922
 */
const EQUAL_GAP_COLORS = [
  { color: '#E53935', bg: 'rgba(229, 57, 53, 0.25)' },
  { color: '#1E88E5', bg: 'rgba(30, 136, 229, 0.25)' },
  { color: '#43A047', bg: 'rgba(67, 160, 71, 0.25)' },
  { color: '#FB8C00', bg: 'rgba(251, 140, 0, 0.25)' },
  { color: '#8E24AA', bg: 'rgba(142, 36, 170, 0.25)' },
  { color: '#00ACC1', bg: 'rgba(0, 172, 193, 0.25)' },
  { color: '#D81B60', bg: 'rgba(216, 27, 96, 0.25)' },
  { color: '#6D4C41', bg: 'rgba(109, 76, 65, 0.25)' },
  { color: '#546E7A', bg: 'rgba(84, 110, 122, 0.25)' },
  { color: '#7CB342', bg: 'rgba(124, 179, 66, 0.25)' },
  { color: '#FFB300', bg: 'rgba(255, 179, 0, 0.25)' },
  { color: '#5E35B1', bg: 'rgba(94, 53, 177, 0.25)' }
];
/**
 * 被拖对象自己的缝、还没和别处同宽时，按对面组件取色，一次拖动内不变。
 * 20260921-chenweihua
 */
const ACTIVE_GAP_COLORS = ['#2196F3', '#4CAF50', '#FF9800', '#9C27B0', '#00BCD4', '#E91E63', '#795548', '#607D8B'];
/** 画布四边距：粉红，与邻距主色区分。20260922-chenweihua */
const PAGE_MARGIN_COLOR = '#E91E63';
/** 近乎等高/等宽：精确粉、近似橙。20260922-chenweihua */
const SIZE_EXACT_COLOR = '#FF1493';
const SIZE_NEAR_COLOR = '#FF9800';
/** 数值标签的字号。量测虚线用这个；拖动间距用加粗 */
const LABEL_FONT = 10;
/** 网格线的屏幕间距下限。比这更密等于糊上一层灰，反而看不清内容 */
const GRID_MIN_SCREEN_SPACING = 4;

/** 加 0.5 让 1px 线落在像素中心，否则边缘会糊成 2px */
function crisp(value: number): number {
  return Math.round(value) + 0.5;
}

/**
 * 画辅助网格（工作区网格，不落文档）。
 *
 * 画在覆盖层而不是 DOM 背景里，是为了让线宽恒为 1 屏幕像素：
 * 放进 `.world` 会跟着缩放，400% 下网格线粗到 4px，把内容全糊住。
 * 因此这里按屏幕像素算间距，并用取模把起点对到最近的格线，
 * 平移时网格跟着动而不会「粘」在视口上。
 */
export function drawGrid(target: PaintTarget, size: number, enabled: boolean): void {
  if (!enabled || !Number.isFinite(size) || size <= 0) return;
  const { ctx, view, palette } = target;

  const step = size * view.zoom;
  if (step < GRID_MIN_SCREEN_SPACING) return;

  // 世界原点在屏幕上的位置：screen = world * zoom + view（与 core/coords.ts 一致）
  const offsetX = ((view.x % step) + step) % step;
  const offsetY = ((view.y % step) + step) % step;

  ctx.strokeStyle = palette.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = offsetX; x <= target.size.width; x += step) {
    ctx.moveTo(crisp(x), 0);
    ctx.lineTo(crisp(x), target.size.height);
  }
  for (let y = offsetY; y <= target.size.height; y += step) {
    ctx.moveTo(0, crisp(y));
    ctx.lineTo(target.size.width, crisp(y));
  }
  ctx.stroke();
}

/** 画框选矩形 */
export function drawMarquee(target: PaintTarget, rect: Rect | null): void {
  if (!rect) return;
  const { ctx, view, palette } = target;
  const start = worldToLocal({ x: rect.left, y: rect.top }, view);
  const end = worldToLocal({ x: rect.left + rect.width, y: rect.top + rect.height }, view);

  ctx.fillStyle = palette.marqueeFill;
  ctx.fillRect(start.x, start.y, end.x - start.x, end.y - start.y);
  ctx.strokeStyle = palette.marquee;
  ctx.lineWidth = 1;
  ctx.strokeRect(crisp(start.x), crisp(start.y), Math.round(end.x - start.x), Math.round(end.y - start.y));
}

/** 画对齐辅助线。一律用吸附高亮色（橙/红），靠近参考线时用户能明显看到「吸住了」 */
export function drawGuides(target: PaintTarget, lines: GuideLine[]): void {
  if (lines.length === 0) return;
  const { ctx, view, palette } = target;

  ctx.strokeStyle = palette.guide;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const line of lines) {
    const from =
      line.axis === 'x'
        ? worldToLocal({ x: line.pos, y: line.from }, view)
        : worldToLocal({ x: line.from, y: line.pos }, view);
    const to =
      line.axis === 'x'
        ? worldToLocal({ x: line.pos, y: line.to }, view)
        : worldToLocal({ x: line.to, y: line.pos }, view);
    ctx.moveTo(crisp(from.x), crisp(from.y));
    ctx.lineTo(crisp(to.x), crisp(to.y));
  }
  ctx.stroke();
}

export interface PageGuideDraw {
  axis: 'x' | 'y';
  position: number;
  /** 选中高亮 */
  selected?: boolean;
  color?: string;
  /** 页面参考线 id；吸附命中时用来把该线改成橙色 */
  id?: string;
}

/**
 * 画页面持久参考线（贯穿视口）。
 * 默认 pageGuide 蓝；若本帧吸附命中该线，改为橙色高亮（与对齐辅助线同色），
 * 让用户一眼看出「吸到了这条标尺线」。
 * 20260918-chenweihua
 */
export function drawPageGuides(
  target: PaintTarget,
  input: {
    guides: PageGuideDraw[];
    transient: PageGuideDraw | null;
    snapHitIds?: Set<string>;
  }
): void {
  const { ctx, size, view, palette } = target;
  const all = input.transient ? [...input.guides, input.transient] : input.guides;
  if (all.length === 0) return;
  const snapHitIds = input.snapHitIds;

  for (const g of all) {
    const hit = Boolean(g.id && snapHitIds?.has(g.id));
    // 1.5px 半透明蓝为基础；选中 2px 不透明；吸附命中时脉冲发光（蓝调，与对齐辅助线橙色区分）。
    // 20260930-chenweihua（面板UI精致化 T6）
    ctx.save();
    if (hit) {
      const pulseA = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(Date.now() / 150));
      ctx.strokeStyle = '#0d99ff';
      ctx.globalAlpha = pulseA;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#0d99ff';
      ctx.shadowBlur = 8;
    } else {
      ctx.strokeStyle = g.color || palette.pageGuide;
      ctx.globalAlpha = g.selected ? 0.95 : 0.55;
      ctx.lineWidth = g.selected ? 2 : 1.5;
    }
    ctx.beginPath();
    if (g.axis === 'x') {
      const x = Math.round(worldToLocal({ x: g.position, y: 0 }, view).x) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size.height);
    } else {
      const y = Math.round(worldToLocal({ x: 0, y: g.position }, view).y) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(size.width, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * 画列/行半透明色带（先于格线，世界矩形 → 屏幕）。
 * 同色批 fill；越界跳过。20260923-chenweihua
 */
export function drawLayoutGridFills(
  target: PaintTarget,
  fills: readonly { left: number; top: number; width: number; height: number; color: string }[]
): void {
  if (fills.length === 0) return;
  const { ctx, size, view } = target;
  const zoom = view.zoom > 0 ? view.zoom : 1;

  let i = 0;
  while (i < fills.length) {
    const color = fills[i]!.color;
    let j = i + 1;
    while (j < fills.length && fills[j]!.color === color) j += 1;
    ctx.fillStyle = color;
    for (let k = i; k < j; k += 1) {
      const f = fills[k]!;
      const x = Math.round(f.left * zoom + view.x);
      const y = Math.round(f.top * zoom + view.y);
      const w = Math.round(f.width * zoom);
      const h = Math.round(f.height * zoom);
      if (w <= 0 || h <= 0) continue;
      if (x + w < -1 || y + h < -1 || x > size.width + 1 || y > size.height + 1) continue;
      ctx.fillRect(x, y, w, h);
    }
    i = j;
  }
}

/**
 * 画容器布局网格 / 基线网格条带（屏幕像素线宽）。
 * 按轴分抽稀（防同色 xy 误杀）；线段裁在 line.from~to（容器内）。20260923-chenweihua
 */
export function drawLayoutGridBands(
  target: PaintTarget,
  lines: readonly { axis: 'x' | 'y'; pos: number; color: string; from: number; to: number }[]
): void {
  if (lines.length === 0) return;
  const { ctx, size, view } = target;
  const zoom = view.zoom > 0 ? view.zoom : 1;
  const minWorld = 2 / zoom;

  let i = 0;
  while (i < lines.length) {
    const color = lines[i]!.color;
    let j = i + 1;
    while (j < lines.length && lines[j]!.color === color) j += 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    let prevX = Number.NaN;
    let prevY = Number.NaN;
    for (let k = i; k < j; k += 1) {
      const line = lines[k]!;
      if (line.axis === 'x') {
        if (Number.isFinite(prevX) && Math.abs(line.pos - prevX) < minWorld) continue;
        prevX = line.pos;
        const x = Math.round(line.pos * zoom + view.x) + 0.5;
        if (x < -1 || x > size.width + 1) continue;
        const y0 = Math.round(line.from * zoom + view.y) + 0.5;
        const y1 = Math.round(line.to * zoom + view.y) + 0.5;
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y1);
      } else {
        if (Number.isFinite(prevY) && Math.abs(line.pos - prevY) < minWorld) continue;
        prevY = line.pos;
        const y = Math.round(line.pos * zoom + view.y) + 0.5;
        if (y < -1 || y > size.height + 1) continue;
        const x0 = Math.round(line.from * zoom + view.x) + 0.5;
        const x1 = Math.round(line.to * zoom + view.x) + 0.5;
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
      }
    }
    ctx.stroke();
    i = j;
  }
}

/**
 * 设备安全区参考线（帧本地 insets → 屏幕）。
 * 与布局网格同裁剪/抽稀口径；单色直绘，零临时对象。20260923-chenweihua（P2-T34-02）
 */
export function drawSafeAreaGuides(
  target: PaintTarget,
  lines: readonly { axis: 'x' | 'y'; pos: number; from: number; to: number }[],
  color: string
): void {
  if (lines.length === 0) return;
  const { ctx, size, view } = target;
  const zoom = view.zoom > 0 ? view.zoom : 1;
  const minWorld = 2 / zoom;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  let prevX = Number.NaN;
  let prevY = Number.NaN;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (line.axis === 'x') {
      if (Number.isFinite(prevX) && Math.abs(line.pos - prevX) < minWorld) continue;
      prevX = line.pos;
      const x = Math.round(line.pos * zoom + view.x) + 0.5;
      if (x < -1 || x > size.width + 1) continue;
      const y0 = Math.round(line.from * zoom + view.y) + 0.5;
      const y1 = Math.round(line.to * zoom + view.y) + 0.5;
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
    } else {
      if (Number.isFinite(prevY) && Math.abs(line.pos - prevY) < minWorld) continue;
      prevY = line.pos;
      const y = Math.round(line.pos * zoom + view.y) + 0.5;
      if (y < -1 || y > size.height + 1) continue;
      const x0 = Math.round(line.from * zoom + view.x) + 0.5;
      const x1 = Math.round(line.to * zoom + view.x) + 0.5;
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
    }
  }
  ctx.stroke();
}

/**
 * 画间距标记。
 *
 * 拖动：同宽缝按距离取色并铺色带；还没同宽的缝按对面组件取色。数值是白底色字，标在线外侧。
 * 量测（虚线）：参考线色 + 两端短线，和拖动区分开。
 * 20260921-chenweihua
 */
/** 活动缝每帧都变；静态同距在手势里经常一整段不变，画进离屏画布再贴上去。20260922-chenweihua */
const staticScratch: GapMark[] = [];
const liveScratch: GapMark[] = [];
let staticCache: HTMLCanvasElement | null = null;
let staticCacheCtx: CanvasRenderingContext2D | null = null;
let cachedStatic: GapMark[] = [];
let cachedViewX = Number.NaN;
let cachedViewY = Number.NaN;
let cachedZoom = Number.NaN;
let cachedWidth = 0;
let cachedHeight = 0;
let cachedDpr = 0;

/** 微移/选区重算后丢掉离屏同距，避免旧色带贴在新几何上。20260922-chenweihua */
export function clearStaticGapCache(): void {
  cachedStatic = [];
  cachedViewX = Number.NaN;
  cachedViewY = Number.NaN;
  cachedZoom = Number.NaN;
  cachedWidth = 0;
  cachedHeight = 0;
  cachedDpr = 0;
}

export function drawGaps(target: PaintTarget, gaps: GapMark[]): void {
  if (gaps.length === 0) return;
  const { ctx, view, size } = target;
  const zoom = view.zoom || 1;
  // 标签在线外约 16px，再留字盒，贴边的缝不要被裁掉。20260922-chenweihua
  const pad = 28 / zoom;
  const visible = {
    left: (0 - view.x) / zoom - pad,
    top: (0 - view.y) / zoom - pad,
    right: (size.width - view.x) / zoom + pad,
    bottom: (size.height - view.y) / zoom + pad
  };
  const dpr = ctx.getTransform().a || 1;

  staticScratch.length = 0;
  liveScratch.length = 0;
  for (const mark of gaps) {
    // size/page 都不走离屏静态层：前者是跟手的角标，后者随选区变
    if (mark.kind === 'size' || mark.kind === 'page' || mark.related || mark.dashed) liveScratch.push(mark);
    else staticScratch.push(mark);
  }

  // 活动缝在下、静态同距在上，和 detectSpacing 的拼接顺序一致
  if (liveScratch.length > 0) paintGapList(target, liveScratch, visible);
  if (staticScratch.length > 0) paintStaticGaps(target, visible, dpr);

  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
}

function paintGapList(
  target: PaintTarget,
  marks: GapMark[],
  visible: { left: number; top: number; right: number; bottom: number }
): void {
  const { ctx, palette } = target;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const mark of marks) {
    // size 是贴着兄弟画的小角标，锚点不在缝上，不能按缝的可见性筛掉
    if (gapInView(mark, visible) || mark.kind === 'size') {
      if (mark.dashed) drawMeasureGap(target, mark, palette.pageGuide);
      else if (mark.kind === 'size') drawSizeMark(target, mark);
      else drawMoveGap(target, mark);
    }
  }
}

function staticViewSame(view: ViewState, size: ContainerSize, dpr: number): boolean {
  return (
    cachedViewX === view.x &&
    cachedViewY === view.y &&
    cachedZoom === view.zoom &&
    cachedWidth === size.width &&
    cachedHeight === size.height &&
    cachedDpr === dpr
  );
}

function rememberStatic(view: ViewState, size: ContainerSize, dpr: number): void {
  cachedStatic = staticScratch.slice();
  cachedViewX = view.x;
  cachedViewY = view.y;
  cachedZoom = view.zoom;
  cachedWidth = size.width;
  cachedHeight = size.height;
  cachedDpr = dpr;
}

/** 静态同距没变就贴上一帧的位图；被挡住或视口变了才重画。 */
function paintStaticGaps(
  target: PaintTarget,
  visible: { left: number; top: number; right: number; bottom: number },
  dpr: number
): void {
  const { ctx, view, size } = target;
  const cache = staticCache;
  const reusable = cache && sameStaticGaps(cachedStatic, staticScratch) && staticViewSame(view, size, dpr);
  if (reusable && cache) {
    ctx.drawImage(cache, 0, 0, cache.width / dpr, cache.height / dpr);
    return;
  }

  const pxW = Math.max(1, Math.round(size.width * dpr));
  const pxH = Math.max(1, Math.round(size.height * dpr));
  if (!staticCache) staticCache = document.createElement('canvas');
  if (staticCache.width !== pxW || staticCache.height !== pxH) {
    staticCache.width = pxW;
    staticCache.height = pxH;
    staticCacheCtx = staticCache.getContext('2d');
  } else if (!staticCacheCtx) {
    staticCacheCtx = staticCache.getContext('2d');
  }
  if (!staticCacheCtx) {
    paintGapList(target, staticScratch, visible);
    return;
  }

  staticCacheCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  staticCacheCtx.clearRect(0, 0, size.width, size.height);
  paintGapList({ ...target, ctx: staticCacheCtx }, staticScratch, visible);
  rememberStatic(view, size, dpr);
  ctx.drawImage(staticCache, 0, 0, staticCache.width / dpr, staticCache.height / dpr);
}

/** 同一缝宽的字宽不变，拖动帧里不要对每条缝都 measureText。 */
const moveLabelWidth = new Map<string, number>();

function moveLabelBox(ctx: CanvasRenderingContext2D, text: string): number {
  const cached = moveLabelWidth.get(text);
  if (cached !== undefined) return cached;
  const width = ctx.measureText(text).width;
  moveLabelWidth.set(text, width);
  return width;
}

/**
 * 拖动/选中间距配色：同距有线色+浅色大块；常规邻距/四边距只有线色。
 * 20260922-chenweihua
 */
function moveGapInk(mark: GapMark): { color: string; fill: string | null } {
  if (mark.kind === 'page') return { color: PAGE_MARGIN_COLOR, fill: null };
  if (mark.equal != null) {
    const pair = EQUAL_GAP_COLORS[Math.abs(mark.equal) % EQUAL_GAP_COLORS.length];
    return { color: pair.color, fill: pair.bg };
  }
  const tone = mark.tone ?? 0;
  return { color: ACTIVE_GAP_COLORS[Math.abs(tone) % ACTIVE_GAP_COLORS.length], fill: null };
}

function drawMoveGap(target: PaintTarget, mark: GapMark): void {
  const { ctx, view } = target;
  const ink = moveGapInk(mark);
  const head =
    mark.axis === 'x'
      ? worldToLocal({ x: mark.from, y: mark.cross }, view)
      : worldToLocal({ x: mark.cross, y: mark.from }, view);
  const tail =
    mark.axis === 'x'
      ? worldToLocal({ x: mark.to, y: mark.cross }, view)
      : worldToLocal({ x: mark.cross, y: mark.to }, view);

  // 仅同距铺缝带宽浅色底；常规邻距不要大块底。20260922-chenweihua
  if (ink.fill && mark.band != null && mark.bandSize != null) {
    const pad = mark.bandSize > 0 ? 0 : 4 / (view.zoom || 1);
    const band = mark.band - pad;
    const bandSize = mark.bandSize > 0 ? mark.bandSize : pad * 2;
    const topLeft =
      mark.axis === 'x' ? worldToLocal({ x: mark.from, y: band }, view) : worldToLocal({ x: band, y: mark.from }, view);
    const bottomRight =
      mark.axis === 'x'
        ? worldToLocal({ x: mark.to, y: band + bandSize }, view)
        : worldToLocal({ x: band + bandSize, y: mark.to }, view);
    ctx.fillStyle = ink.fill;
    ctx.fillRect(topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y);
  }

  ctx.strokeStyle = ink.color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(crisp(head.x), crisp(head.y));
  ctx.lineTo(crisp(tail.x), crisp(tail.y));
  ctx.stroke();

  // 数值离开线段，白底色字，短缝也能看见
  const dx = tail.x - head.x;
  const dy = tail.y - head.y;
  const len = Math.hypot(dx, dy) || 1;
  const labelX = (head.x + tail.x) / 2 + (-dy / len) * 16;
  const labelY = (head.y + tail.y) / 2 + (dx / len) * 16;
  const text = mark.label ?? `${Math.round(mark.gap)}px`;
  ctx.font = 'bold 12px system-ui, sans-serif';
  const textWidth = moveLabelBox(ctx, text);
  const pad = 6;
  const height = 18;
  const left = labelX - textWidth / 2 - pad;
  const top = labelY - height / 2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.fillRect(left, top, textWidth + pad * 2, height);
  ctx.strokeStyle = mark.kind === 'page' ? PAGE_MARGIN_COLOR : 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left, top, textWidth + pad * 2, height);
  ctx.fillStyle = ink.color;
  ctx.fillText(text, labelX, labelY);
}

/** 近乎等高/等宽：只画文案角标，不画长缝。20260922-chenweihua */
function drawSizeMark(target: PaintTarget, mark: GapMark): void {
  const { ctx, view } = target;
  const exact = (mark.tone ?? 0) === 0;
  const color = exact ? SIZE_EXACT_COLOR : SIZE_NEAR_COLOR;
  const at =
    mark.axis === 'x'
      ? worldToLocal({ x: mark.from - 8 / (view.zoom || 1), y: mark.cross }, view)
      : worldToLocal({ x: mark.cross, y: mark.from - 12 / (view.zoom || 1) }, view);
  const text = mark.label ?? `${Math.round(mark.gap)}px`;
  ctx.font = exact ? 'bold 14px system-ui, sans-serif' : 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textWidth = ctx.measureText(text).width;
  const pad = 5;
  const height = 18;
  const left = at.x - textWidth / 2 - pad;
  const top = at.y - height / 2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.fillRect(left, top, textWidth + pad * 2, height);
  ctx.strokeStyle = color;
  ctx.lineWidth = exact ? 1.5 : 1;
  ctx.setLineDash([]);
  ctx.strokeRect(left, top, textWidth + pad * 2, height);
  ctx.fillStyle = color;
  ctx.fillText(text, at.x, at.y);
}

/** 悬停量测：虚线 + 两端短线，不参与拖动配色 */
function drawMeasureGap(target: PaintTarget, mark: GapMark, stroke: string): void {
  const { ctx, view } = target;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
  ctx.setLineDash([4, 3]);
  ctx.font = `${LABEL_FONT}px system-ui, sans-serif`;
  const head =
    mark.axis === 'x'
      ? worldToLocal({ x: mark.from, y: mark.cross }, view)
      : worldToLocal({ x: mark.cross, y: mark.from }, view);
  const tail =
    mark.axis === 'x'
      ? worldToLocal({ x: mark.to, y: mark.cross }, view)
      : worldToLocal({ x: mark.cross, y: mark.to }, view);

  ctx.beginPath();
  if (mark.axis === 'x') {
    ctx.moveTo(crisp(head.x), head.y - TICK / 2);
    ctx.lineTo(crisp(head.x), head.y + TICK / 2);
    ctx.moveTo(crisp(tail.x), tail.y - TICK / 2);
    ctx.lineTo(crisp(tail.x), tail.y + TICK / 2);
  } else {
    ctx.moveTo(head.x - TICK / 2, crisp(head.y));
    ctx.lineTo(head.x + TICK / 2, crisp(head.y));
    ctx.moveTo(tail.x - TICK / 2, crisp(tail.y));
    ctx.lineTo(tail.x + TICK / 2, crisp(tail.y));
  }
  ctx.moveTo(crisp(head.x), crisp(head.y));
  ctx.lineTo(crisp(tail.x), crisp(tail.y));
  ctx.stroke();

  const text = String(Math.round(mark.gap));
  const width = ctx.measureText(text).width + 8;
  const span = Math.abs(mark.axis === 'x' ? tail.x - head.x : tail.y - head.y);
  if (span < width + TICK) return;
  const centerX = (head.x + tail.x) / 2;
  const centerY = (head.y + tail.y) / 2;
  ctx.fillStyle = stroke;
  ctx.fillRect(centerX - width / 2, centerY - LABEL_FONT * 0.8, width, LABEL_FONT * 1.6);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, centerX, centerY);
}

// ============================================================
// 工具预览与激光笔轨迹（都在覆盖层画，保证线宽恒定 1 屏幕像素）
// ============================================================

/**
 * 画一条多段折线（世界坐标入参）。
 *
 * 画笔拖拽预览、连线拖拽预览共用：连线就是「首尾两点」的特例。
 * 内部自行 worldToLocal，调用方无需关心覆盖层是屏幕像素。
 */
// eslint-disable-next-line max-params -- 折线绘制入参固定为四点，拆对象无收益
export function drawPolyline(target: PaintTarget, pts: Point[], color: string, width: number): void {
  if (pts.length < 2) return;
  const { ctx, view } = target;
  const local = pts.map(p => worldToLocal(p, view));

  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(local[0].x, local[0].y);
  for (let i = 1; i < local.length; i += 1) ctx.lineTo(local[i].x, local[i].y);
  ctx.stroke();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
}

/**
 * 自动布局换位插入蓝线（世界坐标线段 → 屏幕像素）。
 * 颜色取对齐辅助线同色，保证与 Figma 换位反馈一致可辨。
 * 20260918-chenweihua
 */
export function drawLayoutInsert(
  target: PaintTarget,
  line: { x1: number; y1: number; x2: number; y2: number } | null
): void {
  if (!line) return;
  const { ctx, view, palette } = target;
  const a = worldToLocal({ x: line.x1, y: line.y1 }, view);
  const b = worldToLocal({ x: line.x2, y: line.y2 }, view);
  ctx.strokeStyle = palette.guide;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(crisp(a.x), crisp(a.y));
  ctx.lineTo(crisp(b.x), crisp(b.y));
  ctx.stroke();
}

/** 拖入自动布局容器时的高亮框（世界矩形） */
export function drawLayoutDropTarget(target: PaintTarget, box: Rect): void {
  const { ctx, view, palette } = target;
  const tl = worldToLocal({ x: box.left, y: box.top }, view);
  const br = worldToLocal({ x: box.left + box.width, y: box.top + box.height }, view);
  const w = br.x - tl.x;
  const h = br.y - tl.y;
  ctx.strokeStyle = palette.guide;
  ctx.lineWidth = 2;
  ctx.strokeRect(crisp(tl.x), crisp(tl.y), Math.round(w), Math.round(h));
  ctx.fillStyle = palette.marqueeFill;
  ctx.fillRect(tl.x, tl.y, w, h);
}

/**
 * 激光笔轨迹：红色光晕 + 亮芯两层描边。
 *
 * 输入已是**屏幕局部坐标**（激光笔的轨迹是「光标在视口里划过」，不随画布平移缩放重放），
 * 与 marquee 的 rect 同一坐标系 —— 因此这里不再做 worldToLocal。
 * 轨迹的生命周期（850ms 后淡出）由 CanvasDom 的定时器维护，本函数只负责画当前快照。
 */
export function drawLaser(target: PaintTarget, pts: Point[]): void {
  if (pts.length < 2) return;
  const { ctx } = target;

  ctx.strokeStyle = 'rgba(255, 59, 48, 0.25)';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();

  ctx.strokeStyle = '#ff3b30';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
}

/** 顶层评论钉。已解决用灰，当前打开加白边。20260919-chenweihua */
export function drawCommentPins(target: PaintTarget, pins: readonly CommentPin[], activeId: string | null): void {
  const { ctx, view } = target;
  for (const pin of pins) {
    if (pin.parentId) continue;
    const p = worldToLocal({ x: pin.x, y: pin.y }, view);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = pin.resolved ? '#94a3b8' : pin.authorColor || '#4c6fff';
    ctx.fill();
    ctx.lineWidth = pin.id === activeId ? 2.5 : 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }
}

/** 其他标签页的光标。坐标是世界坐标。20260919-chenweihua */
export function drawPeerCursors(
  target: PaintTarget,
  peers: readonly { x: number; y: number; color: string; name: string }[]
): void {
  if (peers.length === 0) return;
  const { ctx, view } = target;
  ctx.save();
  ctx.font = '11px sans-serif';
  ctx.textBaseline = 'middle';
  for (const peer of peers) {
    const p = worldToLocal({ x: peer.x, y: peer.y }, view);
    ctx.fillStyle = peer.color;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y + 16);
    ctx.lineTo(p.x + 11, p.y + 12);
    ctx.closePath();
    ctx.fill();
    const label = peer.name || '同事';
    const width = ctx.measureText(label).width;
    ctx.fillRect(p.x + 12, p.y + 12, width + 10, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, p.x + 17, p.y + 20);
  }
  ctx.restore();
}
