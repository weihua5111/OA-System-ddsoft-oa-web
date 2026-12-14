/**
 * 吸附决议层的单测
 *
 * 20260917-chenweihua
 * 这里守三件容易改坏的事：① 网格与参考线互斥（开着网格还出参考线会造成视觉矛盾）；
 * ② 阈值必须随 zoom 换算（不换算是「缩小后吸不住」的根因）；
 * ③ 等间距在阈值内贴到已有同宽，这一轴已被参考线吸住时不再改。
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import type { NodeBox, ViewState } from '../types/schema';
import { useSnapEngine } from '../composables/useSnapEngine';
import { buildAlignIndex } from './align';
import { createGuide, guidesToAlignCandidates } from './guides';
import { SHOW_PAGE_MARGINS } from './pageMargin';
import { buildSpacingIndex } from './spacing';
import { capThresholdBySpacing, inferResizeSide, resolveResizeSnap, resolveSnap } from './snap';

function box(id: string, area: [number, number, number, number]): NodeBox {
  const [left, top, width, height] = area;
  return { id, left, top, width, height };
}

function rect(area: [number, number, number, number]): Rect {
  const [left, top, width, height] = area;
  return { left, top, width, height };
}

const VIEW: ViewState = { x: 0, y: 0, zoom: 1 };

/** 四边距用：足够大，免得掺进 100px 量级的判定 */
const PAGE: Rect = { left: 0, top: 0, width: 2000, height: 1600 };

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

  it('缝宽已经等于同宽时不再额外位移', () => {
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
    // 左右都是 50，没有更近的同宽目标，参考线也对不上 → 位移为 0
    expect(decision.dx).toBe(0);
    expect(decision.dy).toBe(0);
  });

  it('靠近已有同宽 100 时，98 到 102 都贴到 100', () => {
    const spacingIndex = buildSpacingIndex([
      box('a', [0, 0, 100, 40]),
      box('b', [200, 0, 100, 40]),
      box('c', [0, 200, 40, 40]),
      box('d', [140, 200, 40, 40])
    ]);
    const alignIndex = buildAlignIndex({
      nodes: [],
      draggingIds: [],
      dragBox: rect([0, 0, 1, 1]),
      viewSize: { width: 1200, height: 800 }
    });
    for (const [left, dx] of [
      [398, 2],
      [399, 1],
      [401, -1],
      [402, -2]
    ] as Array<[number, number]>) {
      const decision = resolveSnap(
        makeOptions({
          alignIndex,
          spacingIndex,
          box: rect([left, 0, 100, 40])
        })
      );
      expect(decision.dx).toBe(dx);
      expect(decision.gaps.some(gap => gap.related && gap.gap === 100)).toBe(true);
    }
  });

  it('参考线已经吸住的轴，等间距不再改', () => {
    const decision = resolveSnap(
      makeOptions({
        box: rect([195, 0, 80, 40]),
        alignIndex: buildAlignIndex({
          nodes: [box('edge', [200, 80, 40, 40])],
          draggingIds: [],
          dragBox: rect([195, 0, 80, 40]),
          viewSize: { width: 1200, height: 800 }
        }),
        spacingIndex: buildSpacingIndex([
          box('prev', [0, 0, 97, 40]),
          box('p1', [0, 120, 40, 40]),
          box('p2', [140, 120, 40, 40]),
          box('p3', [0, 220, 40, 40]),
          box('p4', [140, 220, 40, 40])
        ])
      })
    );
    expect(decision.dx).toBe(5);
  });

  it('已经贴住对齐线时，等间距不能再把这一轴拽开', () => {
    const decision = resolveSnap(
      makeOptions({
        box: rect([100, 0, 80, 40]),
        alignIndex: buildAlignIndex({
          nodes: [box('edge', [100, 80, 40, 40])],
          draggingIds: [],
          dragBox: rect([100, 0, 80, 40]),
          viewSize: { width: 1200, height: 800 }
        }),
        spacingIndex: buildSpacingIndex([
          box('prev', [0, 0, 2, 40]),
          box('p1', [0, 200, 40, 40]),
          box('p2', [140, 200, 40, 40]),
          box('p3', [0, 280, 40, 40]),
          box('p4', [140, 280, 40, 40])
        ])
      })
    );
    expect(decision.dx).toBe(0);
    expect(decision.lines.some(line => line.axis === 'x')).toBe(true);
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

describe('core/snap 捕获带收窄（20261214-chenweihua）', () => {
  /**
   * 两个候选让活动盒（宽 100）在 x 轴上的落点为 0 / 12 / 100 / 112 / 200 / 212：
   * 0 与 12 相距 12，正好等于两个进入阈值（6+6）之和 —— 不收窄时两条带首尾相接，
   * 对象离开 0 就必然落进 12，中间没有可停位置。
   */
  function denseOptions(overrides: Partial<Parameters<typeof resolveSnap>[0]> = {}) {
    return makeOptions({
      alignIndex: buildAlignIndex({
        nodes: [box('a', [100, 0, 100, 100]), box('b', [112, 0, 100, 100])],
        draggingIds: [],
        dragBox: rect([0, 0, 100, 100]),
        viewSize: { width: 1200, height: 800 }
      }),
      spacingIndex: null,
      box: rect([6, 500, 100, 100]),
      ...overrides
    });
  }

  it('两个落点正中间：不吸附（留出可停区间）', () => {
    const decision = resolveSnap(denseOptions());
    expect(decision.dx).toBe(0);
    expect(decision.lines.filter(line => line.axis === 'x')).toEqual([]);
  });

  it('靠近其中一个落点：照常吸附', () => {
    const decision = resolveSnap(denseOptions({ box: rect([3, 500, 100, 100]) }));
    expect(decision.dx).toBeCloseTo(-3, 6);
  });

  it('收窄只影响这一对：别的落点仍按收窄后的阈值正常吸附', () => {
    // raw=97 离落点 100 只差 3；它右侧邻居 112 把阈值收窄到 5，仍然够吸
    const decision = resolveSnap(denseOptions({ box: rect([97, 500, 100, 100]) }));
    expect(decision.dx).toBeCloseTo(3, 6);
  });

  it('capThresholdBySpacing：稀疏落点不收窄', () => {
    expect(capThresholdBySpacing({ positions: [0, 100], raw: 50, threshold: 6, minFree: 2 })).toBe(6);
  });

  it('capThresholdBySpacing：密集落点按 (间距 - minFree) / 2 收窄', () => {
    expect(capThresholdBySpacing({ positions: [0, 12], raw: 6, threshold: 6, minFree: 2 })).toBe(5);
    // 释放阈值（滞回）同样被收窄，否则「吸住」状态下照样会瞬移
    expect(capThresholdBySpacing({ positions: [0, 12], raw: 6, threshold: 10, minFree: 2 })).toBe(5);
  });

  it('capThresholdBySpacing：几乎重合的落点并成一簇，不互相挤掉', () => {
    expect(capThresholdBySpacing({ positions: [0, 1], raw: 0.5, threshold: 6, minFree: 2 })).toBe(6);
  });

  it('capThresholdBySpacing：没有候选时原样返回；阈值非正时不动', () => {
    expect(capThresholdBySpacing({ positions: [], raw: 0, threshold: 6, minFree: 2 })).toBe(6);
    expect(capThresholdBySpacing({ positions: [0, 12], raw: 6, threshold: 0, minFree: 2 })).toBe(0);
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

describe('拖边与拖角的间距显示', () => {
  it('拖右边和拖右下角时标出间距值和同距色', () => {
    const engine = useSnapEngine({
      getView: () => VIEW,
      getPrefs: () => ({ guideEnabled: true, gridEnabled: false, gridSize: 8 }),
      getPageRect: () => PAGE,
      onInvalidate: () => undefined
    });
    engine.begin({
      ids: ['self'],
      boxes: [{ id: 'self', left: 0, top: 0, width: 100, height: 100 }],
      pool: [],
      spacingPool: [
        box('a', [200, 0, 40, 40]),
        box('b', [340, 0, 40, 40]),
        box('c', [0, 200, 40, 40]),
        box('d', [0, 340, 40, 40])
      ],
      viewSize: { width: 800, height: 600 }
    });
    const live = { left: 0, top: 0, width: 100, height: 100 };
    engine.resize('right', live);
    expect(engine.frame.gaps.some(gap => gap.axis === 'x' && gap.related && gap.gap === 100 && gap.equal === 100)).toBe(
      true
    );
    engine.resize('bottom-right', live);
    expect(engine.frame.gaps.some(gap => gap.axis === 'x' && gap.equal === 100)).toBe(true);
    expect(engine.frame.gaps.some(gap => gap.axis === 'y' && gap.related && gap.gap === 100 && gap.equal === 100)).toBe(
      true
    );
    engine.resize('top', { left: 0, top: 0, width: 100, height: 100 });
    expect(engine.frame.gaps.some(gap => gap.related)).toBe(true);
  });

  it('拖动帧给出近乎等高宽；四边距跟 SHOW_PAGE_MARGINS', () => {
    const engine = useSnapEngine({
      getView: () => VIEW,
      getPrefs: () => ({ guideEnabled: true, gridEnabled: false, gridSize: 8 }),
      getPageRect: () => ({ left: 0, top: 0, width: 600, height: 400 }),
      onInvalidate: () => undefined
    });
    engine.begin({
      ids: ['self'],
      boxes: [{ id: 'self', left: 100, top: 50, width: 100, height: 100 }],
      pool: [],
      spacingPool: [box('a', [300, 50, 100, 100])],
      viewSize: { width: 800, height: 600 }
    });
    engine.resize('right', { left: 100, top: 50, width: 100, height: 100 });

    const gaps = engine.frame.gaps;
    expect(gaps.some(gap => gap.kind === 'page')).toBe(SHOW_PAGE_MARGINS);
    expect(gaps.some(gap => gap.kind === 'size' && gap.label === '宽度: 100px')).toBe(true);
    expect(gaps.some(gap => gap.kind === 'size' && gap.label === '高度: 100px')).toBe(true);
  });

  it('缩放帧始终给出框四边边长，不受参考线开关影响', () => {
    const engine = useSnapEngine({
      getView: () => VIEW,
      getPrefs: () => ({ guideEnabled: false, gridEnabled: false, gridSize: 8 }),
      getPageRect: () => ({ left: 0, top: 0, width: 600, height: 400 }),
      onInvalidate: () => undefined
    });
    engine.begin({
      ids: ['self'],
      boxes: [{ id: 'self', left: 100, top: 50, width: 120, height: 80 }],
      pool: [],
      spacingPool: [],
      viewSize: { width: 800, height: 600 }
    });
    engine.resize('bottom-right', { left: 100, top: 50, width: 160, height: 90 });

    const edges = engine.frame.gaps.filter(gap => gap.dashed && gap.related && gap.kind !== 'page');
    expect(edges).toHaveLength(4);
    expect(edges.filter(gap => gap.axis === 'x' && gap.gap === 160)).toHaveLength(2);
    expect(edges.filter(gap => gap.axis === 'y' && gap.gap === 90)).toHaveLength(2);
  });

  it('网格模式下不画四边距与等高宽', () => {
    const engine = useSnapEngine({
      getView: () => VIEW,
      getPrefs: () => ({ guideEnabled: false, gridEnabled: true, gridSize: 8 }),
      getPageRect: () => ({ left: 0, top: 0, width: 600, height: 400 }),
      onInvalidate: () => undefined
    });
    engine.begin({
      ids: ['self'],
      boxes: [{ id: 'self', left: 100, top: 50, width: 100, height: 100 }],
      pool: [],
      spacingPool: [box('a', [300, 50, 100, 100])],
      viewSize: { width: 800, height: 600 }
    });
    engine.resize('right', { left: 100, top: 50, width: 100, height: 100 });

    expect(engine.frame.gaps.some(gap => gap.kind === 'page' || gap.kind === 'size')).toBe(false);
  });
});
