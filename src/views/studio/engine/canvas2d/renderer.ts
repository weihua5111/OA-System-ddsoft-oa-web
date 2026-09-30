/**
 * Canvas2D 渲染控制器：世界空间静态层 + 四级请求 + rAF 合帧（P1-T28-01 / T28-02）。
 *
 * - 静态层按画布逻辑尺寸缓存（世界坐标）；平移只改 setTransform，不重绘节点。
 * - 缩放中：贴静态层位图预览；停手后矢量精修并刷新静态层。
 * 20260923-chenweihua
 */

import { backgroundLayers } from '../../core/paint';
import type { CanvasBackground } from '../../types/paint';
import type { Point } from '../../types/geometry';
import type { ComponentSchema, ViewState } from '../../types/schema';
import type { ConnectorRouteKind } from '../../core/connector/route';
import { type PenWidthSegment, buildPenWidthSegments } from '../../core/specific/penPressure';
import type { GridBandFill, GridBandLine } from '../../core/layoutGrid/bands';
import type { SafeAreaGuideLine } from '../../core/deviceSafeArea';
import {
  type OverlayPalette,
  type PaintTarget,
  drawLayoutGridBands,
  drawLayoutGridFills,
  drawMarquee,
  drawSafeAreaGuides
} from '../dom/overlayPainter';
import { type OffscreenBuf, ensureOffscreenBuf } from './buf';
import { type DrawIndex, buildDrawIndex, drawNodesWorld, loadImage } from './draw';
import {
  type NodeOffset2,
  expandActiveWithConnectors,
  paintDraftConnector,
  resolveConnectorWorldPoints
} from './connectorGeom';
import { type LaserPoint, type LaserTrail, laserTrailLength, paintLaserTrail } from './laserTrail';
import { PEN_DEFAULT_COLOR, PEN_DEFAULT_WIDTH } from './penStroke';
import {
  type RenderRequestState,
  clearFrameFlags,
  createRenderRequestState,
  invalidateBuffer,
  isZoomPreviewActive,
  requestOverlay,
  requestPan,
  requestRender,
  requestRenderActive,
  requestZoom
} from './renderRequest';

export interface NodeOffset {
  dx: number;
  dy: number;
}

/** 画笔拖拽预览（世界坐标，未落库）。20260923-chenweihua（T28-04）/ 20260930-chenweihua（D3-3.22 压感） */
export interface DraftPenStroke {
  points: readonly Point[];
  /** 与 points 一一对应的笔压力 0~1（缺省 = 固定宽）。20260930-chenweihua（D3-3.22） */
  pressures?: readonly number[];
  color?: string;
  width?: number;
}

/** 连线拖拽预览（世界坐标两端）。20260923-chenweihua（T28-05） */
export interface DraftConnector {
  from: Point;
  to: Point;
  color?: string;
  width?: number;
  route?: ConnectorRouteKind;
}

/** 布局网格覆盖层只画线/色带，不读 palette。20260923-chenweihua */
const LAYOUT_GRID_PALETTE: OverlayPalette = {
  guide: '',
  pageGuide: '',
  gap: '',
  marquee: '',
  marqueeFill: '',
  grid: ''
};

export interface LayoutGridOverlayPaint {
  lines: readonly GridBandLine[];
  fills: readonly GridBandFill[];
}

export interface SafeAreaOverlayPaint {
  lines: readonly SafeAreaGuideLine[];
  color: string;
}

export interface RendererHost {
  scene: HTMLCanvasElement;
  overlay: HTMLCanvasElement;
  getNodes: () => readonly ComponentSchema[];
  getView: () => ViewState;
  getCssSize: () => { width: number; height: number };
  getBackground?: () => CanvasBackground | null | undefined;
  getCanvasSize?: () => { width: number; height: number };
  getSelectedIds?: () => ReadonlySet<string>;
  /** 拖拽中临时位移（不写 store）。20260923-chenweihua */
  getNodeOffset?: (id: string) => NodeOffset | null | undefined;
  /** 画笔预览折线（世界坐标） */
  getDraftPen?: () => DraftPenStroke | null;
  /** 连线预览（世界坐标） */
  getDraftConnector?: () => DraftConnector | null;
  /** 拖拽创建预览矩形（世界坐标，D3.13）。20260924-chenweihua */
  getDraftCreateRect?: () => import('../../types/geometry').Rect | null;
  /** 激光轨迹（屏幕局部坐标） */
  getLaserTrail?: () => LaserTrail | readonly LaserPoint[];
  /** 布局/基线网格覆盖层（与 DOM 引擎同口径）。20260923-chenweihua */
  getLayoutGridOverlay?: () => LayoutGridOverlayPaint | null;
  /** 设备安全区参考线（P2-T34-02）。20260923-chenweihua */
  getSafeAreaOverlay?: () => SafeAreaOverlayPaint | null;
  /** Design Token 集合（绘制时解析绑定）。20260923-chenweihua（P2-T36-02） */
  getTokenCollections?: () => readonly import('../../types/token').TokenCollection[];
  getTokenMode?: () => string;
  /** 命名文本样式库（绘制时作字级底）。20260923-chenweihua（P3-T39-02） */
  getTextStyles?: () => readonly import('../../types/textStyle').TextStyleDef[];
  /**
   * 视口裁剪开启：平移后可见集变，禁止 blit 旧全画布静态层。
   * 20260923-chenweihua（P2-T38-01）
   */
  viewportCullActive?: () => boolean;
}

