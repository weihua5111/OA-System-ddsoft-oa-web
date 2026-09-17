/**
 * 等间距检测的单测
 *
 * 20260917-chenweihua
 * 这里守四件事：① 相邻才配对（隔着第三个的不算「空隙」）；
 * ② X/Y 不串组；③ 容差判定（0.5 内算相等）；④ 过多时不标记，避免满屏数字。
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { buildSpacingIndex, detectSpacing } from './spacing';

function box(id: string, area: [number, number, number, number]): NodeBox {
  const [left, top, width, height] = area;
  return { id, left, top, width, height };
}

function rect(area: [number, number, number, number]): Rect {
  const [left, top, width, height] = area;
  return { left, top, width, height };
}

describe('core/spacing buildSpacingIndex', () => {
  it('只配对轴向上真正相邻的一对', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100]), box('b', [200, 0, 100, 100])]);
    expect(index.pairs.filter(pair => pair.axis === 'x')).toHaveLength(1);
    expect(index.pairs[0].gap).toBe(100);
  });

  it('中间隔着对象时不跨对象配对', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 100]),
      box('b', [150, 0, 100, 100]),
      box('c', [700, 0, 100, 100])
    ]);
    // a-b 相邻、b-c 相邻；a-c 不相邻 → 共 2 对
    expect(index.pairs.filter(pair => pair.axis === 'x')).toHaveLength(2);
  });

  it('重叠对象不产生间距', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100]), box('b', [50, 0, 100, 100])]);
    expect(index.pairs.filter(pair => pair.axis === 'x')).toHaveLength(0);
  });
});

describe('core/spacing detectSpacing', () => {
  it('两侧间距相等时两侧都标记', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100]), box('b', [300, 0, 100, 100])]);
    // 活动对象 150~250，左缝 50、右缝 50
    const marks = detectSpacing({ index, box: rect([150, 0, 100, 100]) });
    const related = marks.filter(mark => mark.related);
    expect(related).toHaveLength(2);
    expect(related[0].gap).toBe(50);
    expect(related[1].gap).toBe(50);
    expect(related.map(mark => mark.axis)).toEqual(['x', 'x']);
  });

  it('两侧间距不等时不标记', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100]), box('b', [300, 0, 100, 100])]);
    // 活动对象 120~220，左缝 20、右缝 80
    const marks = detectSpacing({ index, box: rect([120, 0, 100, 100]) });
    expect(marks.filter(mark => mark.related)).toHaveLength(0);
  });

  it('容差内（差 0.5）仍判定为相等', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100]), box('b', [300.4, 0, 100, 100])]);
    // 活动对象 150~250：左缝 50、右缝 50.4，差 0.4 在容差内
    const marks = detectSpacing({ index, box: rect([150, 0, 100, 100]) });
    expect(marks.filter(mark => mark.related)).toHaveLength(2);
  });

  it('X 与 Y 不串组', () => {
    // 两个对象在垂直方向等距排列（y 方向），不应产生 x 方向的标记
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100]), box('b', [0, 300, 100, 100])]);
    const marks = detectSpacing({ index, box: rect([0, 150, 100, 100]) });
    expect(marks.every(mark => mark.axis === 'y')).toBe(true);
    expect(marks).toHaveLength(2);
  });

  it('间距过小（< 2）不标记', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100]), box('b', [202.5, 0, 100, 100])]);
    // 活动对象 101~200.5：左右各 1、2，均不满足最小显示阈值
    const marks = detectSpacing({ index, box: rect([101, 0, 99.5, 100]) });
    expect(marks).toHaveLength(0);
  });

  it('L2：页面上存在同宽的其它间距时也标出（related=false）', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 100]),
      box('b', [300, 0, 100, 100]),
      box('c', [0, 500, 100, 100]),
      box('d', [150, 500, 100, 100])
    ]);
    // c-d 之间同样是 50，应作为无关标记一并出现（d-b 之间也是 50，故共两条无关标记）
    const marks = detectSpacing({ index, box: rect([150, 0, 100, 100]) });
    const unrelated = marks.filter(mark => !mark.related);
    expect(unrelated.every(mark => mark.gap === 50)).toBe(true);
    // c 右边缘 100 → d 左边缘 150 这一段必须被标出来
    expect(unrelated.some(mark => mark.from === 100 && mark.to === 150)).toBe(true);
  });

  it('没有邻居时不产生标记', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100])]);
    const marks = detectSpacing({ index, box: rect([500, 0, 100, 100]) });
    expect(marks).toHaveLength(0);
  });

  it('标记数量不超过 6 段', () => {
    const nodes: NodeBox[] = [box('a', [0, 0, 100, 100]), box('b', [0, 240, 100, 100])];
    // 再堆 20 个纵向间隔同为 20 的对象，凑出远超上限的候选对数
    for (let i = 0; i < 20; i += 1) {
      nodes.push(box(`n${i}`, [0, 1000 + i * 30, 100, 10]));
    }
    const index = buildSpacingIndex(nodes);
    // 活动对象 120~220：左缝 20、右缝 20 相等 → L1 命中；纵向 21 组同宽间距 → L2 全部命中
    const marks = detectSpacing({ index, box: rect([0, 120, 100, 100]) });
    expect(marks.length).toBe(6);
    expect(marks.every(mark => mark.gap === 20)).toBe(true);
  });
});
