/**
 * 20260922-chenweihua
 * 选区到画布四边的边距标记（只显示，不吸附）。
 *
 * 依赖：types/geometry.ts
 * 被依赖：core/assistMarks.ts、composables/useSnapEngine.ts
 * 约束：负边距（选区越出画布）不画；0 边距仍画。
 */

import type { GapMark, Rect } from '../types/geometry';

/**
 * 选中/移动时是否计算并显示组件到画布四边距。
 * 总开关，默认关；Alt 悬停量测另走 measure。20260922-chenweihua
 */
export const SHOW_PAGE_MARGINS = false;

/**
 * 选区到页面左/右/上/下四条边距。
 * page 为画布世界矩形（通常 left/top=0）。
 */
export function pageMarginMarks(box: Rect, page: Rect): GapMark[] {
  const out: GapMark[] = [];
  const midY = box.top + box.height / 2;
  const midX = box.left + box.width / 2;
  const boxRight = box.left + box.width;
  const boxBottom = box.top + box.height;
  const pageRight = page.left + page.width;
  const pageBottom = page.top + page.height;

  push(out, {
    axis: 'x',
    from: page.left,
    to: box.left,
    cross: midY,
    gap: box.left - page.left,
    band: box.top,
    bandSize: box.height
  });
  push(out, {
    axis: 'x',
    from: boxRight,
    to: pageRight,
    cross: midY,
    gap: pageRight - boxRight,
    band: box.top,
    bandSize: box.height
  });
  push(out, {
    axis: 'y',
    from: page.top,
    to: box.top,
    cross: midX,
    gap: box.top - page.top,
    band: box.left,
    bandSize: box.width
  });
  push(out, {
    axis: 'y',
    from: boxBottom,
    to: pageBottom,
    cross: midX,
    gap: pageBottom - boxBottom,
    band: box.left,
    bandSize: box.width
  });
  return out;
}

function push(
  out: GapMark[],
  partial: {
    axis: 'x' | 'y';
    from: number;
    to: number;
    cross: number;
    gap: number;
    band: number;
    bandSize: number;
  }
): void {
  if (!(partial.gap >= 0) || !Number.isFinite(partial.gap)) return;
  out.push({
    ...partial,
    related: true,
    kind: 'page'
  });
}