export interface Canvas2DRenderer {
  state: RenderRequestState;
  requestRender: () => void;
  requestPan: () => void;
  requestZoom: () => void;
  requestRenderActive: (ids?: Iterable<string>) => void;
  requestOverlay: () => void;
  resize: () => void;
  dispose: () => void;
  paintNow: () => void;
}

function clampDpr(): number {
  return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
}

function paintWorldBackground(
  ctx: CanvasRenderingContext2D,
  bg: CanvasBackground | null | undefined,
  canvasW: number,
  canvasH: number,
  zoom: number
): void {
  const background = bg ?? { type: 'solid' as const, color: '#f3f4f6' };
  if (background.type === 'none') {
    ctx.clearRect(0, 0, canvasW, canvasH);
    return;
  }
  if (background.type === 'solid') {
    ctx.fillStyle = background.color;
    ctx.fillRect(0, 0, canvasW, canvasH);
    return;
  }
  if (background.type === 'grid') {
    ctx.fillStyle = background.bg;
    ctx.fillRect(0, 0, canvasW, canvasH);
    const size = Math.max(1, background.size);
    // 1 屏幕像素 → 世界线宽，避免高 zoom 下网格线变粗。20260923-chenweihua
    const lw = Math.max(0.25, 1 / Math.max(zoom, 0.01));
    ctx.fillStyle = background.color;
    if (background.style === 'dot') {
      const r = lw * 1.5;
      for (let x = 0; x <= canvasW; x += size) {
        for (let y = 0; y <= canvasH; y += size) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.strokeStyle = background.color;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let x = 0; x <= canvasW; x += size) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvasH);
      }
      for (let y = 0; y <= canvasH; y += size) {
        ctx.moveTo(0, y);
        ctx.lineTo(canvasW, y);
      }
      ctx.stroke();
    }
    return;
  }
  if (background.type === 'linear') {
    const angle = ((background.angle ?? 0) * Math.PI) / 180;
    const cx = canvasW / 2;
    const cy = canvasH / 2;
    const len = Math.hypot(canvasW, canvasH) / 2;
    const x0 = cx - Math.cos(angle) * len;
    const y0 = cy - Math.sin(angle) * len;
    const x1 = cx + Math.cos(angle) * len;
    const y1 = cy + Math.sin(angle) * len;
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const s of background.stops) g.addColorStop(Math.min(1, Math.max(0, s.pos)), s.color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvasW, canvasH);
    return;
  }
  if (background.type === 'radial') {
    const cx = (background.center?.x ?? 0.5) * canvasW;
    const cy = (background.center?.y ?? 0.5) * canvasH;
    const r = Math.hypot(canvasW, canvasH) / 2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    for (const s of background.stops) g.addColorStop(Math.min(1, Math.max(0, s.pos)), s.color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvasW, canvasH);
    return;
  }
  if (background.type === 'image') {
    ctx.fillStyle = background.bg ?? '#ffffff';
    ctx.fillRect(0, 0, canvasW, canvasH);
    const img = loadImage(background.url);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, background.opacity));
      const fit = background.fit;
      if (fit === 'tile') {
        const scale = background.tileScale && background.tileScale > 0 ? background.tileScale : 1;
        const tw = Math.max(1, canvasW * scale);
        const th = Math.max(1, (img.naturalHeight / img.naturalWidth) * tw);
        for (let x = 0; x < canvasW; x += tw) {
          for (let y = 0; y < canvasH; y += th) {
            ctx.drawImage(img, x, y, tw, th);
          }
        }
      } else if (fit === 'fill') {
        ctx.drawImage(img, 0, 0, canvasW, canvasH);
      } else {
        // contain / cover
        const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
        const cr = canvasW / Math.max(1, canvasH);
        let dw: number;
        let dh: number;
        let dx: number;
        let dy: number;
        if (fit === 'cover') {
          if (ir > cr) {
            dh = canvasH;
            dw = dh * ir;
            dx = (canvasW - dw) / 2;
            dy = 0;
          } else {
            dw = canvasW;
            dh = dw / ir;
            dx = 0;
            dy = (canvasH - dh) / 2;
          }
        } else {
          // contain（及未知 fit）
          if (ir > cr) {
            dw = canvasW;
            dh = dw / ir;
            dx = 0;
            dy = (canvasH - dh) / 2;
          } else {
            dh = canvasH;
            dw = dh * ir;
            dx = (canvasW - dw) / 2;
            dy = 0;
          }
        }
        ctx.drawImage(img, dx, dy, dw, dh);
      }
      ctx.restore();
    }
    return;
  }
  // 兜底：解析 CSS 层的底色
  const layers = backgroundLayers(background, zoom);
  ctx.fillStyle = layers.base.backgroundColor || '#f3f4f6';
  ctx.fillRect(0, 0, canvasW, canvasH);
}

