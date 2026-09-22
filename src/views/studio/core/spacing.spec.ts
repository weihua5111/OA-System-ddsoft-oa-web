/**
 * 等间距检测的单测
 *
 * 20260917-chenweihua
 * 这里守四件事：① 被拖对象只量相邻缝，隔着第三个不算；
 * ② X/Y 各自只量本方向的相邻缝；③ 取整后横竖合计出现至少两次的缝宽共用颜色键，画布上所有同宽相邻缝都上色；
 * ④ 不在同一行不标水平间距。靠近已有同宽时，活动缝贴到那个整数缝宽。
 */

import { describe, expect, it } from 'vitest';
import type { GapMark, Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import {
  buildSpacingIndex,
  detectSpacing,
  gapInView,
  listEqualGaps,
  resolveMoveSpacing,
  sameStaticGaps,
  snapEqualSpacing
} from './spacing';

function box(id: string, area: [number, number, number, number], groupId?: string): NodeBox {
  const [left, top, width, height] = area;
  return { id, left, top, width, height, groupId: groupId ?? null };
}

function rect(area: [number, number, number, number]): Rect {
  const [left, top, width, height] = area;
  return { left, top, width, height };
}

describe('core/spacing buildSpacingIndex', () => {
  it('按左边缘、上边缘排序', () => {
    const index = buildSpacingIndex([box('b', [200, 40, 100, 100]), box('a', [0, 0, 100, 100])]);
    expect(index.xs.map(node => node.id)).toEqual(['a', 'b']);
    expect(index.ys.map(node => node.id)).toEqual(['a', 'b']);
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
    expect(related.every(mark => mark.equal === 50)).toBe(true);
  });

  it('两侧间距不等时仍标出各自的缝', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100]), box('b', [300, 0, 100, 100])]);
    // 活动对象 120~220，左缝 20、右缝 80
    const marks = detectSpacing({ index, box: rect([120, 0, 100, 100]) });
    const related = marks.filter(mark => mark.related);
    expect(related.map(mark => mark.gap).sort((a, b) => a - b)).toEqual([20, 80]);
  });

  it('不在同一行时不标水平间距', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 40])]);
    const marks = detectSpacing({ index, box: rect([140, 200, 100, 40]) });
    expect(marks.filter(mark => mark.axis === 'x')).toHaveLength(0);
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
    // 活动对象 101~201：左缝 1、右缝 1.5，都低于最小显示阈值
    const marks = detectSpacing({ index, box: rect([101, 0, 100, 100]) });
    expect(marks).toHaveLength(0);
  });

  it('隔着第三个对象时不标更远的缝', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 100]),
      box('b', [220, 0, 100, 100]),
      box('c', [700, 0, 100, 100])
    ]);
    // 活动对象在 a、b 之间：只标到 a 和到 b，不标到 c
    const marks = detectSpacing({ index, box: rect([140, 0, 40, 100]) });
    expect(marks).toHaveLength(2);
    expect(marks.map(mark => mark.gap).sort((a, b) => a - b)).toEqual([40, 40]);
    expect(marks.every(mark => mark.to <= 220 || mark.from >= 180)).toBe(true);
  });

  it('别处同宽的相邻缝用同一个颜色键', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 100]),
      box('b', [300, 0, 100, 100]),
      box('c', [0, 500, 100, 100]),
      box('d', [150, 500, 100, 100])
    ]);
    // 活动对象左右都是 50，c-d 也是 50。正下方 400 与 a-c 的 400 同色
    const marks = detectSpacing({ index, box: rect([150, 0, 100, 100]) });
    const same = marks.filter(mark => mark.equal === 50);
    expect(same.filter(mark => mark.related && mark.axis === 'x')).toHaveLength(2);
    expect(same.some(mark => !mark.related && mark.from === 100 && mark.to === 150)).toBe(true);
    // 正下方到 d 是 400，a 到 c 也是 400，这两条垂直缝同色
    expect(marks.some(mark => mark.equal === 400 && mark.related && mark.axis === 'y')).toBe(true);
    expect(marks.some(mark => mark.equal === 400 && !mark.related && mark.from === 100 && mark.to === 500)).toBe(true);
  });

  it('只有一侧与别处同宽时，这一侧和别处一起上色', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 100]),
      box('b', [400, 0, 100, 100]),
      box('c', [0, 300, 80, 40]),
      box('d', [100, 300, 80, 40])
    ]);
    // 左缝 20 与 c-d 的 20 同色。右缝 180 没有第二段。下沿 200 与 a-c 同色
    const marks = detectSpacing({ index, box: rect([120, 0, 100, 100]) });
    const colored = marks.filter(mark => mark.equal === 20);
    expect(colored.some(mark => mark.related && mark.gap === 20)).toBe(true);
    expect(colored.some(mark => !mark.related && mark.from === 80 && mark.to === 100)).toBe(true);
    expect(marks.find(mark => mark.gap === 180)?.equal).toBeUndefined();
    // 下沿到 d 是 200，a 到 c 也是 200
    expect(marks.some(mark => mark.equal === 200 && mark.axis === 'y')).toBe(true);
  });

  it('水平同宽与垂直同宽用不同颜色键', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 100]),
      box('b', [300, 0, 100, 100]),
      box('e', [150, 180, 100, 40]),
      box('below', [150, 300, 100, 40]),
      box('c', [0, 400, 100, 40]),
      box('d', [150, 400, 100, 40])
    ]);
    // 左右都是 50，c-d 也是 50。下沿到 e 是 80，e 到 below 也是 80
    const marks = detectSpacing({ index, box: rect([150, 0, 100, 100]) });
    expect(marks.filter(mark => mark.equal === 50).every(mark => mark.axis === 'x')).toBe(true);
    expect(marks.filter(mark => mark.equal === 50).length).toBeGreaterThanOrEqual(2);
    expect(marks.some(mark => mark.equal === 80 && mark.related && mark.axis === 'y')).toBe(true);
    expect(marks.some(mark => mark.equal === 80 && !mark.related && mark.from === 220 && mark.to === 300)).toBe(true);
  });

  it('只有一侧邻居时也标出这一侧的缝', () => {
    const index = buildSpacingIndex([box('a', [0, 0, 100, 100])]);
    const marks = detectSpacing({ index, box: rect([500, 0, 100, 100]) });
    expect(marks).toHaveLength(1);
    expect(marks[0].gap).toBe(400);
    expect(marks[0].axis).toBe('x');
  });

  it('画布上所有同宽相邻缝都上色，不因离得远或数量多而丢掉', () => {
    const nodes: NodeBox[] = [box('a', [0, 0, 100, 100]), box('b', [0, 240, 100, 100])];
    for (let i = 0; i < 40; i += 1) {
      nodes.push(box(`n${i}`, [0, 1000 + i * 30, 100, 10]));
    }
    const index = buildSpacingIndex(nodes);
    // 活动对象上下缝都是 20。远处 39 段同宽全部保留
    const marks = detectSpacing({ index, box: rect([0, 120, 100, 100]) });
    const same = marks.filter(mark => mark.equal === 20);
    expect(same.filter(mark => mark.related)).toHaveLength(2);
    expect(same.filter(mark => !mark.related)).toHaveLength(39);
  });

  it('活动缝不是这个宽度时，远处的同宽缝仍然显示', () => {
    const index = buildSpacingIndex([
      box('near', [0, 0, 100, 40]),
      box('a', [0, 400, 40, 40]),
      box('b', [140, 400, 40, 40]),
      box('c', [0, 600, 40, 40]),
      box('d', [140, 600, 40, 40])
    ]);
    const marks = detectSpacing({ index, box: rect([180, 0, 40, 40]) });
    expect(marks.some(mark => mark.related && mark.gap === 80)).toBe(true);
    expect(marks.filter(mark => !mark.related && mark.equal === 100 && mark.axis === 'x')).toHaveLength(2);
    expect(listEqualGaps(index).filter(mark => mark.equal === 100)).toHaveLength(2);
  });

  it('上下同宽和左右同宽都进选中列表', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 40, 40]),
      box('b', [140, 0, 40, 40]),
      box('c', [0, 200, 40, 40]),
      box('d', [140, 200, 40, 40]),
      box('e', [400, 0, 40, 40]),
      box('f', [400, 140, 40, 40]),
      box('g', [500, 0, 40, 40]),
      box('h', [500, 140, 40, 40])
    ]);
    const marks = listEqualGaps(index);
    expect(marks.filter(mark => mark.axis === 'x' && mark.equal === 100).length).toBeGreaterThanOrEqual(2);
    expect(marks.filter(mark => mark.axis === 'y' && mark.equal === 100).length).toBeGreaterThanOrEqual(2);
  });

  it('活动缝靠近已有同宽时贴到那个整数', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 40]),
      box('b', [200, 0, 100, 40]),
      box('c', [0, 200, 40, 40]),
      box('d', [140, 200, 40, 40])
    ]);
    // b 右边缘 300。左边缝 98、99、101、102 都贴到 100；107 超出 6px 阈值
    const cases: Array<[number, number]> = [
      [398, 2],
      [399, 1],
      [401, -1],
      [402, -2]
    ];
    for (const [left, dx] of cases) {
      const delta = snapEqualSpacing({ index, box: rect([left, 0, 100, 40]), threshold: 6 });
      expect(delta.dx).toBe(dx);
      expect(delta.dy).toBe(0);
    }
    expect(snapEqualSpacing({ index, box: rect([407, 0, 100, 40]), threshold: 6 }).dx).toBe(0);
  });

  it('移动帧没吸上时复用邻居扫描，吸上后标签是吸稳的缝宽', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 40]),
      box('b', [200, 0, 100, 40]),
      box('c', [0, 200, 40, 40]),
      box('d', [140, 200, 40, 40])
    ]);
    const idle = resolveMoveSpacing({ index, box: rect([320, 0, 100, 40]), threshold: 6 });
    expect(idle.dx).toBe(0);
    // 同行到 b 的缝是 20（对角邻居不再出活动缝）
    expect(idle.gaps.some(mark => mark.related && mark.axis === 'x' && mark.gap === 20)).toBe(true);

    const pulled = resolveMoveSpacing({ index, box: rect([398, 0, 100, 40]), threshold: 6 });
    expect(pulled.dx).toBe(2);
    expect(pulled.gaps.some(mark => mark.related && mark.axis === 'x' && mark.gap === 100)).toBe(true);
  });

  it('右边和下边的缝靠近同宽时按拉开缝的方向修正', () => {
    const horizontal = buildSpacingIndex([
      box('right', [400, 0, 100, 40]),
      box('p1', [0, 200, 40, 40]),
      box('p2', [140, 200, 40, 40]),
      box('p3', [0, 280, 40, 40]),
      box('p4', [140, 280, 40, 40])
    ]);
    // 右边缘 302，邻居 400，缝 98，往左 2 才变成 100
    expect(snapEqualSpacing({ index: horizontal, box: rect([202, 0, 100, 40]), threshold: 6 }).dx).toBe(-2);

    const vertical = buildSpacingIndex([
      box('below', [0, 400, 40, 100]),
      box('v1', [200, 0, 40, 40]),
      box('v2', [200, 140, 40, 40]),
      box('v3', [280, 0, 40, 40]),
      box('v4', [280, 140, 40, 40])
    ]);
    // 底边 298，邻居 400，缝 102，往下 2 才变成 100
    expect(snapEqualSpacing({ index: vertical, box: rect([0, 198, 40, 100]), threshold: 6 }).dy).toBe(2);
  });

  it('盖在内部的对象不挡住外侧相邻缝', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 200, 40]),
      box('in', [20, 0, 30, 40]),
      box('c', [250, 0, 40, 40]),
      box('a2', [0, 100, 200, 40]),
      box('in2', [20, 100, 30, 40]),
      box('c2', [250, 100, 40, 40])
    ]);
    const marks = listEqualGaps(index).filter(mark => mark.equal === 50 && mark.from === 200 && mark.to === 250);
    expect(marks).toHaveLength(2);
  });

  it('两个同宽目标一样近时不吸', () => {
    const index = buildSpacingIndex([
      box('near', [0, 0, 100, 20]),
      box('a', [0, 80, 40, 20]),
      box('b', [56, 80, 40, 20]),
      box('c', [0, 120, 40, 20]),
      box('d', [56, 120, 40, 20]),
      box('e', [0, 160, 40, 20]),
      box('f', [64, 160, 40, 20]),
      box('g', [0, 200, 40, 20]),
      box('h', [64, 200, 40, 20])
    ]);
    // 缝 20，离 16 和 24 都是 4
    expect(snapEqualSpacing({ index, box: rect([120, 0, 40, 20]), threshold: 6 }).dx).toBe(0);
  });

  it('左右两边抢相反的修正且幅度相同则不吸', () => {
    const index = buildSpacingIndex([
      box('leftN', [0, 0, 100, 40]),
      box('rightN', [396, 0, 40, 40]),
      box('e1', [0, 200, 40, 40]),
      box('e2', [140, 200, 40, 40]),
      box('e3', [0, 280, 40, 40]),
      box('e4', [140, 280, 40, 40])
    ]);
    // 左缝 98 想往右 2，右缝 98 想往左 2
    expect(snapEqualSpacing({ index, box: rect([198, 0, 100, 40]), threshold: 6 }).dx).toBe(0);
  });

  it('只重叠下半段时仍标到相邻的那张，同宽缝一起上色', () => {
    const index = buildSpacingIndex([box('left', [0, 0, 160, 160]), box('mid', [240, 0, 160, 160])]);
    // 活动对象顶边落在便签垂直中线（80），左右缝都是 80：标中间那张，并把左边那条同宽缝染上
    const marks = detectSpacing({ index, box: rect([480, 80, 120, 80]) });
    const horizontal = marks.filter(mark => mark.axis === 'x' && mark.related);
    expect(horizontal).toHaveLength(1);
    expect(horizontal[0].from).toBe(400);
    expect(horizontal[0].to).toBe(480);
    expect(horizontal[0].equal).toBe(80);
    expect(marks.some(mark => !mark.related && mark.equal === 80 && mark.from === 160 && mark.to === 240)).toBe(true);
  });

  it('高度为 0 时对不上同一行，不标水平间距', () => {
    const index = buildSpacingIndex([box('mid', [240, 0, 160, 160])]);
    const marks = detectSpacing({ index, box: { left: 480, top: 80, width: 120, height: 0 } });
    expect(marks.filter(mark => mark.axis === 'x')).toHaveLength(0);
  });

  it('同一行拖最右边时，间距从中间那张量起', () => {
    const index = buildSpacingIndex([box('left', [0, 0, 160, 160]), box('mid', [240, 0, 160, 160])]);
    // 被拖的是最右边那张，不在索引里。左缝从中间那张的右边缘 400 量起
    const marks = detectSpacing({ index, box: rect([720, 0, 160, 160]) });
    const horizontal = marks.filter(mark => mark.axis === 'x');
    expect(horizontal).toHaveLength(1);
    expect(horizontal[0].from).toBe(400);
    expect(horizontal[0].to).toBe(720);
  });

  it('中间盒子挡住缝时，不退回到最左边', () => {
    const index = buildSpacingIndex([box('left', [0, 0, 160, 160]), box('mid', [240, 0, 500, 160])]);
    // 中间盒子右边缘 740，已经伸进活动对象（left 720），不能再去量最左边
    const marks = detectSpacing({ index, box: rect([720, 0, 160, 160]) });
    expect(marks.filter(mark => mark.axis === 'x')).toHaveLength(0);
  });

  it('上下边贴齐、左右错开时仍标水平间距', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 80, 80]),
      box('b', [246, 80, 80, 80]),
      box('c', [492, 0, 160, 80])
    ]);
    // a 底边贴着 b 顶边，b 顶边贴着 c 底边。两条水平缝都是 166，一起上色
    const marks = listEqualGaps(index).filter(mark => mark.axis === 'x' && mark.equal === 166);
    expect(marks.map(mark => mark.from).sort((p, q) => p - q)).toEqual([80, 326]);
    expect(marks.every(mark => mark.to - mark.from === 166)).toBe(true);
  });

  it('对角相邻且夹缝为空时，水平间距也进同距', () => {
    // 上右矩形与左便签错开一行，水平空档 79；与中间齐左边的同行缝共用 from-to，只画一条
    const index = buildSpacingIndex([
      box('left', [0, 100, 80, 80]),
      box('top', [159, 0, 200, 80]),
      box('mid', [159, 159, 80, 80]),
      box('right', [318, 159, 80, 80])
    ]);
    const marks = listEqualGaps(index).filter(mark => mark.equal === 79);
    expect(marks.some(mark => mark.axis === 'x' && mark.from === 80 && mark.to === 159)).toBe(true);
    expect(marks.filter(mark => mark.axis === 'x' && mark.from === 80 && mark.to === 159)).toHaveLength(1);
    expect(marks.filter(mark => mark.axis === 'x').length).toBeGreaterThanOrEqual(2);
    expect(marks.some(mark => mark.axis === 'y' && mark.from === 80 && mark.to === 159)).toBe(true);
  });

  it('同行已有同距时，齐边的对角不再重复画一条', () => {
    // 左列上下齐边；上张与右边同行 398。下张对角到同一右边对象不再第二遍
    const index = buildSpacingIndex([
      box('midL', [0, 0, 100, 80]),
      box('lowL', [0, 199, 100, 80]),
      box('right', [498, 0, 80, 80]),
      box('p1', [0, 400, 40, 40]),
      box('p2', [438, 400, 40, 40])
    ]);
    const marks = listEqualGaps(index).filter(mark => mark.axis === 'x' && mark.equal === 398);
    expect(marks).toHaveLength(2);
    expect(marks.every(mark => mark.from === 100 || mark.from === 40)).toBe(true);
    expect(marks.some(mark => mark.from === 100 && mark.to === 498)).toBe(true);
    expect(marks.some(mark => mark.from === 100 && mark.to === 498 && mark.band != null && mark.band >= 199)).toBe(
      false
    );
  });

  it('齐边对象被挡住时，上面错开的 170 仍进同距', () => {
    // 上排白块与粉色错开一行 170；中排左块齐边但被中间挡住，不能误杀上排对角缝
    const index = buildSpacingIndex([
      box('whiteTop', [250, 0, 80, 60]),
      box('pink', [500, 100, 200, 80]),
      box('midL', [0, 100, 330, 80]),
      box('center', [400, 100, 80, 80]),
      box('a', [0, 300, 40, 40]),
      box('b', [210, 300, 40, 40])
    ]);
    const marks = listEqualGaps(index).filter(mark => mark.equal === 170);
    expect(marks.some(mark => mark.axis === 'x' && mark.from === 330 && mark.to === 500)).toBe(true);
  });

  it('同行已有 from-to 时，对角不再画悬空的同距', () => {
    const index = buildSpacingIndex([
      box('midL', [0, 100, 100, 80]),
      box('midR', [270, 100, 100, 80]),
      box('topL', [0, 0, 100, 40]),
      box('botL', [0, 250, 100, 40]),
      box('a', [0, 400, 40, 40]),
      box('b', [210, 400, 40, 40])
    ]);
    // 中间同行 170；上下齐边对角到 midR 不再各画一条悬空 170
    const marks = listEqualGaps(index).filter(mark => mark.axis === 'x' && mark.equal === 170);
    expect(marks.filter(mark => mark.from === 100 && mark.to === 270)).toHaveLength(1);
  });

  it('横竖间距相同就用同一个颜色', () => {
    const index = buildSpacingIndex([
      box('y1', [0, 0, 80, 80]),
      box('y2', [246, 0, 80, 80]),
      box('brown', [492, 0, 160, 40]),
      box('white', [246, 246, 120, 40])
    ]);
    // 两条水平缝和垂直缝都是 166；对角贴邻也会带上同宽垂直缝
    const marks = listEqualGaps(index).filter(mark => mark.equal === 166);
    expect(marks.filter(mark => mark.axis === 'x')).toHaveLength(2);
    expect(marks.filter(mark => mark.axis === 'y').length).toBeGreaterThanOrEqual(1);

    const dragging = buildSpacingIndex([
      box('y1', [0, 0, 80, 80]),
      box('y2', [246, 0, 80, 80]),
      box('brown', [492, 0, 160, 40])
    ]);
    const live = detectSpacing({ index: dragging, box: rect([246, 246, 120, 40]) });
    expect(live.find(mark => mark.related && mark.axis === 'y' && mark.gap === 166)?.equal).toBe(166);
  });

  it('水平缝与垂直缝同宽时一起上色', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 40]),
      box('c', [500, 0, 40, 40]),
      box('d', [500, 140, 40, 40]),
      box('e', [0, 300, 40, 40]),
      box('f', [0, 440, 40, 40])
    ]);
    // 左边缝 100。c-d、e-f 的垂直缝也是 100，水平缝染上同一个颜色
    const marks = detectSpacing({ index, box: rect([200, 0, 100, 40]) });
    expect(marks.find(mark => mark.axis === 'x' && mark.gap === 100)?.equal).toBe(100);
    expect(marks.filter(mark => mark.axis === 'y' && mark.equal === 100)).toHaveLength(2);
  });

  it('同组相邻不标间距，组内缝也不给外面配色', () => {
    const blocked = buildSpacingIndex([box('sib', [200, 0, 100, 100], 'g1'), box('out', [500, 0, 100, 100])]);
    const dragging = detectSpacing({ index: blocked, box: rect([0, 0, 100, 100]), groupId: 'g1' });
    expect(dragging.filter(mark => mark.axis === 'x')).toHaveLength(0);

    const colored = buildSpacingIndex([
      box('sibA', [0, 200, 40, 40], 'g1'),
      box('sibB', [80, 200, 40, 40], 'g1'),
      box('left', [0, 0, 40, 40])
    ]);
    const marks = detectSpacing({ index: colored, box: rect([80, 0, 40, 40]) });
    expect(marks.find(mark => mark.gap === 40)?.equal).toBeUndefined();
  });

  it('右侧两层重叠邻居只标更近的一条', () => {
    const index = buildSpacingIndex([
      box('near', [200, 40, 100, 80]),
      box('far', [400, 40, 100, 80]),
      box('alsoNear', [200, 100, 100, 40])
    ]);
    // near 与 alsoNear 缝宽同为 100；只出一条（同距侧只取最近，同宽任取其一）
    const marks = detectSpacing({ index, box: rect([0, 40, 100, 120]) });
    const right = marks.filter(mark => mark.related && mark.axis === 'x' && mark.from === 100);
    expect(right).toHaveLength(1);
    expect(right[0].gap).toBe(100);
    expect(right[0].to).toBe(200);
  });

  it('上下左右各最近且必须轴重叠', () => {
    const index = buildSpacingIndex([
      box('L', [0, 100, 40, 40]),
      box('R', [200, 100, 40, 40]),
      box('T', [100, 0, 40, 40]),
      box('B', [100, 200, 40, 40]),
      box('diag', [200, 0, 40, 40])
    ]);
    const marks = detectSpacing({ index, box: rect([100, 100, 40, 40]) });
    const related = marks.filter(mark => mark.related);
    expect(related).toHaveLength(4);
    expect(related.some(mark => mark.axis === 'x' && mark.gap === 60 && mark.to === 100)).toBe(true);
    expect(related.some(mark => mark.axis === 'x' && mark.gap === 60 && mark.from === 140)).toBe(true);
    expect(related.some(mark => mark.axis === 'y' && mark.gap === 60 && mark.to === 100)).toBe(true);
    expect(related.some(mark => mark.axis === 'y' && mark.gap === 60 && mark.from === 140)).toBe(true);
  });

  it('右侧错开无垂直重叠的对角邻居不标水平缝', () => {
    const index = buildSpacingIndex([box('up', [300, 0, 100, 60]), box('down', [300, 200, 100, 60])]);
    // 活动对象与两者都不重叠 → 不出线
    const marks = detectSpacing({ index, box: rect([0, 80, 100, 60]) });
    const right = marks.filter(mark => mark.related && mark.axis === 'x' && mark.from === 100);
    expect(right).toHaveLength(0);
  });
});

