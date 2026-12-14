/**
 * 参考线引擎的单测
 *
 * 20260917-chenweihua
 * 这里守四件最容易写错的事：
 *   ① 同轴多线 —— 必须遍历完全部候选再分组，命中一条就 break 是 es-drager 的老毛病；
 *   ② 中心线优先于边缘对齐（文档 09 §2.5 优先级 1）；
 *   ③ 浮点距离相等只能按容差判定（GUIDE_EPSILON）；
 *   ④ 参考线要贯穿「被拖对象 + 所有参与者」的并集，少一个就画短。
 */

import { describe, expect, it } from 'vitest';
import type { GuideCandidate, Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { buildAlignIndex, findBestAlign, snapPositionsOf, solveAxis } from './align';

function box(id: string, area: [number, number, number, number]): NodeBox {
  const [left, top, width, height] = area;
  return { id, left, top, width, height };
}

function rect(area: [number, number, number, number]): Rect {
  const [left, top, width, height] = area;
  return { left, top, width, height };
}

/** 单个候选对象，直接给 xs/ys 便于制造「几乎相等」的浮点场景 */
function candidate(id: string, area: [number, number, number, number]): GuideCandidate {
  const [left, top, width, height] = area;
  return {
    id,
    xs: [left, left + width / 2, left + width],
    ys: [top, top + height / 2, top + height],
    box: { left, top, width, height }
  };
}

const VIEW = { width: 1200, height: 800 };

describe('core/align buildAlignIndex', () => {
  it('被拖对象自身不进候选集', () => {
    const index = buildAlignIndex({
      nodes: [box('a', [0, 0, 100, 100]), box('self', [200, 0, 100, 100])],
      draggingIds: ['self'],
      dragBox: rect([200, 0, 100, 100]),
      viewSize: VIEW
    });
    expect(index.map(item => item.id)).toEqual(['a']);
  });

  it('候选的六个坐标值包含左右中与上下中', () => {
    const [only] = buildAlignIndex({
      nodes: [box('a', [10, 20, 100, 50])],
      draggingIds: [],
      dragBox: rect([0, 0, 10, 10]),
      viewSize: VIEW
    });
    expect(only.xs).toEqual([10, 60, 110]);
    expect(only.ys).toEqual([20, 45, 70]);
  });

  it('负坐标下仍然正常分桶（不把 -1 与 0 混为一谈）', () => {
    const index = buildAlignIndex({
      nodes: [box('a', [-100, -100, 50, 50])],
      draggingIds: [],
      dragBox: rect([0, 0, 10, 10]),
      viewSize: VIEW
    });
    expect(index).toHaveLength(1);
    expect(index[0].xs).toEqual([-100, -75, -50]);
  });
});

describe('core/align solveAxis', () => {
  it('边缘对齐：返回把活动对象拉到候选边上的偏移', () => {
    // 活动盒故意做宽（宽 400），让它的中心 303 远离候选中心 150 ——
    // 否则同尺寸的两个盒子「左边对齐」与「中心对齐」距离恒等，会命中平局规则
    const result = solveAxis({
      axis: 'x',
      dragValues: [103, 303, 503],
      candidates: [candidate('a', [100, 0, 100, 100])],
      threshold: 6,
      dragBox: rect([103, 0, 400, 100])
    });
    // 活动左边 103，候选左边 100：应当左移 3，且按边缘处理
    expect(result.offset).toBeCloseTo(-3, 6);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].kind).toBe('edge');
    expect(result.lines[0].pos).toBe(100);
  });

  it('超出阈值不吸附', () => {
    const result = solveAxis({
      axis: 'x',
      dragValues: [120, 170, 220],
      candidates: [candidate('a', [100, 0, 100, 100])],
      threshold: 6,
      dragBox: rect([120, 0, 100, 100])
    });
    expect(result.offset).toBe(0);
    expect(result.lines).toEqual([]);
  });

  it('同轴多线：同一轴上多个候选同时参与', () => {
    const result = solveAxis({
      axis: 'x',
      dragValues: [103, 153, 203],
      candidates: [candidate('a', [100, 0, 100, 100]), candidate('b', [100, 400, 100, 100])],
      threshold: 6,
      dragBox: rect([103, 0, 100, 100])
    });
    // 两个候选左边都在 100，距离同为 3 → 一条线，但参与者有两个
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].participants.sort()).toEqual(['a', 'b']);
  });

  it('同轴多线：两个候选的中心落在不同位置 → 两条线同时保留', () => {
    const result = solveAxis({
      axis: 'x',
      dragValues: [103, 153, 203],
      // a 中心 150 距活动中心 3；b 中心 156 距活动中心 3 —— 同距不同位，两条都要画
      candidates: [candidate('a', [100, 0, 100, 100]), candidate('b', [106, 0, 100, 100])],
      threshold: 6,
      dragBox: rect([103, 0, 100, 100])
    });
    expect(result.lines.map(line => line.pos).sort((a, b) => a - b)).toEqual([150, 156]);
  });

  it('中心线优先于边缘对齐', () => {
    // 活动左边 103（离候选左边 100 差 3），活动中心 153（离候选中心 150 差 3）
    // 两者距离相同，按文档 09 §2.5 中心线应当胜出
    const result = solveAxis({
      axis: 'x',
      dragValues: [103, 153, 203],
      candidates: [candidate('a', [100, 0, 100, 100])],
      threshold: 6,
      dragBox: rect([103, 0, 100, 100])
    });
    expect(result.lines[0].kind).toBe('center');
    expect(result.lines[0].pos).toBe(150);
  });

  it('参考线贯穿 被拖对象 + 所有参与者 的并集范围', () => {
    const result = solveAxis({
      axis: 'x',
      dragValues: [103, 153, 203],
      candidates: [candidate('a', [100, 500, 100, 100])],
      threshold: 6,
      dragBox: rect([103, 0, 100, 100])
    });
    // 活动对象跨 y 0~100，候选 a 跨 y 500~600 → 竖线应当覆盖 0~600
    expect(result.lines[0].from).toBe(0);
    expect(result.lines[0].to).toBe(600);
  });

  it('浮点距离按容差判定相等（差 0.005 仍算同距）', () => {
    const result = solveAxis({
      axis: 'x',
      dragValues: [103, 153, 203],
      candidates: [
        candidate('a', [100, 900, 100, 100]), // 中心 150，距活动中心 3.000
        candidate('b', [106.005, 900, 100, 100]) // 中心 156.005，距活动中心 3.005
      ],
      threshold: 6,
      dragBox: rect([103, 0, 100, 100])
    });
    // 严格相等判定会把 b 丢掉，只剩一条线 —— 这正是 es-drager 只画一条的根因
    expect(result.lines.map(line => line.pos).sort((a, b) => a - b)).toEqual([150, 156.005]);
  });

  it('交叉配对不再吸附：只有「中心贴候选边」对齐时不出线（20261214-chenweihua）', () => {
    // 活动盒宽 200 → 三条线 100 / 200 / 300；候选宽 80 → 三条线 120 / 160 / 200。
    // 唯一对得上的是「活动中心 200 ↔ 候选末边 200」（交叉配对），同类配对最近也有 20。
    const result = solveAxis({
      axis: 'x',
      dragValues: [100, 200, 300],
      candidates: [candidate('a', [120, 0, 80, 100])],
      threshold: 6,
      dragBox: rect([100, 0, 200, 100])
    });
    expect(result.offset).toBe(0);
    expect(result.lines).toEqual([]);
  });

  it('同类配对照常吸附：边缘对边缘、中心对中心（20261214-chenweihua）', () => {
    const edge = solveAxis({
      axis: 'x',
      dragValues: [103, 203, 303],
      candidates: [candidate('a', [100, 0, 80, 100])], // 120/160/200 都离边缘远，只有左边 100 近
      threshold: 6,
      dragBox: rect([103, 0, 200, 100])
    });
    expect(edge.offset).toBeCloseTo(-3, 6);
    expect(edge.lines[0].kind).toBe('edge');

    const center = solveAxis({
      axis: 'x',
      dragValues: [103, 203, 303],
      candidates: [candidate('a', [156, 0, 100, 100])], // 候选中心 206，距活动中心 203 差 3
      threshold: 6,
      dragBox: rect([103, 0, 200, 100])
    });
    expect(center.offset).toBeCloseTo(3, 6);
    expect(center.lines[0].kind).toBe('center');
  });
});

