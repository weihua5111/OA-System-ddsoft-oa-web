/**
 * 颜色格式互转与展示（P2-T37-02 / §5.26）：HEX / RGB / HSL / HSB。
 * 存库仍用 CSS 色串；展示层按格式切换。20260923-chenweihua
 *
 * 依赖：paint.parseColor / formatCssColor / Rgba
 * 被依赖：ColorPicker.vue、colorFormat.spec.ts
 */

import { type Rgba, formatCssColor, parseColor } from './paint';

export type ColorFormatId = 'hex' | 'rgb' | 'hsl' | 'hsb';

export const COLOR_FORMATS: readonly { id: ColorFormatId; label: string }[] = [
  { id: 'hex', label: 'HEX' },
  { id: 'rgb', label: 'RGB' },
  { id: 'hsl', label: 'HSL' },
  { id: 'hsb', label: 'HSB' }
];

export function nextColorFormat(current: ColorFormatId): ColorFormatId {
  const ids = COLOR_FORMATS.map(f => f.id);
  const i = ids.indexOf(current);
  return ids[(i + 1) % ids.length]!;
}

function clamp01(v: number): number {
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

function clamp255(v: number): number {
  return Math.min(255, Math.max(0, Math.round(v)));
}

/** RGB → HSL（h 0~360，s/l 0~100） */
export function rgbaToHsl(c: Rgba): { h: number; s: number; l: number; a: number } {
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100, a: c.a };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return { h: h * 360, s: s * 100, l: l * 100, a: c.a };
}

/** HSL → RGB */
export function hslToRgba(h: number, s: number, l: number, a = 1): Rgba {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp01(s / 100);
  const ll = clamp01(l / 100);
  if (ss === 0) {
    const v = clamp255(ll * 255);
    return { r: v, g: v, b: v, a: clamp01(a) };
  }
  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
  const p = 2 * ll - q;
  const hk = hh / 360;
  const channel = (t: number) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return {
    r: clamp255(channel(hk + 1 / 3) * 255),
    g: clamp255(channel(hk) * 255),
    b: clamp255(channel(hk - 1 / 3) * 255),
    a: clamp01(a)
  };
}

/** RGB → HSB/HSV（h 0~360，s/b 0~100） */
export function rgbaToHsb(c: Rgba): { h: number; s: number; b: number; a: number } {
  const r = c.r / 255;
  const g = c.g / 255;
  const bl = c.b / 255;
  const max = Math.max(r, g, bl);
  const min = Math.min(r, g, bl);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - bl) / d + (g < bl ? 6 : 0)) / 6;
    else if (max === g) h = ((bl - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  const s = max === 0 ? 0 : d / max;
  return { h: h * 360, s: s * 100, b: max * 100, a: c.a };
}

/** HSB → RGB */
export function hsbToRgba(h: number, s: number, b: number, a = 1): Rgba {
  const hh = (((h % 360) + 360) % 360) / 60;
  const ss = clamp01(s / 100);
  const vv = clamp01(b / 100);
  const i = Math.floor(hh);
  const f = hh - i;
  const p = vv * (1 - ss);
  const q = vv * (1 - f * ss);
  const t = vv * (1 - (1 - f) * ss);
  let r = 0;
  let g = 0;
  let bl = 0;
  switch (i % 6) {
    case 0:
      r = vv;
      g = t;
      bl = p;
      break;
    case 1:
      r = q;
      g = vv;
      bl = p;
      break;
    case 2:
      r = p;
      g = vv;
      bl = t;
      break;
    case 3:
      r = p;
      g = q;
      bl = vv;
      break;
    case 4:
      r = t;
      g = p;
      bl = vv;
      break;
    default:
      r = vv;
      g = p;
      bl = q;
  }
  return { r: clamp255(r * 255), g: clamp255(g * 255), b: clamp255(bl * 255), a: clamp01(a) };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** 按格式生成展示串（含 alpha 时附带） */
export function formatByColorFormat(color: Rgba, format: ColorFormatId): string {
  if (format === 'hex') return formatCssColor(color);
  if (format === 'rgb') {
    if (color.a < 1 - 1e-6) {
      return `rgba(${color.r}, ${color.g}, ${color.b}, ${round1(color.a * 100) / 100})`;
    }
    return `rgb(${color.r}, ${color.g}, ${color.b})`;
  }
  if (format === 'hsl') {
    const hsl = rgbaToHsl(color);
    const h = Math.round(hsl.h);
    const s = Math.round(hsl.s);
    const l = Math.round(hsl.l);
    if (color.a < 1 - 1e-6) return `hsla(${h}, ${s}%, ${l}%, ${round1(color.a * 100) / 100})`;
    return `hsl(${h}, ${s}%, ${l}%)`;
  }
  const hsb = rgbaToHsb(color);
  const h = Math.round(hsb.h);
  const s = Math.round(hsb.s);
  const b = Math.round(hsb.b);
  if (color.a < 1 - 1e-6) return `hsba(${h}, ${s}%, ${b}%, ${round1(color.a * 100) / 100})`;
  return `hsb(${h}, ${s}%, ${b}%)`;
}

/**
 * 解析用户输入：hex / rgb / hsl / hsb(hsv) 均支持。
 * 非法返回 null。
 */
export function parseColorFormatInput(input: string): Rgba | null {
  const raw = input.trim();
  if (!raw) return null;
  const viaPaint = parseColor(raw);
  if (viaPaint) return viaPaint;

  const hsl =
    /^hsla?\(\s*([+-]?\d*\.?\d+)\s*[, ]\s*([+-]?\d*\.?\d+)%?\s*[, ]\s*([+-]?\d*\.?\d+)%?\s*(?:[,/]\s*([+-]?\d*\.?\d+%?))?\s*\)$/i.exec(
      raw
    );
  if (hsl) {
    const a = hsl[4] != null ? readAlphaToken(hsl[4]) : 1;
    return hslToRgba(Number(hsl[1]), Number(hsl[2]), Number(hsl[3]), a);
  }

  const hsb =
    /^hsba?\(\s*([+-]?\d*\.?\d+)\s*[, ]\s*([+-]?\d*\.?\d+)%?\s*[, ]\s*([+-]?\d*\.?\d+)%?\s*(?:[,/]\s*([+-]?\d*\.?\d+%?))?\s*\)$/i.exec(
      raw
    ) ||
    /^hsva?\(\s*([+-]?\d*\.?\d+)\s*[, ]\s*([+-]?\d*\.?\d+)%?\s*[, ]\s*([+-]?\d*\.?\d+)%?\s*(?:[,/]\s*([+-]?\d*\.?\d+%?))?\s*\)$/i.exec(
      raw
    );
  if (hsb) {
    const a = hsb[4] != null ? readAlphaToken(hsb[4]) : 1;
    return hsbToRgba(Number(hsb[1]), Number(hsb[2]), Number(hsb[3]), a);
  }

  return null;
}

function readAlphaToken(raw: string): number {
  if (raw.endsWith('%')) return clamp01(Number(raw.slice(0, -1)) / 100);
  return clamp01(Number(raw));
}

/** 展示文本：解析失败原样回显 modelValue */
export function displayColorText(modelValue: string, format: ColorFormatId): string {
  const parsed = parseColor(modelValue) ?? parseColorFormatInput(modelValue);
  if (!parsed) return modelValue;
  return formatByColorFormat(parsed, format);
}

/** 提交：统一写成 #rrggbb(aa)，保证下游只认一种真源 */
export function commitColorText(input: string): string | null {
  const parsed = parseColorFormatInput(input);
  if (!parsed) return null;
  return formatCssColor(parsed);
}
