/**
 * 20260922-chenweihua
 * 辅助标记合成单测。
 * 守：邻距+同距与等高宽；画布四边距跟 SHOW_PAGE_MARGINS（默认关）。
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { composeAssistMarks, detectSelectionSpacing } from './assistMarks';
import { SHOW_PAGE_MARGINS } from './pageMargin';
import { buildSpacingIndex } from './spacing';

function box(id: string, area: [number, number, number, number]): NodeBox {
  return { id, left: area[0], top: area[1], width: area[2], height: area[3] };
}

function rect(area: [number, number, number, number]): Rect {
  const [left, top, width, height] = area;
  return { left, top, width, height };
}

const PAGE = rect([0, 0, 1000, 800]);

describe('core/assistMarks', () => {
  it('选中并集两侧各给出一条邻距，并标成同距色', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100]), box('b', [400, 0, 100, 100])]);
    const marks = detectSelectionSpacing({ index, box: rect([200, 0, 100, 100]) });

    const related = marks.filter(mark => mark.related && mark.axis === 'x');
    expect(related).toHaveLength(2);
    expect(related.map(mark => mark.gap)).toEqual([100, 100]);
    expect(related.every(mark => mark.equal === 100)).toBe(true);
  });

  it('多选取并集：整体到邻居的缝，不是单个成员的缝', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100])]);
    const wide = detectSelectionSpacing({ index, box: rect([200, 0, 100, 100]) });
    const union = detectSelectionSpacing({ index, box: rect([200, 0, 300, 100]) });

    expect(wide[0].gap).toBe(100);
    expect(union[0].gap).toBe(100);
    expect(union[0].to).toBe(200);
  });

  it('合成结果含邻距与等高宽；四边距跟总开关', () => {
    const pool = [box('a', [600, 0, 200, 100])];
    const marks = composeAssistMarks({
      index: buildSpacingIndex(pool),
      box: rect([100, 0, 200, 100]),
      pool,
      page: PAGE,
      sizeThreshold: 3
    });

    expect(marks[0].related).toBe(true);
    expect(marks.some(mark => mark.kind === 'page')).toBe(SHOW_PAGE_MARGINS);
    expect(marks.some(mark => mark.kind === 'size')).toBe(true);
  });

  it('没有间距索引时仍给等高宽', () => {
    const pool = [box('a', [600, 0, 200, 100])];
    const marks = composeAssistMarks({
      index: null,
      box: rect([100, 0, 200, 100]),
      pool,
      page: PAGE,
      sizeThreshold: 3
    });

    expect(marks.some(mark => mark.kind === 'page')).toBe(SHOW_PAGE_MARGINS);
    expect(marks.some(mark => mark.kind === 'size')).toBe(true);
  });

  it('兄弟完全不构成关系时不追加等高宽垃圾标记', () => {
    const marks = composeAssistMarks({
      index: buildSpacingIndex([]),
      box: rect([100, 100, 80, 60]),
      pool: [],
      page: PAGE,
      sizeThreshold: 3
    });

    expect(marks.some(mark => mark.kind === 'size')).toBe(false);
    expect(marks.filter(mark => mark.kind === 'page')).toHaveLength(SHOW_PAGE_MARGINS ? 4 : 0);
  });
});
