/**
 * 自动布局换位：插入下标 / 蓝线 / layoutOrder 映射（文档 19 / P8-06）。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { defaultAutoLayout } from '../../types/layout';
import {
  type LayoutSibling,
  canReorderInParent,
  insertIndexAlongAxis,
  insertLineRect,
  layoutOrdersAfterInsert,
  layoutOrdersAfterInsertMany
} from './reorder';

function sib(partial: Partial<LayoutSibling> & { id: string }): LayoutSibling {
  return {
    left: 0,
    top: 0,
    width: 40,
    height: 20,
    layoutOrder: 0,
    zIndex: 0,
    ...partial
  };
}

describe('insertIndexAlongAxis', () => {
  it('水平主轴按中点找槽', () => {
    const layout = defaultAutoLayout('horizontal');
    const siblings = [
      sib({ id: 'a', left: 0, width: 40, layoutOrder: 0, zIndex: 1 }),
      sib({ id: 'b', left: 50, width: 40, layoutOrder: 1, zIndex: 2 }),
      sib({ id: 'c', left: 100, width: 40, layoutOrder: 2, zIndex: 3 })
    ];
    expect(insertIndexAlongAxis(siblings, 'b', { x: 10, y: 0 }, layout)).toBe(0);
    expect(insertIndexAlongAxis(siblings, 'b', { x: 130, y: 0 }, layout)).toBe(2);
  });

  it('wrap 单行仍按主轴中点', () => {
    const layout = defaultAutoLayout('wrap');
    const siblings = [
      sib({ id: 'a', left: 0, width: 40, layoutOrder: 0 }),
      sib({ id: 'drag', left: 80, width: 40, layoutOrder: 1 })
    ];
    const parent = { left: 0, top: 0, width: 400, height: 80 };
    expect(insertIndexAlongAxis(siblings, 'drag', { x: 10, y: 0 }, layout, parent)).toBe(0);
  });

  it('wrap 二维：第二行不与第一行抢槽', () => {
    const layout = defaultAutoLayout('wrap');
    layout.gap = 10;
    const parent = { left: 0, top: 0, width: 100, height: 80 };
    const siblings = [
      sib({ id: 'a', left: 0, top: 0, width: 40, height: 20, layoutOrder: 0 }),
      sib({ id: 'b', left: 50, top: 0, width: 40, height: 20, layoutOrder: 1 }),
      sib({ id: 'c', left: 0, top: 26, width: 40, height: 20, layoutOrder: 2 }),
      sib({ id: 'drag', left: 50, top: 26, width: 40, height: 20, layoutOrder: 3 })
    ];
    // 行1 中缝 → 插到 a 与 b 之间
    expect(insertIndexAlongAxis(siblings, 'drag', { x: 45, y: 10 }, layout, parent)).toBe(1);
    // 行2 左侧 → 插到 c 之前（全局下标 2）
    expect(insertIndexAlongAxis(siblings, 'drag', { x: 10, y: 36 }, layout, parent)).toBe(2);
  });
});

describe('layoutOrdersAfterInsert', () => {
  it('把拖项插到指定槽并重编号', () => {
    const siblings = [
      sib({ id: 'a', layoutOrder: 0, zIndex: 1 }),
      sib({ id: 'b', layoutOrder: 1, zIndex: 2 }),
      sib({ id: 'c', layoutOrder: 2, zIndex: 3 })
    ];
    expect(layoutOrdersAfterInsert(siblings, 'c', 0)).toEqual({ c: 0, a: 1, b: 2 });
    expect(layoutOrdersAfterInsert(siblings, 'a', 2)).toEqual({ b: 0, c: 1, a: 2 });
  });
});

describe('layoutOrdersAfterInsertMany', () => {
  it('多选块保相对序整块插入', () => {
    const siblings = [
      sib({ id: 'a', layoutOrder: 0, zIndex: 1 }),
      sib({ id: 'b', layoutOrder: 1, zIndex: 2 }),
      sib({ id: 'c', layoutOrder: 2, zIndex: 3 }),
      sib({ id: 'd', layoutOrder: 3, zIndex: 4 })
    ];
    // 拖 b+c 插到最前
    expect(layoutOrdersAfterInsertMany(siblings, ['b', 'c'], 0)).toEqual({
      b: 0,
      c: 1,
      a: 2,
      d: 3
    });
    // 拖 a+d 插到 b 之后（others=[b,c]，insertAt=1）
    expect(layoutOrdersAfterInsertMany(siblings, ['a', 'd'], 1)).toEqual({
      b: 0,
      a: 1,
      d: 2,
      c: 3
    });
  });
});

describe('insertLineRect', () => {
  it('空容器画在 pad 起点', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.pad = { top: 4, right: 0, bottom: 4, left: 8 };
    const line = insertLineRect([], 'x', 0, layout, { left: 10, top: 20, width: 200, height: 100 });
    expect(line).toEqual({ x1: 18, y1: 24, x2: 18, y2: 116 });
  });

  it('插在两项之间取中缝', () => {
    const layout = defaultAutoLayout('vertical');
    layout.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    const siblings = [
      sib({ id: 'a', top: 0, height: 20, layoutOrder: 0 }),
      sib({ id: 'b', top: 40, height: 20, layoutOrder: 1 }),
      sib({ id: 'drag', top: 100, height: 20, layoutOrder: 2 })
    ];
    const line = insertLineRect(siblings, 'drag', 1, layout, {
      left: 0,
      top: 0,
      width: 80,
      height: 200
    });
    expect(line.y1).toBe(30);
    expect(line.y2).toBe(30);
  });
});

describe('canReorderInParent', () => {
  it('仅自动布局开启时可换位', () => {
    expect(canReorderInParent({ autoLayout: defaultAutoLayout('horizontal') })).toBe(true);
    expect(canReorderInParent({ autoLayout: { ...defaultAutoLayout('horizontal'), mode: 'none' } })).toBe(false);
    expect(canReorderInParent(null)).toBe(false);
  });
});
