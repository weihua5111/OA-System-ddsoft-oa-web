/**
 * Canvas2D 离屏缓冲（静态层）（P1-T28-01 / 03 §5.2.6）。
 *
 * 意图：场景稳态画进离屏；平移/拖活动对象时 blit + 重画活动层，避免整场景重绘。
 * 20260923-chenweihua
 */

export interface OffscreenBuf {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** CSS 像素宽高（未乘 dpr） */
  cssW: number;
  cssH: number;
  dpr: number;
  /** 生成时的视口签名，变则失效 */
  viewSig: string;
}

export function viewSignature(x: number, y: number, zoom: number, cssW: number, cssH: number): string {
  // 量化减少浮点噪声；平移整像素级仍触发重签由调用方决定
  return `${Math.round(x * 100)}|${Math.round(y * 100)}|${Math.round(zoom * 1000)}|${cssW}|${cssH}`;
}

/**
 * 保证缓冲尺寸与 dpr 匹配；尺寸变则重建。
 * 返回是否新建了画布（新建则调用方必须重绘静态层）。
 */
export function ensureOffscreenBuf(
  prev: OffscreenBuf | null,
  cssW: number,
  cssH: number,
  dpr: number,
  createCanvas: () => HTMLCanvasElement = () => document.createElement('canvas')
): { buf: OffscreenBuf; resized: boolean } {
  const w = Math.max(1, Math.round(cssW * dpr));
  const h = Math.max(1, Math.round(cssH * dpr));
  if (
    prev &&
    prev.canvas.width === w &&
    prev.canvas.height === h &&
    prev.dpr === dpr &&
    prev.cssW === cssW &&
    prev.cssH === cssH
  ) {
    return { buf: prev, resized: false };
  }
  const canvas = prev?.canvas && prev.canvas.width === w && prev.canvas.height === h ? prev.canvas : createCanvas();
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas2d: offscreen 2d context unavailable');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return {
    buf: { canvas, ctx, cssW, cssH, dpr, viewSig: '' },
    resized: true
  };
}

/** 把离屏缓冲贴到主场景（CSS 像素空间，调用前主 ctx 应已 setTransform(dpr…)） */
export function blitOffscreen(
  target: CanvasRenderingContext2D,
  buf: OffscreenBuf,
  cssW: number,
  cssH: number
): void {
  target.setTransform(buf.dpr, 0, 0, buf.dpr, 0, 0);
  target.clearRect(0, 0, cssW, cssH);
  target.drawImage(buf.canvas, 0, 0, cssW, cssH);
}
