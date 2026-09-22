/**
 * WCAG 2.1 相对亮度与对比度（取色器实时检查，P1-T27-05 / §7.14 16.1）。
 *
 * 公式：https://www.w3.org/TR/WCAG21/#dfn-contrast-ratio
 * 阈值：普通文本 AA 4.5 / AAA 7；大文本 AA 3 / AAA 4.5。
 *
 * 20260922-chenweihua
 * 依赖：core/paint.parseColor
 * 被依赖：ColorPicker.vue、contrast.spec.ts
 */

import { parseColor } from './paint';

function srgbChannel(c: number): number {
  const x = c / 255;
  return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
}

/** 相对亮度 0~1；解析失败返回 null */
export function relativeLuminance(cssColor: string): number | null {
  const parsed = parseColor(cssColor);
  if (!parsed) return null;
  const r = srgbChannel(parsed.r);
  const g = srgbChannel(parsed.g);
  const b = srgbChannel(parsed.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * 对比度比值 ≥1。顺序无关（自动取亮/暗）。
 * 任一色非法返回 null。
 */
export function contrastRatio(fg: string, bg: string): number | null {
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  if (a == null || b == null) return null;
  const light = Math.max(a, b);
  const dark = Math.min(a, b);
  return (light + 0.05) / (dark + 0.05);
}

export type ContrastLevel = 'fail' | 'AA' | 'AAA';

export interface ContrastReport {
  ratio: number;
  /** 普通文本（<18pt / <14pt bold） */
  normal: ContrastLevel;
  /** 大文本 */
  large: ContrastLevel;
  /** 展示用一位小数 */
  label: string;
}

function levelNormal(ratio: number): ContrastLevel {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  return 'fail';
}

function levelLarge(ratio: number): ContrastLevel {
  if (ratio >= 4.5) return 'AAA';
  if (ratio >= 3) return 'AA';
  return 'fail';
}

/** 生成对比度报告；非法色返回 null */
export function contrastReport(fg: string, bg: string): ContrastReport | null {
  const ratio = contrastRatio(fg, bg);
  if (ratio == null) return null;
  return {
    ratio,
    normal: levelNormal(ratio),
    large: levelLarge(ratio),
    label: `${ratio.toFixed(1)}:1`
  };
}

/**
 * 文字对比底色：节点实心填充 → 父级实心填充 → 页面/画布实心底 → 白。
 * 渐变/图片无法单点取样时退化为白，避免假阳/假阴。
 * 20260922-chenweihua
 */
export function resolveContrastBackground(opts: {
  fillColor?: string | null;
  parentFillColor?: string | null;
  pageBackground?: { type: string; color?: string; bg?: string } | null;
}): string {
  if (opts.fillColor) return opts.fillColor;
  if (opts.parentFillColor) return opts.parentFillColor;
  const bg = opts.pageBackground;
  if (bg?.type === 'solid' && bg.color) return bg.color;
  if ((bg?.type === 'grid' || bg?.type === 'image') && bg.bg) return bg.bg;
  return '#ffffff';
}