describe('core/align snapPositionsOf', () => {
  it('只含同类配对落点，升序去重', () => {
    // 候选 xs = [100, 150, 200]，活动盒宽 200
    // 边缘：(0,0)=100 (0,2)=200 (2,0)=100-200=-100 (2,2)=200-200=0；中心：(1,1)=150-100=50
    expect(snapPositionsOf([candidate('a', [100, 0, 100, 100])], rect([0, 0, 200, 100]), 'x')).toEqual([
      -100, 0, 50, 100, 200
    ]);
  });

  it('异轴 Infinity 不进落点（页面参考线只在同轴贡献）', () => {
    const guide: GuideCandidate = {
      id: 'g',
      xs: [200, 200, 200],
      ys: [Infinity, Infinity, Infinity],
      box: rect([200, 0, 0, 100])
    };
    expect(snapPositionsOf([guide], rect([0, 0, 100, 100]), 'y')).toEqual([]);
    expect(snapPositionsOf([guide], rect([0, 0, 100, 100]), 'x')).toEqual([100, 150, 200]);
  });

  it('没有候选时返回空数组', () => {
    expect(snapPositionsOf([], rect([0, 0, 100, 100]), 'x')).toEqual([]);
  });
});

describe('core/align findBestAlign', () => {
  it('双轴各自求偏，互不串扰', () => {
    const result = findBestAlign({
      box: rect([103, 203, 100, 100]),
      index: [candidate('a', [100, 200, 100, 100])],
      threshold: 6
    });
    expect(result.dx).toBeCloseTo(-3, 6);
    expect(result.dy).toBeCloseTo(-3, 6);
    // 一条竖线 + 一条横线
    expect(result.lines.map(line => line.axis).sort()).toEqual(['x', 'y']);
  });

  it('超出阈值的轴不吸附（y 差 8 > 阈值 6）', () => {
    const result = findBestAlign({
      box: rect([103, 208, 100, 100]),
      index: [candidate('a', [100, 200, 100, 100])],
      threshold: 6
    });
    expect(result.dx).toBeCloseTo(-3, 6);
    expect(result.dy).toBe(0);
    expect(result.lines.map(line => line.axis)).toEqual(['x']);
  });

  it('异边对齐：活动左边对候选右边也成立', () => {
    const result = findBestAlign({
      box: rect([103, 0, 100, 100]),
      // 候选右边 = 100，正好落在活动左边 103 的容差内
      index: [candidate('a', [0, 0, 100, 100])],
      threshold: 6
    });
    expect(result.dx).toBeCloseTo(-3, 6);
  });

  it('没有候选时返回零位移', () => {
    const result = findBestAlign({ box: rect([0, 0, 100, 100]), index: [], threshold: 6 });
    expect(result.dx).toBe(0);
    expect(result.dy).toBe(0);
    expect(result.lines).toEqual([]);
  });
});
