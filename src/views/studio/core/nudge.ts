/**
 * 20260918-chenweihua
 * 键盘微移纯函数：步进位移 + 可选吸附到参考线/元素（与拖拽共用 resolveSnap）。
 *
 * 依赖：core/snap.ts、core/spacing.ts、types
 * 被依赖：editor/index.vue
 * 约束：
 *   1. Alt 关闭吸附时只步进不修正；阈值随 zoom 换算由 resolveSnap 内部完成。
 *   2. 微移步长只有 1/10px，同距吸附会把步进吸回去，表现为方向键无效。
 *      同距只用来画标记，不参与微移位移。20260922-chenweihua
 */

import type { GapMark, GuideLine, Rect } from '../types/geometry';
import type { ViewState } from '../types/schema';
import { MOVE_STEP, MOVE_STEP_FAST } from './constants';
import { resolveSnap } from './snap';
import type { AlignIndex } from './snap';
import { detectSpacing } from './spacing';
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
  /** 整组同属一个编组时不标组内缝 */
  spacingGroupId?: string | null;
  /** 索引是全量建的，这里按 id 排除被微移的这些 */
  spacingExcludeIds?: ReadonlySet<string> | null;
  view: ViewState;
  /** false = 强制移出（Alt），只步进 */
  snapEnabled: boolean;
  gridEnabled: boolean;
  gridSize: number;
}

export interface NudgeSnapResult {
  /** 最终叠加到各成员的位移（已含对齐/网格修正，不含同距） */
  dx: number;
  dy: number;
  lines: GuideLine[];
  /** 落点后的间距标记：活动缝 + 同距色 */
  gaps: GapMark[];
}

/**
 * 先按步进平移，再在阈值内吸到参考线/元素。
 * 同距只量不吸，避免 1px 步进被同距拽回原地。
 * 20260922-chenweihua
 */
export function resolveNudgeSnap(options: NudgeSnapOptions): NudgeSnapResult {
  const { delta } = options;
  const raw: Rect = {
    left: options.bounds.left + delta.dx,
    top: options.bounds.top + delta.dy,
    width: options.bounds.width,
    height: options.bounds.height
  };

  if (!options.snapEnabled && !options.gridEnabled) {
    return {
      dx: delta.dx,
      dy: delta.dy,
      lines: [],
      gaps: nudgeGaps(options, raw)
    };
  }

  const decision = resolveSnap({
    box: raw,
    alignIndex: options.alignIndex,
    // 微移不算同距吸附，只画标记
    spacingIndex: null,
    view: options.view,
    guideEnabled: options.snapEnabled,
    gridEnabled: options.gridEnabled,
    gridSize: options.gridSize
  });
  const finalBox: Rect = {
    left: options.bounds.left + delta.dx + decision.dx,
    top: options.bounds.top + delta.dy + decision.dy,
    width: options.bounds.width,
    height: options.bounds.height
  };
  return {
    dx: delta.dx + decision.dx,
    dy: delta.dy + decision.dy,
    lines: decision.lines,
    gaps: options.gridEnabled || !options.snapEnabled ? [] : nudgeGaps(options, finalBox)
  };
}

function nudgeGaps(options: NudgeSnapOptions, box: Rect): GapMark[] {
  if (!options.spacingIndex) return [];
  return detectSpacing({
    index: options.spacingIndex,
    box,
    groupId: options.spacingGroupId,
    excludeIds: options.spacingExcludeIds
  });
}

/** Arrow* → 方向；非方向键返回 null */
export function arrowDirection(code: string): NudgeDirection | null {
  if (code === 'ArrowLeft') return 'left';
  if (code === 'ArrowRight') return 'right';
  if (code === 'ArrowUp') return 'up';
  if (code === 'ArrowDown') return 'down';
  return null;
}
