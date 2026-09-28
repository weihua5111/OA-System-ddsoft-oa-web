/**
 * 拖拽绘制矩形决议（文档 11 §7.2 3.13 / 3.14）。
 *
 * 意图：创建类工具空白拖出框；Shift 约束正方形；Alt 以起手点为中心扩展。
 * 纯函数，Dom / Canvas2D 共用。20260924-chenweihua
 */

import type { Point, Rect } from '../types/geometry';
import type { StudioToolId } from '../stores/tool';

/** 支持拖拽定尺寸创建的工具（文本/评论仍点放） */
export function canDragCreateTool(toolId: StudioToolId): boolean {
  return (
    toolId === 'shape' ||
    toolId === 'frame' ||
    toolId === 'sticky' ||
    toolId === 'table' ||
    toolId === 'image'
  );
}

/** 世界坐标位移小于此值视为点击点放（与画笔误触阈值同量级） */
export const DRAG_CREATE_CLICK_EPS = 4;

export interface DragCreateOptions {
  /** Shift：正方形（正圆由椭圆素材自然表现） */
  shift: boolean;
  /** Alt：以 origin 为中心向四周扩展 */
  alt: boolean;
  minSize?: number;
}

/**
 * 由起手点与当前点算出创建矩形。
 * 角对角时固定起手角；Alt 时起手为中心。
 */
export function planDragCreateRect(origin: Point, current: Point, options: DragCreateOptions): Rect {
  const minSize = options.minSize ?? 1;
  const x0 = origin.x;
  const y0 = origin.y;
  const x1 = current.x;
  const y1 = current.y;

  if (options.alt) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    if (options.shift) {
      const s = Math.max(Math.abs(dx), Math.abs(dy), minSize / 2);
      return { left: x0 - s, top: y0 - s, width: s * 2, height: s * 2 };
    }
    const hx = Math.max(Math.abs(dx), minSize / 2);
    const hy = Math.max(Math.abs(dy), minSize / 2);
    return { left: x0 - hx, top: y0 - hy, width: hx * 2, height: hy * 2 };
  }

  let left = Math.min(x0, x1);
  let top = Math.min(y0, y1);
  let width = Math.abs(x1 - x0);
  let height = Math.abs(y1 - y0);

  if (options.shift) {
    const s = Math.max(width, height, minSize);
    const signX = x1 >= x0 ? 1 : -1;
    const signY = y1 >= y0 ? 1 : -1;
    width = s;
    height = s;
    left = signX >= 0 ? x0 : x0 - s;
    top = signY >= 0 ? y0 : y0 - s;
  }

  return {
    left,
    top,
    width: Math.max(minSize, width),
    height: Math.max(minSize, height)
  };
}

/** 是否达到「拖出框」阈值（否则走默认尺寸点放） */
export function isDragCreateGesture(origin: Point, current: Point, eps = DRAG_CREATE_CLICK_EPS): boolean {
  return Math.hypot(current.x - origin.x, current.y - origin.y) >= eps;
}
