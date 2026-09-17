/**
 * 20260918-chenweihua
 * 键盘微移纯函数：步进位移 + 可选吸附到参考线/元素（与拖拽共用 resolveSnap）。
 *
 * 依赖：core/snap.ts、types
 * 被依赖：editor/index.vue
 * 约束：Alt 关闭吸附时只步进不修正；阈值随 zoom 换算由 resolveSnap 内部完成。
 */

import type { GuideLine, Rect } from '../types/geometry';
import type { ViewState } from '../types/schema';
import { MOVE_STEP, MOVE_STEP_FAST } from './constants';
import { resolveSnap } from './snap';
import type { AlignIndex } from './snap';
import type { SpacingIndex } from './spacing';

export type NudgeDirection = 'left' | 'right' | 'up' | 'down';

/** 由按键与 Shift 得到世界坐标步进 */
export function nudgeDelta(direction: NudgeDirection, shift: boolean): { dx: number; dy: number } {
  const step = shift ? MOVE_STEP_FAST : MOVE_STEP;
  if (direction === 'left') return { dx: -step, dy: 0 };
  if (direction === 'right') return { dx: step, dy: 0 };
  if (direction === 'up') return { dx: 0, dy: -step };
  return { dx: 0, dy: step };
}

export interface NudgeSnapOptions {
  /** 选区起始包围盒（多选时为并集） */
  bounds: Rect;
  delta: { dx: number; dy: number };
  alignIndex: AlignIndex;
  spacingIndex?: SpacingIndex | null;
  view: ViewState;
  /** false = 强制移出（Alt），只步进 */
  snapEnabled: boolean;
  gridEnabled: boolean;
  gridSize: number;
}

export interface NudgeSnapResult {
  /** 最终叠加到各成员的位移（已含吸附修正） */
  dx: number;
  dy: number;
  lines: GuideLine[];
}

/**
 * 先按步进平移，再在阈值内吸到参考线/元素。
 * 与拖拽同决议链，保证手感一致。
 */
export function resolveNudgeSnap(options: NudgeSnapOptions): NudgeSnapResult {
  const { delta } = options;
  if (!options.snapEnabled && !options.gridEnabled) {
    return { dx: delta.dx, dy: delta.dy, lines: [] };
  }
  const raw: Rect = {
    left: options.bounds.left + delta.dx,
    top: options.bounds.top + delta.dy,
    width: options.bounds.width,
    height: options.bounds.height
  };
  const decision = resolveSnap({
    box: raw,
    alignIndex: options.alignIndex,
    spacingIndex: options.spacingIndex ?? null,
    view: options.view,
    guideEnabled: options.snapEnabled,
    gridEnabled: options.gridEnabled,
    gridSize: options.gridSize
  });
  return {
    dx: delta.dx + decision.dx,
    dy: delta.dy + decision.dy,
    lines: decision.lines
  };
}

/** Arrow* → 方向；非方向键返回 null */
export function arrowDirection(code: string): NudgeDirection | null {
  if (code === 'ArrowLeft') return 'left';
  if (code === 'ArrowRight') return 'right';
  if (code === 'ArrowUp') return 'up';
  if (code === 'ArrowDown') return 'down';
  return null;
}
