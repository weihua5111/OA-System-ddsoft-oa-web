/**
 * 20260918-chenweihua
 * 显示单位换算：内部恒世界 px，单位只影响标尺/气泡文案。
 *
 * 依赖：无
 * 被依赖：core/ruler 调用方、RulerArea 角块
 * 约束：换算按 CSS 96dpi（1in=96px），与浏览器一致。
 */

export type StudioUnit = 'px' | 'pt' | 'mm' | 'cm' | 'in';

export const STUDIO_UNITS: StudioUnit[] = ['px', 'pt', 'mm', 'cm', 'in'];

/** 1 显示单位 = 多少世界 px（96dpi） */
const PX_PER_UNIT: Record<StudioUnit, number> = {
  px: 1,
  pt: 96 / 72,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96
};

/** 世界 px → 显示单位数值 */
export function pxToUnit(px: number, unit: StudioUnit): number {
  return px / PX_PER_UNIT[unit];
}

/** 显示单位数值 → 世界 px */
export function unitToPx(value: number, unit: StudioUnit): number {
  return value * PX_PER_UNIT[unit];
}

export interface FormatUnitLabelOptions {
  worldPx: number;
  unit: StudioUnit;
  zoom: number;
  formatPxLabel: (v: number, z: number) => string;
}

/**
 * 把世界 px 格式成带单位感的标签（标尺主刻度用）。
 * unit=px 时走 formatPxLabel；其它单位先换算再按精度取整/一位小数。
 */
export function formatUnitLabel(options: FormatUnitLabelOptions): string {
  const { worldPx, unit, zoom, formatPxLabel } = options;
  if (unit === 'px') return formatPxLabel(worldPx, zoom);
  const value = pxToUnit(worldPx, unit);
  if (value === 0) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 100) return `${sign}${Math.round(abs)}`;
  if (abs >= 10) return `${sign}${trimZero(abs.toFixed(1))}`;
  return `${sign}${trimZero(abs.toFixed(2))}`;
}

function trimZero(text: string): string {
  return text.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

/** 角块循环切到下一单位 */
export function nextUnit(current: StudioUnit): StudioUnit {
  const idx = STUDIO_UNITS.indexOf(current);
  return STUDIO_UNITS[(idx + 1) % STUDIO_UNITS.length];
}