describe('core/spacing gapInView', () => {
  const view = { left: 0, top: 0, right: 800, bottom: 600 };

  it('视口内的缝要画', () => {
    expect(gapInView({ axis: 'x', from: 100, to: 200, cross: 40, gap: 100, related: false }, view)).toBe(true);
  });

  it('视口外的缝不画', () => {
    expect(gapInView({ axis: 'x', from: 2000, to: 2200, cross: 40, gap: 200, related: false }, view)).toBe(false);
    expect(gapInView({ axis: 'y', from: 10, to: 80, cross: 900, gap: 70, related: false }, view)).toBe(false);
  });

  it('静态同距几何没变才可复用上一帧', () => {
    const mark = { axis: 'x' as const, from: 0, to: 100, cross: 20, gap: 100, related: false, equal: 100 };
    expect(sameStaticGaps([mark], [{ ...mark }])).toBe(true);
    expect(sameStaticGaps([mark], [{ ...mark, from: 8 }])).toBe(false);
  });
});

describe('core/spacing excludeIds', () => {
  /** 索引改按整页候选全量建（含被拖的），查询时按 id 排除——这里守的就是「排除后等价于旧口径」 */
  const pool = [
    box('self', [150, 0, 100, 100]),
    box('a', [0, 0, 100, 100]),
    box('b', [340, 0, 100, 100]),
    box('c', [0, 120, 100, 100])
  ];
  const active = rect([150, 0, 100, 100]);

  /** 逐字段拼串后排序：只比内容，不比输出顺序 */
  const canon = (marks: GapMark[]) =>
    marks
      .map(mark => [mark.axis, mark.from, mark.to, mark.cross, mark.gap, mark.related, mark.equal ?? ''].join('|'))
      .sort()
      .join('\n');

  it('排除自己后，与「池里根本不放自己」逐条一致', () => {
    const full = detectSpacing({
      index: buildSpacingIndex(pool),
      box: active,
      excludeIds: new Set(['self'])
    });
    const legacy = detectSpacing({
      index: buildSpacingIndex(pool.filter(node => node.id !== 'self')),
      box: active
    });

    expect(canon(full)).toEqual(canon(legacy));
    expect(canon(full).split('\n').length).toBeGreaterThan(0);
  });

  it('不排除就会把自己当邻居，结果必然与排除后不同', () => {
    const index = buildSpacingIndex(pool);
    const raw = detectSpacing({ index, box: active });
    const kept = detectSpacing({ index, box: active, excludeIds: new Set(['self']) });

    expect(canon(raw)).not.toEqual(canon(kept));
  });

  it('排除对象不当挡路者：被它压住的右缝照常量出来', () => {
    // 池里那份 self 与活动对象完全重合，不排除就会被当成夹在中间的东西
    const withSelf = [box('a', [0, 0, 100, 100]), box('self', [150, 0, 100, 100]), box('b', [340, 0, 100, 100])];
    const index = buildSpacingIndex(withSelf);
    const marks = detectSpacing({ index, box: active, excludeIds: new Set(['self']) });
    const right = marks.filter(mark => mark.related && mark.axis === 'x' && mark.from === 250);

    expect(right).toHaveLength(1);
    expect(right[0].gap).toBe(90);
  });
});
