/**
 * 行高双模式（文档 11 P1-T26-09 / §7.3 4.21；文档 10 K12）。
 *
 * 存盘只存倍数（ratio，如 1.5）；面板可切 % / px 回显与录入。
 * % = ratio×100（Figma 150% ≡ 1.5）；px = ratio×fontSize。
 * 20260922-chenweihua
 */

export type LineHeightUnit = '%' | 'px';

export const LINE_HEIGHT_UNITS: { value: LineHeightUnit; label: string }[] = [
  { value: '%', label: '%' },
  { value: 'px', label: 'px' }
];

export const LINE_HEIGHT_RATIO_MIN = 0.5;
export const LINE_HEIGHT_RATIO_MAX = 10;
export const LINE_HEIGHT_RATIO_DEFAULT = 1.5;

/** 钳到合法倍数区间 */
export function clampLineHeightRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return LINE_HEIGHT_RATIO_DEFAULT;
  return Math.min(LINE_HEIGHT_RATIO_MAX, Math.max(LINE_HEIGHT_RATIO_MIN, ratio));
}

/** 存盘倍数 → 面板显示值（% 取整到 0.1；px 到 0.1） */
export function lineHeightToDisplay(
  ratio: number | undefined | null,
  unit: LineHeightUnit,
  fontSize: number
): number {
  const r = clampLineHeightRatio(ratio ?? LINE_HEIGHT_RATIO_DEFAULT);
  if (unit === '%') return Math.round(r * 1000) / 10;
  const size = fontSize > 0 ? fontSize : 14;
  return Math.round(r * size * 10) / 10;
}

/** 面板录入值 → 存盘倍数 */
export function lineHeightFromDisplay(display: number, unit: LineHeightUnit, fontSize: number): number {
  if (!Number.isFinite(display)) return LINE_HEIGHT_RATIO_DEFAULT;
  if (unit === '%') return clampLineHeightRatio(display / 100);
  const size = fontSize > 0 ? fontSize : 14;
  return clampLineHeightRatio(display / size);
}
