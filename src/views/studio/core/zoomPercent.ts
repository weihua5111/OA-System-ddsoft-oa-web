/**
 * 缩放百分比 ↔ zoom 比互转与夹紧。
 * 底栏输入、滚轮、预设共用，保证「显示 %」与真实 zoom 舍入闭环一致。
 *
 * 依赖：core/constants、core/geometry
 * 被依赖：ZoomControl、stores/viewport
 * 20260918-chenweihua
 */

import { MAX_ZOOM, MIN_ZOOM } from './constants';
import { clamp } from './geometry';

/** 允许的最小/最大整百分点（由 MIN/MAX_ZOOM 推导，禁止再写魔法数） */
export function zoomPercentBounds(): { min: number; max: number } {
  return { min: Math.round(MIN_ZOOM * 100), max: Math.round(MAX_ZOOM * 100) };
}

/** 任意输入 → 合法整百分点 */
export function clampZoomPercent(value: number): number {
  if (!Number.isFinite(value)) return zoomPercentBounds().min;
  const { min, max } = zoomPercentBounds();
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** 真实 zoom → 状态栏显示百分点 */
export function zoomToPercent(zoom: number): number {
  if (!Number.isFinite(zoom)) return 100;
  return Math.round(clamp(zoom, MIN_ZOOM, MAX_ZOOM) * 100);
}

/** 百分点 → 写入视口的 zoom（已夹紧） */
export function percentToZoom(percent: number): number {
  return clamp(clampZoomPercent(percent) / 100, MIN_ZOOM, MAX_ZOOM);
}

/**
 * 解析用户输入（允许 "84" / "84%" / 空格）。
 * 非法返回 null，由调用方回退当前值。
 */
export function parseZoomPercentInput(raw: string): number | null {
  const parsed = Number(String(raw).replace(/%/g, '').trim());
  if (!Number.isFinite(parsed)) return null;
  return clampZoomPercent(parsed);
}
