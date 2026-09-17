/**
 * 对齐 / 分布的单测
 *
 * 20260917-chenweihua
 * 守四件事：
 *   ① 对齐只改一条轴，另一条轴必须原样保留；
 *   ② 锁定对象不移动，但仍计入基准框；
 *   ③ 零位移不回写（否则每次对齐都会凭空触发一次自动保存）；
 *   ④ 分布均分的是「间隙」而不是「中心距」，两端锚定不动。
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import { alignItems, alignOne, distributeItems, unionRect } from './arrange';
import type { ArrangeItem } from './arrange';

function rect(area: [number, number, number, number]): Rect {
  const [left, top, width, height] = area;
  return { left, top, width, height };
}

function item(id: string, area: [number, number, number, number], locked = false): ArrangeItem {
  return { id, rect: rect(area), locked };
}

describe('core/arrange unionRect', () => {
  it('空集合返回 null', () => {
    expect(unionRect([])).toBeNull();
  });

  it('取所有矩形的并集', () => {
    expect(unionRect([rect([10, 20, 30, 40]), rect([100, 5, 50, 60])])).toEqual({
      left: 10,
      top: 5,
      width: 140,
      height: 60
    });
  });
});

describe('core/arrange alignOne', () => {
  const frame = rect([0, 0, 200, 100]);

  it('左对齐只改 left', () => {
    expect(alignOne(rect([50, 30, 20, 10]), 'left', frame)).toEqual({ left: 0, top: 30 });
  });

  it('右对齐按对象宽度贴到基准框右边缘', () => {
    expect(alignOne(rect([50, 30, 20, 10]), 'right', frame)).toEqual({ left: 180, top: 30 });
  });

  it('水平居中按基准框中心对齐，对象宽 20 时结果 90', () => {
    expect(alignOne(rect([50, 30, 20, 10]), 'hcenter', frame)).toEqual({ left: 90, top: 30 });
  });

  it('上对齐只改 top', () => {
    expect(alignOne(rect([50, 30, 20, 10]), 'top', frame)).toEqual({ left: 50, top: 0 });
  });

  it('下对齐贴到基准框下边缘', () => {
    expect(alignOne(rect([50, 30, 20, 10]), 'bottom', frame)).toEqual({ left: 50, top: 90 });
  });

  it('垂直居中对象高 10 时结果 45', () => {
    expect(alignOne(rect([50, 30, 20, 10]), 'vcenter', frame)).toEqual({ left: 50, top: 45 });
  });

  it('基准框不为原点时结果随基准框偏移', () => {
    expect(alignOne(rect([50, 30, 20, 10]), 'left', rect([10, 20, 200, 100]))).toEqual({ left: 10, top: 30 });
  });
});

describe('core/arrange alignItems', () => {
  it('锁定对象不移动', () => {
    const moves = alignItems(
      [item('a', [50, 50, 20, 20]), item('b', [80, 60, 20, 20], true)],
      'left',
      rect([0, 0, 200, 200])
    );
    expect(moves.map(move => move.id)).toEqual(['a']);
  });

  it('已经在目标位置的对象不回写', () => {
    const moves = alignItems([item('a', [0, 50, 20, 20]), item('b', [80, 60, 20, 20])], 'left', rect([0, 0, 200, 200]));
    expect(moves).toEqual([{ id: 'b', left: 0, top: 60 }]);
  });

  it('全部就位时一条回写都没有', () => {
    const moves = alignItems([item('a', [0, 50, 20, 20]), item('b', [0, 60, 20, 20])], 'left', rect([0, 0, 200, 200]));
    expect(moves).toEqual([]);
  });

  it('对齐后不改变尺寸', () => {
    const before = item('a', [50, 30, 20, 10]);
    alignItems([before], 'right', rect([0, 0, 200, 100]));
    expect(before.rect.width).toBe(20);
    expect(before.rect.height).toBe(10);
  });
});

describe('core/arrange distributeItems', () => {
  it('少于三个可移动对象时不做任何事', () => {
    expect(distributeItems([item('a', [0, 0, 20, 20]), item('b', [100, 0, 20, 20])], 'horizontal')).toEqual([]);
  });

  it('两端不动，中间按间隙均分', () => {
    // 跨度 0→200，占用 20*3=60，间隙 (200-60)/2 = 70
    const moves = distributeItems(
      [item('a', [0, 0, 20, 20]), item('b', [50, 0, 20, 20]), item('c', [180, 0, 20, 20])],
      'horizontal'
    );
    expect(moves).toEqual([{ id: 'b', left: 90, top: 0 }]);
  });

  it('对象宽度不等时按间隙均分而非中心距均分', () => {
    // 跨度 0→300，占用 20+60+40=120，间隙 (300-120)/2 = 90
    // 中间对象 left = 首端末边 20 + 90 = 110，右端末边 300 恰好接上 110+60+90=260，再加末对象宽 40 = 300
    const moves = distributeItems(
      [item('a', [0, 0, 20, 20]), item('b', [30, 0, 60, 20]), item('c', [260, 0, 40, 20])],
      'horizontal'
    );
    expect(moves).toEqual([{ id: 'b', left: 110, top: 0 }]);
  });

  it('竖直分布改的是 top', () => {
    const moves = distributeItems(
      [item('a', [5, 0, 20, 20]), item('b', [5, 50, 20, 20]), item('c', [5, 180, 20, 20])],
      'vertical'
    );
    expect(moves).toEqual([{ id: 'b', left: 5, top: 90 }]);
  });

  it('按位置排序，输入顺序不影响结果', () => {
    const forward = distributeItems(
      [item('a', [0, 0, 20, 20]), item('b', [50, 0, 20, 20]), item('c', [180, 0, 20, 20])],
      'horizontal'
    );
    const backward = distributeItems(
      [item('c', [180, 0, 20, 20]), item('b', [50, 0, 20, 20]), item('a', [0, 0, 20, 20])],
      'horizontal'
    );
    expect(backward).toEqual(forward);
  });

  it('位置相同时用 id 排序，结果可复现', () => {
    const moves = distributeItems(
      [item('c', [40, 0, 20, 20]), item('a', [40, 0, 20, 20]), item('b', [40, 0, 20, 20]), item('d', [200, 0, 20, 20])],
      'horizontal'
    );
    // 排序后为 a、b、c（均 left=40）、d；跨度 40→220，占用 80，间隙 (180-80)/3 ≈ 33.33
    expect(moves.map(move => move.id)).toEqual(['b', 'c']);
    expect(moves[0].left).toBeCloseTo(93.333333, 5);
  });

  it('锁定对象不参与分布，也不被移动', () => {
    const moves = distributeItems(
      [item('a', [0, 0, 20, 20]), item('b', [50, 0, 20, 20], true), item('c', [180, 0, 20, 20])],
      'horizontal'
    );
    // 可移动的只剩 a、c，不足三个 → 不做
    expect(moves).toEqual([]);
  });
});
