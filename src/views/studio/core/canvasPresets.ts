/**
 * 画布尺寸预设（底栏下拉）。
 *
 * 依赖：core/constants.ts
 * 被依赖：components/StatusCanvasSize.vue
 * 20260918-chenweihua
 */

import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH, MAX_CANVAS_SIZE, MIN_CANVAS_SIZE } from './constants';

export interface CanvasSizePreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

/** 常用桌面 / 平板 / 手机预设；「自定义」不在此表，由 UI 单独一项触发 */
export const CANVAS_SIZE_PRESETS: readonly CanvasSizePreset[] = [
  { id: 'desktop-1440', label: '桌面', width: DEFAULT_CANVAS_WIDTH, height: DEFAULT_CANVAS_HEIGHT },
  { id: 'hd-1920', label: '全高清', width: 1920, height: 1080 },
  { id: 'laptop-1280', label: '笔记本', width: 1280, height: 720 },
  { id: 'tablet-768', label: '平板竖屏', width: 768, height: 1024 },
  { id: 'phone-390', label: '手机', width: 390, height: 844 },
  { id: 'square-1080', label: '方形', width: 1080, height: 1080 }
];

/** 把输入收成合法整数画布边长 */
export function clampCanvasSide(value: number): number {
  if (!Number.isFinite(value)) return MIN_CANVAS_SIZE;
  return Math.min(MAX_CANVAS_SIZE, Math.max(MIN_CANVAS_SIZE, Math.round(value)));
}

/** 当前宽高是否命中某个预设（用于勾选态） */
export function matchCanvasPreset(width: number, height: number): CanvasSizePreset | null {
  return CANVAS_SIZE_PRESETS.find(item => item.width === width && item.height === height) ?? null;
}
