/**
 * 20260922-chenweihua
 * 选中/拖动/微移共用的辅助标记：邻距+同距 +（可选）画布四边距 + 近乎等高宽。
 *
 * 依赖：core/spacing.ts、core/pageMargin.ts、core/sizeMatch.ts
 * 被依赖：CanvasDom、useSnapEngine、editor nudge
 * 约束：纯函数；画布四边距看 SHOW_PAGE_MARGINS（默认关）。
 */

import type { GapMark, Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { SHOW_PAGE_MARGINS, pageMarginMarks } from './pageMargin';
import { type SizeMatchIndex, detectSizeMatch, detectSizeMatchFromIndex } from './sizeMatch';
import { detectSpacing } from './spacing';
import type { SpacingIndex } from './spacing';

/** 选区并集上的邻距+同距（与拖动 detectSpacing 同一套）。 */
export function detectSelectionSpacing(options: {
  index: SpacingIndex;
  box: Rect;
  groupId?: string | null;
  excludeIds?: ReadonlySet<string> | null;
}): GapMark[] {
  return detectSpacing(options);
}

/** 拼齐选中/松手/微移/拖动帧要画的辅助缝。 */
export function composeAssistMarks(options: {
  index: SpacingIndex | null;
  box: Rect;
  pool: NodeBox[];
  groupId?: string | null;
  /** 选中/被拖的组件 id：索引是全量建的，查询时按它排除 */
  excludeIds?: ReadonlySet<string> | null;
  page: Rect;
  /** 世界单位：通常 SIZE_MATCH_THRESHOLD_SCREEN / zoom */
  sizeThreshold: number;
  /** 覆盖总开关；缺省跟 SHOW_PAGE_MARGINS。20260922-chenweihua */
  showPageMargins?: boolean;
  /**
   * 等高/等宽候选索引（优化清单 B4）：拖拽期由 useSnapEngine 在起手建一次，
   * 每帧只做区间查询。缺省回落到全池线性扫描（选中/微移这类一次性调用）。
   */
  sizeIndex?: SizeMatchIndex | null;
}): GapMark[] {
  const gaps = options.index
    ? detectSelectionSpacing({
        index: options.index,
        box: options.box,
        groupId: options.groupId,
        excludeIds: options.excludeIds
      })
    : [];
  const wantMargins = options.showPageMargins ?? SHOW_PAGE_MARGINS;
  const margins = wantMargins ? pageMarginMarks(options.box, options.page) : [];
  const sizeOptions = {
    box: options.box,
    threshold: options.sizeThreshold,
    excludeIds: options.excludeIds
  };
  const sizes = options.sizeIndex
    ? detectSizeMatchFromIndex({ ...sizeOptions, index: options.sizeIndex })
    : detectSizeMatch({ ...sizeOptions, pool: options.pool });
  if (margins.length === 0 && sizes.length === 0) return gaps;
  return gaps.concat(margins, sizes);
}
