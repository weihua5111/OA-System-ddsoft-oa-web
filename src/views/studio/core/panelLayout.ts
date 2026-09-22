/**
 * 面板布局：宽度钳制与浮动坐标落点。
 *
 * 20260922-chenweihua
 * 依赖：core/constants.ts
 * 被依赖：stores/prefs.ts、composables/usePanelLayout.ts
 * 约束：纯函数、无 DOM；窗口尺寸由调用方传入，便于单测不依赖 jsdom 视口。
 */

import {
  PANEL_FLOAT_DEFAULT_TOP,
  PANEL_FLOAT_EDGE_PAD,
  PANEL_WIDTH_DEFAULT,
  PANEL_WIDTH_LEFT_MAX,
  PANEL_WIDTH_LEFT_MIN,
  PANEL_WIDTH_RIGHT_MAX,
  PANEL_WIDTH_RIGHT_MIN
} from './constants';

export type PanelSide = 'left' | 'right';

/** 按侧别钳制面板内容区宽度 */
export function clampPanelWidth(side: PanelSide, width: number): number {
  if (!Number.isFinite(width)) return PANEL_WIDTH_DEFAULT;
  const min = side === 'left' ? PANEL_WIDTH_LEFT_MIN : PANEL_WIDTH_RIGHT_MIN;
  const max = side === 'left' ? PANEL_WIDTH_LEFT_MAX : PANEL_WIDTH_RIGHT_MAX;
  return Math.min(max, Math.max(min, Math.round(width)));
}

/** 校验落盘宽度；非法则回落默认 */
export function readPanelWidth(side: PanelSide, raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return PANEL_WIDTH_DEFAULT;
  const min = side === 'left' ? PANEL_WIDTH_LEFT_MIN : PANEL_WIDTH_RIGHT_MIN;
  const max = side === 'left' ? PANEL_WIDTH_LEFT_MAX : PANEL_WIDTH_RIGHT_MAX;
  if (raw < min || raw > max) return PANEL_WIDTH_DEFAULT;
  return Math.round(raw);
}

export interface FloatPoint {
  x: number;
  y: number;
}

/**
 * 把浮动面板坐标钳进可视区。
 * viewW/viewH 为窗口尺寸；panelW/panelH 为面板外框（含 rail）。
 */
export function clampFloatPosition(
  point: FloatPoint,
  panelW: number,
  panelH: number,
  viewW: number,
  viewH: number
): FloatPoint {
  const pad = PANEL_FLOAT_EDGE_PAD;
  const maxX = Math.max(pad, viewW - panelW - pad);
  const maxY = Math.max(PANEL_FLOAT_DEFAULT_TOP, viewH - panelH - pad);
  const x = Number.isFinite(point.x) ? point.x : pad;
  const y = Number.isFinite(point.y) ? point.y : PANEL_FLOAT_DEFAULT_TOP;
  return {
    x: Math.min(maxX, Math.max(pad, Math.round(x))),
    y: Math.min(maxY, Math.max(PANEL_FLOAT_DEFAULT_TOP, Math.round(y)))
  };
}

/** 左浮动默认落点：顶栏下、贴左 */
export function defaultLeftFloat(): FloatPoint {
  return { x: PANEL_FLOAT_EDGE_PAD, y: PANEL_FLOAT_DEFAULT_TOP };
}

/** 右浮动默认落点：顶栏下、贴右（x 用大数，真正渲染时再钳） */
export function defaultRightFloat(viewW: number, panelW: number): FloatPoint {
  return {
    x: Math.max(PANEL_FLOAT_EDGE_PAD, viewW - panelW - PANEL_FLOAT_EDGE_PAD),
    y: PANEL_FLOAT_DEFAULT_TOP
  };
}

/** 读取落盘坐标；非法回落 defaultPoint */
export function readFloatPoint(rawX: unknown, rawY: unknown, fallback: FloatPoint): FloatPoint {
  const x = typeof rawX === 'number' && Number.isFinite(rawX) ? Math.round(rawX) : fallback.x;
  const y = typeof rawY === 'number' && Number.isFinite(rawY) ? Math.round(rawY) : fallback.y;
  return { x, y };
}