function drawNodesWithOffsets(
  ctx: CanvasRenderingContext2D,
  nodes: readonly ComponentSchema[],
  getOffset: ((id: string) => NodeOffset | null | undefined) | undefined,
  onlyIds?: ReadonlySet<string> | null,
  index?: DrawIndex | null,
  tokenCollections?: readonly import('../../types/token').TokenCollection[] | null,
  tokenMode?: string | null,
  zoom = 1,
  textStyles?: readonly import('../../types/textStyle').TextStyleDef[] | null
): void {
  // 连线跟手：统一走 drawNodesWorld（端口解析 + offset）。20260923-chenweihua（T28-05）
  const idx = index ?? null;
  if (!onlyIds || onlyIds.size === 0) {
    drawNodesWorld(ctx, nodes, null, getOffset, idx, tokenCollections, tokenMode, zoom, textStyles);
    return;
  }
  drawNodesWorld(
    ctx,
    nodes,
    expandActiveWithConnectors(nodes, onlyIds),
    getOffset,
    idx,
    tokenCollections,
    tokenMode,
    zoom,
    textStyles
  );
}

/** 世界折线外接矩形（含 pad）。 */
function polylineBounds(
  pts: readonly { x: number; y: number }[],
  pad: number
): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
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
  return {
    left: minX - pad,
    top: minY - pad,
    width: Math.max(1, maxX - minX + pad * 2),
    height: Math.max(1, maxY - minY + pad * 2)
  };
}

/**
 * 抠掉静态层上活跃节点旧脚印。
 * 连线：存盘 AABB ∪ 跟手路径 AABB（只 resolve 一次）。20260923-chenweihua
 */
function punchActiveFootprints(
  ctx: CanvasRenderingContext2D,
  nodes: readonly ComponentSchema[],
  activeIds: ReadonlySet<string>,
  getOffset?: (id: string) => NodeOffset | null | undefined,
  index?: DrawIndex | null
): void {
  const expanded = expandActiveWithConnectors(nodes, activeIds);
  const byId =
    index && index.nodes === nodes
      ? index.byId
      : (() => {
          const map = new Map<string, ComponentSchema>();
          for (let i = 0; i < nodes.length; i += 1) map.set(nodes[i]!.id, nodes[i]!);
          return map;
        })();
  const offFn = getOffset as ((id: string) => NodeOffset2 | null | undefined) | undefined;
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (!expanded.has(n.id) || n.hidden) continue;
    if (n.type === 'connector') {
      const hot = resolveConnectorWorldPoints(n, byId, offFn);
      const b = polylineBounds(hot.points, 12);
      const left = Math.min(n.left - 4, b.left);
      const top = Math.min(n.top - 4, b.top);
      const right = Math.max(n.left + n.width + 4, b.left + b.width);
      const bottom = Math.max(n.top + n.height + 4, b.top + b.height);
      ctx.clearRect(left, top, right - left, bottom - top);
      continue;
    }
    const pad = 2;
    const off = getOffset?.(n.id);
    const dx = off?.dx ?? 0;
    const dy = off?.dy ?? 0;
    ctx.clearRect(n.left - pad, n.top - pad, n.width + pad * 2, n.height + pad * 2);
    if (dx !== 0 || dy !== 0) {
      ctx.clearRect(n.left + dx - pad, n.top + dy - pad, n.width + pad * 2, n.height + pad * 2);
    }
  }
}

function paintSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  nodes: readonly ComponentSchema[],
  selected: ReadonlySet<string>,
  view: ViewState,
  getOffset?: (id: string) => NodeOffset | null | undefined,
  byId?: ReadonlyMap<string, ComponentSchema>
): void {
  if (!selected.size) return;
  const map =
    byId ??
    (() => {
      const m = new Map<string, ComponentSchema>();
      for (let i = 0; i < nodes.length; i += 1) m.set(nodes[i]!.id, nodes[i]!);
      return m;
    })();
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (!selected.has(n.id) || n.hidden) continue;
    let left: number;
    let top: number;
    let width: number;
    let height: number;
    if (n.type === 'connector') {
      const { points } = resolveConnectorWorldPoints(n, map, getOffset);
      const box = polylineBounds(points, 4);
      left = box.left;
      top = box.top;
      width = box.width;
      height = box.height;
    } else {
      const off = getOffset?.(n.id);
      left = n.left + (off?.dx ?? 0);
      top = n.top + (off?.dy ?? 0);
      width = n.width;
      height = n.height;
    }
    const x = left * view.zoom + view.x;
    const y = top * view.zoom + view.y;
    const w = width * view.zoom;
    const h = height * view.zoom;
    ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  }
}

/** 画笔预览：世界点 → 屏幕，中点二次平滑（与落库 draw 一致）。20260923-chenweihua（T28-04） */
function paintDraftPen(ctx: CanvasRenderingContext2D, draft: DraftPenStroke, view: ViewState): void {
  const pts = draft.points;
  if (pts.length < 1) return;
  const color = draft.color ?? PEN_DEFAULT_COLOR;
  const width = (draft.width ?? PEN_DEFAULT_WIDTH) * view.zoom;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const zx = view.zoom;
  const ox = view.x;
  const oy = view.y;
  const screen = (p: Point): { x: number; y: number } => ({ x: p.x * zx + ox, y: p.y * zx + oy });
  // 压感预览：连续同宽段独立 stroke（宽度按压力映射）。20260930-chenweihua（D3-3.22）
  if (draft.pressures && draft.pressures.length === pts.length) {
    const segs = buildPenWidthSegments(draft.pressures, width);
    if (segs) {
      paintPenSegment(ctx, segs, pts, screen);
      return;
    }
  }
  ctx.lineWidth = Math.max(1, width);
  if (pts.length === 1) {
    const p = screen(pts[0]!);
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, width / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (pts.length === 2) {
    const a = screen(pts[0]!);
    const b = screen(pts[1]!);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    return;
  }
  ctx.beginPath();
  const p0 = screen(pts[0]!);
  ctx.moveTo(p0.x, p0.y);
  for (let i = 1; i + 1 < pts.length; i += 1) {
    const p = screen(pts[i]!);
    const n = screen(pts[i + 1]!);
    ctx.quadraticCurveTo(p.x, p.y, (p.x + n.x) / 2, (p.y + n.y) / 2);
  }
  const last = screen(pts[pts.length - 1]!);
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

/** 压感分段绘制：每段一次 stroke，段宽为段的固定宽度（连续同宽合并段）。20260930-chenweihua（D3-3.22） */
function paintPenSegment(
  ctx: CanvasRenderingContext2D,
  segs: PenWidthSegment[],
  pts: readonly Point[],
  screen: (p: Point) => { x: number; y: number }
): void {
  for (const seg of segs) {
    if (seg.count <= 0) continue;
    ctx.lineWidth = Math.max(1, seg.width);
    const end = Math.min(pts.length, seg.start + seg.count);
    if (end - seg.start === 1) {
      const p = screen(pts[seg.start]!);
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, seg.width / 2), 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    const p0 = screen(pts[seg.start]!);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    // 段内与整体绘制同一几何：二次中点平滑
    for (let i = seg.start + 1; i + 1 < end; i += 1) {
      const p = screen(pts[i]!);
      const n = screen(pts[i + 1]!);
      ctx.quadraticCurveTo(p.x, p.y, (p.x + n.x) / 2, (p.y + n.y) / 2);
    }
    const last = screen(pts[end - 1]!);
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }
}

function paintOverlayExtras(
  ctx: CanvasRenderingContext2D,
  host: RendererHost,
  view: ViewState,
  dpr: number,
  cssW: number,
  cssH: number,
  index?: DrawIndex | null
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  const target: PaintTarget = {
    ctx,
    size: { width: cssW, height: cssH },
    view,
    palette: LAYOUT_GRID_PALETTE
  };
  const layoutGrid = host.getLayoutGridOverlay?.() ?? null;
  if (layoutGrid && (layoutGrid.fills.length > 0 || layoutGrid.lines.length > 0)) {
    drawLayoutGridFills(target, layoutGrid.fills);
    drawLayoutGridBands(target, layoutGrid.lines);
  }
  const safeArea = host.getSafeAreaOverlay?.() ?? null;
  if (safeArea?.lines.length) drawSafeAreaGuides(target, safeArea.lines, safeArea.color);
  const nodes = host.getNodes();
  paintSelectionOverlay(
    ctx,
    nodes,
    host.getSelectedIds?.() ?? new Set(),
    view,
    host.getNodeOffset,
    index && index.nodes === nodes ? index.byId : undefined
  );
  const draft = host.getDraftPen?.() ?? null;
  if (draft) paintDraftPen(ctx, draft, view);
  const draftConn = host.getDraftConnector?.() ?? null;
  if (draftConn) {
    paintDraftConnector(ctx, draftConn.from, draftConn.to, view, {
      color: draftConn.color,
      width: draftConn.width,
      route: draftConn.route
    });
  }
  const draftCreate = host.getDraftCreateRect?.() ?? null;
  if (draftCreate) drawMarquee(target, draftCreate);
  const laser = host.getLaserTrail?.();
  if (laser && laserTrailLength(laser) > 0) paintLaserTrail(ctx, laser);
}

export function createCanvas2DRenderer(host: RendererHost): Canvas2DRenderer {
  const state = createRenderRequestState();
  let buf: OffscreenBuf | null = null;
  let worldW = 0;
  let worldH = 0;
  let raf = 0;
  let sharpTimer = 0;
  /** 缩放停手后强制矢量精修一帧（避免一直贴被放大的位图）。20260923-chenweihua */
  let sharpVector = false;
  let disposed = false;
  /** nodes 引用不变则复用 byId/z 序。20260923-chenweihua */
  let drawIndex: DrawIndex | null = null;

  function nodesIndex(nodes: readonly ComponentSchema[]): DrawIndex {
    if (drawIndex && drawIndex.nodes === nodes) return drawIndex;
    drawIndex = buildDrawIndex(nodes);
    return drawIndex;
  }

  function sceneCtx(): CanvasRenderingContext2D | null {
    return host.scene.getContext('2d');
  }
  function overlayCtx(): CanvasRenderingContext2D | null {
    return host.overlay.getContext('2d');
  }

  function syncDisplaySize(): { cssW: number; cssH: number; dpr: number } {
    const { width: cssW, height: cssH } = host.getCssSize();
    const dpr = clampDpr();
    const pw = Math.max(1, Math.round(cssW * dpr));
    const ph = Math.max(1, Math.round(cssH * dpr));
    for (const c of [host.scene, host.overlay]) {
      if (c.width !== pw || c.height !== ph) {
        c.width = pw;
        c.height = ph;
        c.style.width = `${cssW}px`;
        c.style.height = `${cssH}px`;
      }
    }
    return { cssW, cssH, dpr };
  }

  function rebuildStaticLayer(dpr: number, view: ViewState): void {
    const canvasSize = host.getCanvasSize?.() ?? { width: 1920, height: 1080 };
    worldW = Math.max(1, canvasSize.width);
    worldH = Math.max(1, canvasSize.height);
    const ensured = ensureOffscreenBuf(buf, worldW, worldH, dpr);
    buf = ensured.buf;
    const bctx = buf.ctx;
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, worldW, worldH);
    paintWorldBackground(bctx, host.getBackground?.(), worldW, worldH, view.zoom);
    drawNodesWorld(
      bctx,
      host.getNodes(),
      null,
      undefined,
      nodesIndex(host.getNodes()),
      host.getTokenCollections?.() ?? null,
      host.getTokenMode?.() ?? null,
      view.zoom,
      host.getTextStyles?.() ?? null
    );
    state.bufValid = true;
  }

  function applyViewTransform(ctx: CanvasRenderingContext2D, view: ViewState, dpr: number): void {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(view.x, view.y);
    ctx.scale(view.zoom, view.zoom);
  }

  function scheduleSharpAfterZoom(delayMs: number): void {
    if (typeof window === 'undefined') return;
    if (sharpTimer) window.clearTimeout(sharpTimer);
    sharpTimer = window.setTimeout(() => {
      sharpTimer = 0;
      if (disposed) return;
      sharpVector = true;
      invalidateBuffer(state);
      state.needScene = true;
      state.needOverlay = true;
      schedule();
    }, delayMs);
  }

  function paintFrame(): void {
    if (disposed) return;
    const { cssW, cssH, dpr } = syncDisplaySize();
    const view = host.getView();
    const sctx = sceneCtx();
    const octx = overlayCtx();
    if (!sctx || !octx) return;
    const now = performance.now();
    const getOffset = host.getNodeOffset;
    const canvasSize = host.getCanvasSize?.() ?? { width: 1920, height: 1080 };
    const nodes = host.getNodes();
    const index = nodesIndex(nodes);
    const tokenCollections = host.getTokenCollections?.() ?? null;
    const tokenMode = host.getTokenMode?.() ?? null;
    const textStyles = host.getTextStyles?.() ?? null;

    if (state.needScene) {
      const sizeChanged = canvasSize.width !== worldW || canvasSize.height !== worldH;
      const zoomPreview = isZoomPreviewActive(state, now);

      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sctx.clearRect(0, 0, cssW, cssH);

      if (zoomPreview && buf && state.bufValid) {
        applyViewTransform(sctx, view, dpr);
        sctx.drawImage(buf.canvas, 0, 0, worldW, worldH);
      } else if (sharpVector || !state.bufValid || sizeChanged || !buf) {
        // 矢量精修：直接画到场景，并回写静态层供后续平移 blit
        applyViewTransform(sctx, view, dpr);
        paintWorldBackground(sctx, host.getBackground?.(), canvasSize.width, canvasSize.height, view.zoom);
        drawNodesWithOffsets(sctx, nodes, getOffset, null, index, tokenCollections, tokenMode, view.zoom, textStyles);
        rebuildStaticLayer(dpr, view);
        sharpVector = false;
      } else {
        applyViewTransform(sctx, view, dpr);
        sctx.drawImage(buf.canvas, 0, 0, worldW, worldH);
        if (state.activeIds && state.activeIds.size) {
          // 先抠旧脚印再画 offset，消除拖拽重影。20260923-chenweihua
          punchActiveFootprints(sctx, nodes, state.activeIds, getOffset, index);
          drawNodesWithOffsets(
            sctx,
            nodes,
            getOffset,
            state.activeIds,
            index,
            tokenCollections,
            tokenMode,
            view.zoom,
            textStyles
          );
        }
      }
    }

    if (state.needOverlay) {
      paintOverlayExtras(octx, host, view, dpr, cssW, cssH, index);
    }

    clearFrameFlags(state);
  }

  function schedule(): void {
    if (disposed || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      paintFrame();
    });
  }

  return {
    state,
    requestRender() {
      requestRender(state);
      schedule();
    },
    requestPan() {
      // 大文档视口裁剪：静态层只含上一视口节点，平移必须重绘。20260923-chenweihua（P2-T38-01）
      if (host.viewportCullActive?.()) invalidateBuffer(state);
      requestPan(state);
      schedule();
    },
    requestZoom() {
      const cull = host.viewportCullActive?.() === true;
      requestZoom(state, performance.now(), {
        objectCount: host.getNodes().length,
        // 裁剪态缓冲不完整，禁缩放位图预览。20260923-chenweihua（P2-T38-01）
        enablePreview: !cull,
        previewMs: 180
      });
      schedule();
      if (state.zoomPreviewUntil > 0) {
        scheduleSharpAfterZoom(200);
      } else {
        sharpVector = true;
        invalidateBuffer(state);
        state.needScene = true;
        schedule();
      }
    },
    requestRenderActive(ids) {
      requestRenderActive(state, ids);
      schedule();
    },
    requestOverlay() {
      requestOverlay(state);
      schedule();
    },
    resize() {
      invalidateBuffer(state);
      state.needScene = true;
      state.needOverlay = true;
      schedule();
    },
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (sharpTimer && typeof window !== 'undefined') window.clearTimeout(sharpTimer);
      sharpTimer = 0;
      buf = null;
    },
    paintNow() {
      paintFrame();
    }
  };
}
