/**
 * 组件缩略图：离屏 canvas 预览（文档 11 §7.62 / P2-T32-02）。
 *
 * 依赖：types/schema、core/paint（fill 色）
 * 被依赖：ComponentLibraryPanel / AssetsPanel
 * 约束：LRU 封顶；只画主根外观（填充/描边/圆角），不展开子树（热路径预算）。
 * 20260923-chenweihua
 */

import { paintToCss } from '../paint';
import type { ComponentSchema } from '../../types/schema';

const THUMB_SIZE = 48;
const CACHE_MAX = 256;

/** dataURL LRU：key → url */
const cache = new Map<string, string>();

/** 透明 1×1 占位（无主节点时） */
const EMPTY_DATA_URL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** 探测 2d canvas（jsdom 会抛，只探一次）。20260923-chenweihua */
let canvas2dOk: boolean | null = null;
function supportsCanvas2d(): boolean {
  if (canvas2dOk !== null) return canvas2dOk;
  if (typeof document === 'undefined') {
    canvas2dOk = false;
    return false;
  }
  try {
    const probe = document.createElement('canvas');
    canvas2dOk = Boolean(probe.getContext('2d'));
  } catch {
    canvas2dOk = false;
  }
  return canvas2dOk;
}

function cacheGet(key: string): string | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  cache.delete(key);
  cache.set(key, hit);
  return hit;
}

function cacheSet(key: string, url: string): void {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, url);
  while (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

/** 测使用：清空缩略图缓存 */
export function clearThumbnailCache(): void {
  cache.clear();
}

/** 测使用：当前缓存条数 */
export function thumbnailCacheSizeForTest(): number {
  return cache.size;
}

function cacheKey(main: ComponentSchema, structureVersion: number, size: number): string {
  return [
    main.id,
    structureVersion,
    size,
    main.width,
    main.height,
    main.opacity ?? 1,
    JSON.stringify(main.radius ?? 0),
    JSON.stringify(main.style ?? {})
  ].join('|');
}

/**
 * 主组件根节点 → 缩略图 dataURL。
 * 无 DOM；可在 worker 外主线程调用（单次 ≤1ms 量级 @48px）。
 */
export function componentThumbnailDataUrl(
  main: ComponentSchema | null | undefined,
  structureVersion = 1,
  size = THUMB_SIZE
): string {
  if (!main || size <= 0) return EMPTY_DATA_URL;
  const key = cacheKey(main, structureVersion, size);
  const hit = cacheGet(key);
  if (hit) return hit;

  if (typeof document === 'undefined') return EMPTY_DATA_URL;
  if (!supportsCanvas2d()) {
    const url = svgThumbnail(main, size);
    cacheSet(key, url);
    return url;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const url = svgThumbnail(main, size);
      cacheSet(key, url);
      return url;
    }

    ctx.clearRect(0, 0, size, size);
    // 棋盘底：透明填充时仍能看见轮廓。20260923-chenweihua
    const cell = Math.max(4, Math.floor(size / 8));
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        ctx.fillStyle = ((x / cell + y / cell) & 1) === 0 ? '#f3f4f6' : '#e5e7eb';
        ctx.fillRect(x, y, cell, cell);
      }
    }

    const pad = 4;
    const avail = size - pad * 2;
    const mw = Math.max(1, main.width);
    const mh = Math.max(1, main.height);
    const scale = Math.min(avail / mw, avail / mh);
    const w = Math.max(1, Math.round(mw * scale));
    const h = Math.max(1, Math.round(mh * scale));
    const x = Math.round((size - w) / 2);
    const y = Math.round((size - h) / 2);

    const radiusRaw = main.radius;
    const r =
      typeof radiusRaw === 'number'
        ? Math.min(radiusRaw * scale, w / 2, h / 2)
        : Math.min(2, w / 2, h / 2);

    ctx.globalAlpha = typeof main.opacity === 'number' ? Math.min(1, Math.max(0, main.opacity)) : 1;
    ctx.beginPath();
    roundRect(ctx, x, y, w, h, Math.max(0, r));
    ctx.closePath();

    const fillCss = paintToCss(main.style?.fill);
    if (fillCss && fillCss !== 'transparent') {
      // 图片/渐变：canvas 用 fillStyle 字符串中能识别的部分；复杂 url 退回主色块
      if (fillCss.startsWith('url(')) {
        ctx.fillStyle = '#cbd5e1';
      } else {
        ctx.fillStyle = fillCss;
      }
      ctx.fill();
    }

    const stroke = main.style?.stroke;
    if (stroke && stroke.width > 0 && stroke.color) {
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = Math.max(1, stroke.width * scale);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    let url: string;
    try {
      url = canvas.toDataURL('image/png');
    } catch {
      url = svgThumbnail(main, size);
    }
    cacheSet(key, url);
    return url;
  } catch {
    const url = svgThumbnail(main, size);
    cacheSet(key, url);
    return url;
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  if (r <= 0) {
    ctx.rect(x, y, w, h);
    return;
  }
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
}

/** 无 canvas 时的 SVG 缩略图（测环境 / 降级） */
function svgThumbnail(main: ComponentSchema, size: number): string {
  const pad = 4;
  const avail = size - pad * 2;
  const mw = Math.max(1, main.width);
  const mh = Math.max(1, main.height);
  const scale = Math.min(avail / mw, avail / mh);
  const w = Math.max(1, Math.round(mw * scale));
  const h = Math.max(1, Math.round(mh * scale));
  const x = Math.round((size - w) / 2);
  const y = Math.round((size - h) / 2);
  const radiusRaw = main.radius;
  const r =
    typeof radiusRaw === 'number'
      ? Math.min(radiusRaw * scale, w / 2, h / 2)
      : Math.min(2, w / 2, h / 2);
  let fill = paintToCss(main.style?.fill);
  if (!fill || fill === 'transparent' || fill.startsWith('url(')) fill = '#cbd5e1';
  const opacity = typeof main.opacity === 'number' ? Math.min(1, Math.max(0, main.opacity)) : 1;
  const stroke = main.style?.stroke;
  const strokeAttr =
    stroke && stroke.width > 0 && stroke.color
      ? `stroke="${escapeXml(stroke.color)}" stroke-width="${Math.max(1, stroke.width * scale)}"`
      : 'stroke="rgba(15,23,42,0.18)" stroke-width="1"';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" fill="#f3f4f6"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="${escapeXml(fill)}" fill-opacity="${opacity}" ${strokeAttr}/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * 在文档页中查找主节点（只扫一次；调用方应缓存结果）。
 */
export function findMainNode(
  pages: readonly { components: readonly ComponentSchema[] }[],
  mainNodeId: string
): ComponentSchema | undefined {
  for (let i = 0; i < pages.length; i += 1) {
    const list = pages[i]!.components;
    for (let j = 0; j < list.length; j += 1) {
      if (list[j]!.id === mainNodeId) return list[j];
    }
  }
  return undefined;
}
