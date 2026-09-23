/**
 * 白板对象属性常量与读写（文档 10 §9）。
 * 便签色 / 字号档 / 阴影档 / 画笔平滑度 —— 面板与素材默认共用。
 * 20260923-chenweihua
 */

import type { ShadowLayer } from '../../types/paint';

/** 便签 8 色预设（§9.1）；末位为默认黄 */
export const STICKY_COLOR_PRESETS = [
  '#fef08a',
  '#ffd8a8',
  '#ffc9c9',
  '#b2f2bb',
  '#a5d8ff',
  '#e5dbff',
  '#ffe8a3',
  '#f5f5f5'
] as const;

/** 便签字号三档：小 / 中 / 大（§9.1） */
export const STICKY_FONT_SIZES = [12, 14, 18] as const;

export type StickyFontSize = (typeof STICKY_FONT_SIZES)[number];

/** 便签阴影三档（§9.1） */
export const STICKY_SHADOW_PRESETS: Readonly<Record<'xs' | 's' | 'm', ShadowLayer>> = {
  xs: { x: 0, y: 1, blur: 2, spread: 0, color: 'rgba(0,0,0,0.12)' },
  s: { x: 0, y: 2, blur: 6, spread: 0, color: 'rgba(0,0,0,0.14)' },
  m: { x: 0, y: 4, blur: 12, spread: 0, color: 'rgba(0,0,0,0.18)' }
};

/** 画笔粗细快捷档（§9.4，落在 1–40） */
export const PEN_STROKE_PRESETS = [2, 4, 8, 16] as const;

/**
 * 画笔路径平滑度 0–1。缺省 0.5；非法值回退缺省。
 * 20260923-chenweihua
 */
export function readSmoothing(value: unknown, fallback = 0.5): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(1, Math.max(0, Math.round(n * 100) / 100));
}

/**
 * 把任意字号收到最近的便签三档。
 * 20260923-chenweihua
 */
export function snapStickyFontSize(value: unknown): StickyFontSize {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 14;
  let best: StickyFontSize = 14;
  let dist = Infinity;
  for (const size of STICKY_FONT_SIZES) {
    const d = Math.abs(size - n);
    if (d < dist) {
      dist = d;
      best = size;
    }
  }
  return best;
}

/**
 * 识别当前阴影是否命中便签三档之一；都不像则 null（自定）。
 * 20260923-chenweihua
 */
export function matchStickyShadow(layers: ShadowLayer[] | undefined): 'none' | 'xs' | 's' | 'm' | null {
  if (!layers || layers.length === 0) return 'none';
  const layer = layers[0];
  for (const key of ['xs', 's', 'm'] as const) {
    const preset = STICKY_SHADOW_PRESETS[key];
    if (
      layer.x === preset.x &&
      layer.y === preset.y &&
      layer.blur === preset.blur &&
      layer.spread === preset.spread &&
      layer.color === preset.color
    ) {
      return key;
    }
  }
  return null;
}
