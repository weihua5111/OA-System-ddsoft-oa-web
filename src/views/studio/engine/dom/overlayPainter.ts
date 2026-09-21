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
 *   2. **不创建任何 DOM / 不读 getComputedStyle**：每帧只做 clearRect + 十几次 path 调用。
 *      用 DOM 画参考线会每帧触发 style recalc + layout，十几条线时肉眼可见地掉帧。
 *   3. 颜色由调用方从 CSS 变量取好后传进来：拖拽中读 getComputedStyle 会强制样式重算。
 */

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
/** 数值标签的字号 */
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
    ctx.strokeStyle = hit ? palette.guide : g.color || palette.pageGuide;
    ctx.lineWidth = g.selected || hit ? 2 : 1;
    ctx.beginPath();
    if (g.axis === 'x') {
      const x = crisp(worldToLocal({ x: g.position, y: 0 }, view).x);
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size.height);
    } else {
      const y = crisp(worldToLocal({ x: 0, y: g.position }, view).y);
      ctx.moveTo(0, y);
      ctx.lineTo(size.width, y);
    }
    ctx.stroke();
  }
}

/**
 * 画等间距标记：间距段两端各一条垂直短线 + 中间连接线 + 中点数值标签。
 *
 * 与被拖对象直接相关的用主色，页面上「恰好同宽」的其它间距用弱色 ——
 * 一屏同时出现十几段全是主色时，用户分不清该看哪个。
 */
export function drawGaps(target: PaintTarget, gaps: GapMark[]): void {
  if (gaps.length === 0) return;
  const { ctx, view, palette } = target;

  ctx.lineWidth = 1;
  ctx.font = `${LABEL_FONT}px ${'system-ui, sans-serif'}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const mark of gaps) {
    // 量测虚线用参考线蓝；等距实线用 gap 红（文档 16 Q4）
    const stroke = mark.dashed ? palette.pageGuide : palette.gap;
    ctx.strokeStyle = stroke;
    ctx.globalAlpha = mark.related ? 1 : 0.45;
    ctx.setLineDash(mark.dashed ? [4, 3] : []);
    const head =
      mark.axis === 'x'
        ? worldToLocal({ x: mark.from, y: mark.cross }, view)
        : worldToLocal({ x: mark.cross, y: mark.from }, view);
    const tail =
      mark.axis === 'x'
        ? worldToLocal({ x: mark.to, y: mark.cross }, view)
        : worldToLocal({ x: mark.cross, y: mark.to }, view);

    // 两端垂直于间距方向的短线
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
    ctx.stroke();

    // 连接线
    ctx.beginPath();
    ctx.moveTo(crisp(head.x), crisp(head.y));
    ctx.lineTo(crisp(tail.x), crisp(tail.y));
    ctx.stroke();

    // 数值标签：沿间距方向测量，太短会盖住线本身，短于标签宽度时不画
    const text = String(Math.round(mark.gap));
    const width = ctx.measureText(text).width + 8;
    const span = Math.abs(mark.axis === 'x' ? tail.x - head.x : tail.y - head.y);
    if (span >= width + TICK) {
      const centerX = (head.x + tail.x) / 2;
      const centerY = (head.y + tail.y) / 2;
      ctx.fillStyle = stroke;
      ctx.fillRect(centerX - width / 2, centerY - LABEL_FONT * 0.8, width, LABEL_FONT * 1.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, centerX, centerY);
    }
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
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
