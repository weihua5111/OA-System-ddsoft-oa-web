/**
 * Canvas2D 渲染控制器：世界空间静态层 + 四级请求 + rAF 合帧（P1-T28-01 / T28-02）。
 *
 * - 静态层按画布逻辑尺寸缓存（世界坐标）；平移只改 setTransform，不重绘节点。
 * - 缩放中：贴静态层位图预览；停手后矢量精修并刷新静态层。
 * 20260923-chenweihua
 */

import { backgroundLayers } from '../../core/paint';
import type { CanvasBackground } from '../../types/paint';
import type { ComponentSchema, ViewState } from '../../types/schema';
import { ensureOffscreenBuf, type OffscreenBuf } from './buf';
import { drawNodesWorld } from './draw';
import {
  clearFrameFlags,
  createRenderRequestState,
  invalidateBuffer,
  isZoomPreviewActive,
  requestOverlay,
  requestPan,
  requestRender,
  requestRenderActive,
  requestZoom,
  type RenderRequestState
} from './renderRequest';

export interface NodeOffset {
  dx: number;
  dy: number;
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
  const layers = backgroundLayers(bg ?? { type: 'solid', color: '#f3f4f6' }, zoom);
  ctx.fillStyle = layers.base.backgroundColor || '#f3f4f6';
  ctx.fillRect(0, 0, canvasW, canvasH);
}

function drawNodesWithOffsets(
  ctx: CanvasRenderingContext2D,
  nodes: readonly ComponentSchema[],
  getOffset: ((id: string) => NodeOffset | null | undefined) | undefined,
  onlyIds?: ReadonlySet<string> | null
): void {
  const list = nodes.slice().sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  for (let i = 0; i < list.length; i += 1) {
    const n = list[i]!;
    if (onlyIds && !onlyIds.has(n.id)) continue;
    const off = getOffset?.(n.id);
    if (off && (off.dx !== 0 || off.dy !== 0)) {
      ctx.save();
      ctx.translate(off.dx, off.dy);
      drawNodesWorld(ctx, [n]);
      ctx.restore();
    } else {
      drawNodesWorld(ctx, [n]);
    }
  }
}

function paintSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  nodes: readonly ComponentSchema[],
  selected: ReadonlySet<string>,
  view: ViewState,
  dpr: number,
  cssW: number,
  cssH: number,
  getOffset?: (id: string) => NodeOffset | null | undefined
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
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
          drawNodesWithOffsets(sctx, host.getNodes(), getOffset, state.activeIds);
        }
      }
    }

    if (state.needOverlay) {
      paintSelectionOverlay(
        octx,
        host.getNodes(),
        host.getSelectedIds?.() ?? new Set(),
        view,
        dpr,
        cssW,
        cssH,
        getOffset
      );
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
