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
import { type OffscreenBuf, ensureOffscreenBuf } from './buf';
import { drawNodeWorld, drawNodesWorld, loadImage } from './draw';
import { type LaserPoint, paintLaserTrail } from './laserTrail';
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

/** 画笔拖拽预览（世界坐标，未落库）。20260923-chenweihua */
export interface DraftPenStroke {
  points: readonly Point[];
  color?: string;
  width?: number;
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
  /** 激光轨迹（屏幕局部坐标） */
  getLaserTrail?: () => readonly LaserPoint[];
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
  onlyIds?: ReadonlySet<string> | null
): void {
  // 主动画路径：只排序活跃子集，避免拖拽 O(n log n)。20260923-chenweihua
  let list: ComponentSchema[];
  if (onlyIds && onlyIds.size > 0 && onlyIds.size < nodes.length) {
    list = [];
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i]!;
      if (onlyIds.has(n.id)) list.push(n);
    }
    list.sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  } else {
    list = nodes.slice().sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  }
  for (let i = 0; i < list.length; i += 1) {
    const n = list[i]!;
    if (onlyIds && !onlyIds.has(n.id)) continue;
    const off = getOffset?.(n.id);
    if (off && (off.dx !== 0 || off.dy !== 0)) {
      ctx.save();
      ctx.translate(off.dx, off.dy);
      drawNodeWorld(ctx, n);
      ctx.restore();
    } else {
      drawNodeWorld(ctx, n);
    }
  }
}

/** 抠掉静态层上活跃节点旧脚印（世界 AABB，含旋转/画笔垫边）。20260923-chenweihua */
function punchActiveFootprints(
  ctx: CanvasRenderingContext2D,
  nodes: readonly ComponentSchema[],
  activeIds: ReadonlySet<string>
): void {
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (!activeIds.has(n.id) || n.hidden) continue;
    const pad = 2;
    ctx.clearRect(n.left - pad, n.top - pad, n.width + pad * 2, n.height + pad * 2);
  }
}

function paintSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  nodes: readonly ComponentSchema[],
  selected: ReadonlySet<string>,
  view: ViewState,
  getOffset?: (id: string) => NodeOffset | null | undefined
): void {
  if (!selected.size) return;
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (!selected.has(n.id) || n.hidden) continue;
    const off = getOffset?.(n.id);
    const dx = off?.dx ?? 0;
    const dy = off?.dy ?? 0;
    const x = (n.left + dx) * view.zoom + view.x;
    const y = (n.top + dy) * view.zoom + view.y;
    const w = n.width * view.zoom;
    const h = n.height * view.zoom;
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
  ctx.lineWidth = Math.max(1, width);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const toScreen = (p: Point) => ({
    x: p.x * view.zoom + view.x,
    y: p.y * view.zoom + view.y
  });
  if (pts.length === 1) {
    const s = toScreen(pts[0]!);
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(1, width / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (pts.length === 2) {
    const a = toScreen(pts[0]!);
    const b = toScreen(pts[1]!);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    return;
  }
  ctx.beginPath();
  const p0 = toScreen(pts[0]!);
  ctx.moveTo(p0.x, p0.y);
  for (let i = 1; i + 1 < pts.length; i += 1) {
    const p = toScreen(pts[i]!);
    const n = toScreen(pts[i + 1]!);
    ctx.quadraticCurveTo(p.x, p.y, (p.x + n.x) / 2, (p.y + n.y) / 2);
  }
  const last = toScreen(pts[pts.length - 1]!);
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

function paintOverlayExtras(
  ctx: CanvasRenderingContext2D,
  host: RendererHost,
  view: ViewState,
  dpr: number,
  cssW: number,
  cssH: number
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  paintSelectionOverlay(ctx, host.getNodes(), host.getSelectedIds?.() ?? new Set(), view, host.getNodeOffset);
  const draft = host.getDraftPen?.() ?? null;
  if (draft) paintDraftPen(ctx, draft, view);
  const laser = host.getLaserTrail?.() ?? [];
  if (laser.length) paintLaserTrail(ctx, laser);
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
    drawNodesWorld(bctx, host.getNodes());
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
        drawNodesWithOffsets(sctx, host.getNodes(), getOffset, null);
        rebuildStaticLayer(dpr, view);
        sharpVector = false;
      } else {
        applyViewTransform(sctx, view, dpr);
        sctx.drawImage(buf.canvas, 0, 0, worldW, worldH);
        if (state.activeIds && state.activeIds.size) {
          // 先抠旧脚印再画 offset，消除拖拽重影。20260923-chenweihua
          punchActiveFootprints(sctx, host.getNodes(), state.activeIds);
          drawNodesWithOffsets(sctx, host.getNodes(), getOffset, state.activeIds);
        }
      }
    }

    if (state.needOverlay) {
      paintOverlayExtras(octx, host, view, dpr, cssW, cssH);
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
      requestPan(state);
      schedule();
    },
    requestZoom() {
      requestZoom(state, performance.now(), {
        objectCount: host.getNodes().length,
        enablePreview: true,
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
