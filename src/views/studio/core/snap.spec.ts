/**
 * 吸附决议层的单测
 *
 * 20260917-chenweihua
 * 这里守三件容易改坏的事：① 网格与参考线互斥（开着网格还出参考线会造成视觉矛盾）；
 * ② 阈值必须随 zoom 换算（不换算是「缩小后吸不住」的根因）；
 * ③ 等间距只给标记、不改位移（真做成吸附会让对象被莫名拉走）。
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import type { NodeBox, ViewState } from '../types/schema';
import { buildAlignIndex } from './align';
import { createGuide, guidesToAlignCandidates } from './guides';
import { buildSpacingIndex } from './spacing';
import { inferResizeSide, resolveResizeSnap, resolveSnap } from './snap';

function box(id: string, area: [number, number, number, number]): NodeBox {
  const [left, top, width, height] = area;
  return { id, left, top, width, height };
}

function rect(area: [number, number, number, number]): Rect {
  const [left, top, width, height] = area;
  return { left, top, width, height };
}

const VIEW: ViewState = { x: 0, y: 0, zoom: 1 };

function makeOptions(overrides: Partial<Parameters<typeof resolveSnap>[0]> = {}) {
  const nodes = [box('a', [100, 100, 100, 100])];
  return {
    box: rect([104, 104, 100, 100]),
    alignIndex: buildAlignIndex({
      nodes,
      draggingIds: [],
      dragBox: rect([104, 104, 100, 100]),
      viewSize: { width: 1200, height: 800 }
    }),
    spacingIndex: null,
    view: VIEW,
    guideEnabled: true,
    gridEnabled: false,
    gridSize: 10,
    ...overrides
  };
}

describe('core/snap resolveSnap', () => {
  it('参考线模式：产生位移修正与参考线', () => {
    const decision = resolveSnap(makeOptions());
    expect(decision.dx).toBeCloseTo(-4, 6);
    expect(decision.dy).toBeCloseTo(-4, 6);
    expect(decision.lines.length).toBeGreaterThan(0);
  });

  it('网格模式：只贴格，不出参考线', () => {
    const decision = resolveSnap(makeOptions({ gridEnabled: true, gridSize: 10 }));
    // left 104 → 最近格线 100；top 同理
    expect(decision.dx).toBe(-4);
    expect(decision.dy).toBe(-4);
    expect(decision.lines).toEqual([]);
    expect(decision.gaps).toEqual([]);
  });

  it('两个开关都关：零修正', () => {
    const decision = resolveSnap(makeOptions({ guideEnabled: false, gridEnabled: false }));
    expect(decision.dx).toBe(0);
    expect(decision.dy).toBe(0);
    expect(decision.lines).toEqual([]);
  });

  it('阈值随 zoom 换算：放大一倍后同样的距离不再吸附', () => {
    // 距离 4 在 zoom=1（阈值 6）时吸附；zoom=2 时阈值变成 3，4 超出阈值 → 不吸
    const near = resolveSnap(makeOptions({ view: { x: 0, y: 0, zoom: 1 } }));
    const far = resolveSnap(makeOptions({ view: { x: 0, y: 0, zoom: 2 } }));
    expect(near.dx).toBeCloseTo(-4, 6);
    expect(far.dx).toBe(0);
    expect(far.lines).toEqual([]);
  });

  it('等间距只出标记，不产生位移修正', () => {
    const nodes = [box('a', [0, 0, 100, 100]), box('b', [300, 0, 100, 100])];
    const decision = resolveSnap(
      makeOptions({
        alignIndex: buildAlignIndex({
          nodes,
          draggingIds: [],
          dragBox: rect([150, 0, 100, 100]),
          viewSize: { width: 1200, height: 800 }
        }),
        spacingIndex: buildSpacingIndex(nodes),
        box: rect([150, 0, 100, 100])
      })
    );
    expect(decision.gaps.filter(gap => gap.related)).toHaveLength(2);
    // 等间距是提示而非吸附：位移只可能来自参考线，这里没有候选对齐 → 必须为 0
    expect(decision.dx).toBe(0);
    expect(decision.dy).toBe(0);
  });

  it('网格间距为 0 时不产生位移（防除零）', () => {
    const decision = resolveSnap(makeOptions({ gridEnabled: true, gridSize: 0 }));
    expect(decision.dx).toBe(0);
    expect(decision.dy).toBe(0);
  });

  it('页面竖参考线：左边缘靠近时主动吸附，不牵动 y', () => {
    const guide = createGuide('x', 200);
    const decision = resolveSnap(
      makeOptions({
        box: rect([195, 50, 100, 80]),
        alignIndex: guidesToAlignCandidates([guide]),
        spacingIndex: null
      })
    );
    expect(decision.dx).toBeCloseTo(5, 6);
    expect(decision.dy).toBe(0);
    expect(decision.lines.some(line => line.axis === 'x' && line.pos === 200)).toBe(true);
  });

  it('页面横参考线：上边缘靠近时主动吸附，不牵动 x', () => {
    const guide = createGuide('y', 120);
    const decision = resolveSnap(
      makeOptions({
        box: rect([40, 117, 100, 80]),
        alignIndex: guidesToAlignCandidates([guide]),
        spacingIndex: null
      })
    );
    expect(decision.dy).toBeCloseTo(3, 6);
    expect(decision.dx).toBe(0);
    expect(decision.lines.some(line => line.axis === 'y' && line.pos === 120)).toBe(true);
  });

  it('横参考线不在原点误吸 x（异轴 Infinity）', () => {
    const guide = createGuide('y', 300);
    const decision = resolveSnap(
      makeOptions({
        box: rect([3, 298, 100, 80]),
        alignIndex: guidesToAlignCandidates([guide]),
        spacingIndex: null
      })
    );
    expect(decision.dx).toBe(0);
    expect(decision.dy).toBeCloseTo(2, 6);
  });
});

describe('core/snap resolveResizeSnap', () => {
  /** 候选 a：x 0~100、y 0~100；被缩放的盒子提议为 x 103~303、y 0~200 */
  function makeResize(overrides: Partial<Parameters<typeof resolveResizeSnap>[0]> = {}) {
    // c 的底边正好落在 200，用于验证角手柄的 y 轴吸附
    const nodes = [box('a', [0, 0, 100, 100]), box('b', [500, 500, 100, 100]), box('c', [400, 100, 100, 100])];
    return {
      side: 'right' as const,
      box: rect([0, 0, 103, 200]),
      alignIndex: buildAlignIndex({
        nodes,
        draggingIds: ['moving'],
        dragBox: rect([0, 0, 103, 200]),
        viewSize: { width: 1200, height: 800 }
      }),
      view: VIEW,
      guideEnabled: true,
      gridEnabled: false,
      gridSize: 10,
      minSize: 8,
      ...overrides
    };
  }

  it('拖右边手柄：吸到候选右边，只改宽度不动 left', () => {
    // 提议右边 = 103，候选 a 的右边 = 100，距离 3 在阈值内
    const decision = resolveResizeSnap(makeResize());
    expect(decision.dWidth).toBeCloseTo(-3, 6);
    expect(decision.dLeft).toBe(0);
    expect(decision.lines.length).toBeGreaterThan(0);
  });

  it('拖左边手柄：左边缘吸附，宽度反向补偿，右边保持不动', () => {
    // 提议左边 = 3，候选 a 的左边 = 0 → 左移 3，宽度 +3，右边缘仍在 103
    const decision = resolveResizeSnap(makeResize({ side: 'left', box: rect([3, 0, 100, 200]) }));
    expect(decision.dLeft).toBeCloseTo(-3, 6);
    expect(decision.dWidth).toBeCloseTo(3, 6);
  });

  it('只有被抓的轴参与：拖右边不影响高度', () => {
    const decision = resolveResizeSnap(makeResize({ box: rect([0, 50, 103, 200]) }));
    expect(decision.dHeight).toBe(0);
    expect(decision.dTop).toBe(0);
  });

  it('尺寸保护优先于吸附：宽度会被压到最小值以下时不吸', () => {
    // 提议宽度 9，吸附要缩 3 → 只剩 6 < minSize 8 → 放弃该轴
    const decision = resolveResizeSnap(makeResize({ box: rect([0, 0, 9, 200]) }));
    expect(decision.dWidth).toBe(0);
    expect(decision.lines.filter(line => line.axis === 'x')).toHaveLength(0);
  });

  it('角手柄同时带动两轴', () => {
    // 右下角：右边 103 吸到 100，下边 203 吸到 200
    const decision = resolveResizeSnap(makeResize({ side: 'bottom-right', box: rect([0, 0, 103, 203]) }));
    expect(decision.dWidth).toBeCloseTo(-3, 6);
    expect(decision.dHeight).toBeCloseTo(-3, 6);
  });

  it('反推手柄方位：右边动、左边锚定 → right', () => {
    expect(inferResizeSide(rect([0, 0, 100, 100]), rect([0, 0, 130, 100]))).toBe('right');
  });

  it('反推手柄方位：左边动、右边锚定 → left', () => {
    expect(inferResizeSide(rect([0, 0, 100, 100]), rect([-30, 0, 130, 100]))).toBe('left');
  });

  it('反推手柄方位：角手柄同时带动两轴', () => {
    expect(inferResizeSide(rect([0, 0, 100, 100]), rect([0, 0, 130, 140]))).toBe('bottom-right');
    expect(inferResizeSide(rect([0, 0, 100, 100]), rect([-20, -10, 120, 110]))).toBe('top-left');
  });

  it('反推手柄方位：两轴都没动时返回 null', () => {
    expect(inferResizeSide(rect([0, 0, 100, 100]), rect([0, 0, 100, 100]))).toBeNull();
  });

  it('网格模式下被抓边贴格', () => {
    const decision = resolveResizeSnap(makeResize({ gridEnabled: true, gridSize: 10, box: rect([0, 0, 103, 200]) }));
    // 右边 103 → 最近格线 100
    expect(decision.dWidth).toBe(-3);
    expect(decision.lines).toEqual([]);
  });
});
