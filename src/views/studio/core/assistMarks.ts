/**
 * 20260922-chenweihua
 * 选中/拖动/微移共用的辅助标记：邻距+同距 + 画布四边距 + 近乎等高宽。
 *
 * 依赖：core/spacing.ts、core/pageMargin.ts、core/sizeMatch.ts
 * 被依赖：CanvasDom、useSnapEngine、editor nudge
 * 约束：纯函数；索引由调用方建好传入，本函数不扫全表配对。
 */

import type { GapMark, Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { pageMarginMarks } from './pageMargin';
import { detectSizeMatch } from './sizeMatch';
import { detectSpacing } from './spacing';
import type { SpacingIndex } from './spacing';

/** 选区并集上的邻距+同距（与拖动 detectSpacing 同一套）。 */
export function detectSelectionSpacing(options: {
  index: SpacingIndex;
  box: Rect;
  groupId?: string | null;
}): GapMark[] {
  return detectSpacing(options);
}

/** 拼齐选中/松手/微移/拖动帧要画的辅助缝。 */
export function composeAssistMarks(options: {
  index: SpacingIndex | null;
  box: Rect;
  pool: NodeBox[];
  groupId?: string | null;
  page: Rect;
  /** 世界单位：通常 SIZE_MATCH_THRESHOLD_SCREEN / zoom */
  sizeThreshold: number;
}): GapMark[] {
  const gaps = options.index
    ? detectSelectionSpacing({
        index: options.index,
        box: options.box,
        groupId: options.groupId
      })
    : [];
  const margins = pageMarginMarks(options.box, options.page);
  const sizes = detectSizeMatch({
    box: options.box,
    pool: options.pool,
    threshold: options.sizeThreshold
  });
  if (margins.length === 0 && sizes.length === 0) return gaps;
  return gaps.concat(margins, sizes);
}
