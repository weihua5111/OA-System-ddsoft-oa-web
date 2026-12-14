/**
 * 20260922-chenweihua
 * 近乎等高/等宽提示单测。
 * 这里守三件容易改坏的事：① 阈值是世界单位，屏幕 3px 的体验要在缩小后依然成立（换算在调用方）；
 * ② 精确匹配在前、近似在后，且文案不同 —— 用户靠文案区分「真等宽」和「差一点」；
 * ③ 每轴都要有上限，否则一堆同宽便签会糊满屏幕。
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { buildSizeMatchIndex, detectSizeMatch, detectSizeMatchFromIndex } from './sizeMatch';

function box(id: string, area: [number, number, number, number]): NodeBox {
  return { id, left: area[0], top: area[1], width: area[2], height: area[3] };
}

function rect(area: [number, number, number, number]): Rect {
  const [left, top, width, height] = area;
  return { left, top, width, height };
}

describe('core/sizeMatch', () => {
  it('等高且分毫不差 → 精确文案', () => {
    const marks = detectSizeMatch({
      box: rect([0, 0, 120, 80]),
      pool: [box('a', [500, 500, 40, 80])],
      threshold: 3
    });

    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ axis: 'y', kind: 'size', label: '高度: 80px', tone: 0 });
  });

  it('宽度差在阈值内 → 近似文案带差值', () => {
    const marks = detectSizeMatch({
      box: rect([0, 0, 120, 80]),
      pool: [box('a', [500, 500, 118, 300])],
      threshold: 3
    });

    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ axis: 'x', kind: 'size', label: '宽度差 2px', tone: 2, gap: 118 });
  });

  it('阈值外不提示', () => {
    const marks = detectSizeMatch({
      box: rect([0, 0, 120, 80]),
      pool: [box('a', [500, 500, 124, 86])],
      threshold: 3
    });

    expect(marks).toEqual([]);
  });

  it('同一个兄弟两轴都命中时各出一条', () => {
    const marks = detectSizeMatch({
      box: rect([0, 0, 120, 80]),
      pool: [box('a', [500, 500, 120, 80])],
      threshold: 3
    });

    expect(marks.map(mark => mark.axis).sort()).toEqual(['x', 'y']);
    expect(marks.every(mark => mark.tone === 0)).toBe(true);
  });

  it('精确排在近似之前，且每轴不超过上限', () => {
    const pool = [
      box('near1', [0, 0, 119, 10]),
      box('near2', [0, 0, 121, 10]),
      box('exact1', [0, 0, 120, 10]),
      box('exact2', [0, 0, 120, 10])
    ];
    const marks = detectSizeMatch({
      box: rect([0, 0, 120, 80]),
      pool,
      threshold: 3,
      maxPairs: 2
    });

    expect(marks).toHaveLength(2);
    // 两条都是精确文案 = 精确排在近似之前；兄弟高度 10 与 80 差太远，不参与高度比较
    expect(marks.every(mark => mark.label === '宽度: 120px')).toBe(true);
  });

  it('空池与零尺寸不炸', () => {
    expect(detectSizeMatch({ box: rect([0, 0, 100, 100]), pool: [], threshold: 3 })).toEqual([]);
    expect(detectSizeMatch({ box: rect([0, 0, 0, 0]), pool: [box('a', [0, 0, 10, 10])], threshold: 3 })).toEqual([]);
  });

  it('索引改按整页候选全量建之后，必须靠 excludeIds 挡住「跟自己比」', () => {
    // 池里那份 self 与活动盒子一模一样：不排除就会报成「完全等宽等高」
    const pool = [box('self', [0, 0, 120, 80]), box('other', [500, 500, 40, 300])];
    const raw = detectSizeMatch({ box: rect([0, 0, 120, 80]), pool, threshold: 3 });
    expect(raw.map(mark => mark.label).sort()).toEqual(['宽度: 120px', '高度: 80px'].sort());

    const kept = detectSizeMatch({ box: rect([0, 0, 120, 80]), pool, threshold: 3, excludeIds: new Set(['self']) });
    expect(kept).toEqual([]);
  });

  it('排除集为空集时与不传等价', () => {
    const pool = [box('self', [0, 0, 120, 80])];
    const omited = detectSizeMatch({ box: rect([0, 0, 120, 80]), pool, threshold: 3 });
    const empty = detectSizeMatch({ box: rect([0, 0, 120, 80]), pool, threshold: 3, excludeIds: new Set() });

    expect(empty).toEqual(omited);
  });

  /**
   * 优化清单 B4：拖拽帧改用「起手建一次的高度/宽度排序索引 + 二分区间查询」。
   * 索引路径必须与全池线性扫描**逐条等价**（顺序、文案、截断都一样），
   * 否则拖拽时标记会在两个实现之间跳变。
   */
  describe('索引查询与全池扫描等价（B4）', () => {
    const pool = [
      box('a', [0, 0, 120, 80]),
      box('b', [10, 0, 121, 10]),
      box('c', [20, 0, 40, 79]),
      box('d', [30, 0, 119, 300]),
      box('e', [40, 0, 118, 78]),
      box('f', [50, 0, 400, 1200])
    ];

    function compare(boxRect: Rect, threshold: number, maxPairs?: number, excludeIds?: Set<string>) {
      const linear = detectSizeMatch({ box: boxRect, pool, threshold, maxPairs, excludeIds });
      const indexed = detectSizeMatchFromIndex({
        index: buildSizeMatchIndex(pool),
        box: boxRect,
        threshold,
        maxPairs,
        excludeIds
      });
      expect(indexed).toEqual(linear);
    }

    it('常规 / 阈值外 / 排除自身 三种输入下结果一致', () => {
      compare(rect([0, 0, 120, 80]), 3);
      compare(rect([0, 0, 120, 80]), 0.4);
      compare(rect([0, 0, 120, 80]), 3, 2);
      compare(rect([0, 0, 120, 80]), 3, undefined, new Set(['a', 'c']));
      compare(rect([0, 0, 0, 0]), 3);
    });

    it('索引为空池时不炸', () => {
      expect(
        detectSizeMatchFromIndex({ index: buildSizeMatchIndex([]), box: rect([0, 0, 10, 10]), threshold: 3 })
      ).toEqual([]);
    });
  });
});
