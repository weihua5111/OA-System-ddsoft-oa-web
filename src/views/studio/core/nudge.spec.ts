/**
 * 20260918-chenweihua
 * 键盘微移与吸附单测。
 */

import { describe, expect, it } from 'vitest';
import type { NodeBox } from '../types/schema';
import { createGuide, guidesToAlignCandidates } from './guides';
import { arrowDirection, nudgeDelta, resolveNudgeSnap } from './nudge';
import { buildSpacingIndex } from './spacing';
import { inferResizeSide, resolveResizeSnap } from './snap';

function box(id: string, area: [number, number, number, number]): NodeBox {
  return { id, left: area[0], top: area[1], width: area[2], height: area[3] };
}

describe('core/nudge', () => {
  it('nudgeDelta：普通 1px，Shift 10px', () => {
    expect(nudgeDelta('right', false)).toEqual({ dx: 1, dy: 0 });
    expect(nudgeDelta('up', true)).toEqual({ dx: 0, dy: -10 });
  });

  it('arrowDirection 映射', () => {
    expect(arrowDirection('ArrowLeft')).toBe('left');
    expect(arrowDirection('KeyA')).toBeNull();
  });

  it('微移靠近竖参考线时吸附', () => {
    const guide = createGuide('x', 100);
    const result = resolveNudgeSnap({
      bounds: { left: 96, top: 0, width: 50, height: 40 },
      delta: { dx: 1, dy: 0 },
      alignIndex: guidesToAlignCandidates([guide]),
      view: { x: 0, y: 0, zoom: 1 },
      snapEnabled: true,
      gridEnabled: false,
      gridSize: 8
    });
    // 96+1=97，距 100 为 3 ≤ 阈值 6 → 吸到 100，最终 dx=4
    expect(result.dx).toBeCloseTo(4, 6);
    expect(result.dy).toBe(0);
  });

  it('Alt 强制移出：只步进不吸附', () => {
    const guide = createGuide('x', 100);
    const result = resolveNudgeSnap({
      bounds: { left: 96, top: 0, width: 50, height: 40 },
      delta: { dx: 1, dy: 0 },
      alignIndex: guidesToAlignCandidates([guide]),
      view: { x: 0, y: 0, zoom: 1 },
      snapEnabled: false,
      gridEnabled: false,
      gridSize: 8
    });
    expect(result.dx).toBe(1);
    expect(result.lines).toEqual([]);
    expect(result.gaps).toEqual([]);
  });

  it('微移时画出活动缝与同距色，同距不拽回步进', () => {
    const index = buildSpacingIndex([
      box('a', [0, 0, 100, 40]),
      box('b', [200, 0, 100, 40]),
      box('c', [0, 200, 40, 40]),
      box('d', [140, 200, 40, 40])
    ]);
    // 左边缝 98：同距会想吸 +2，微移不能吸，否则方向键原地踏步
    const result = resolveNudgeSnap({
      bounds: { left: 398, top: 0, width: 100, height: 40 },
      delta: { dx: 1, dy: 0 },
      alignIndex: [],
      spacingIndex: index,
      view: { x: 0, y: 0, zoom: 1 },
      snapEnabled: true,
      gridEnabled: false,
      gridSize: 8
    });
    expect(result.dx).toBe(1);
    expect(result.gaps.some(mark => mark.related && mark.axis === 'x')).toBe(true);
    expect(result.gaps.some(mark => mark.equal === 100)).toBe(true);
  });
});

describe('resize 吸页面参考线', () => {
  it('拖右边靠近竖参考线时宽度吸附，left 不动', () => {
    const guide = createGuide('x', 200);
    const decision = resolveResizeSnap({
      side: 'right',
      box: { left: 100, top: 0, width: 97, height: 80 },
      alignIndex: guidesToAlignCandidates([guide]),
      view: { x: 0, y: 0, zoom: 1 },
      guideEnabled: true,
      gridEnabled: false,
      gridSize: 8
    });
    // 右边 = 197，距 200 = 3 → dWidth +3
    expect(decision.dWidth).toBeCloseTo(3, 6);
    expect(decision.dLeft).toBe(0);
  });

  it('拖顶边靠近横参考线时 top/height 联动，宽度不动', () => {
    const guide = createGuide('y', 50);
    const decision = resolveResizeSnap({
      side: 'top',
      box: { left: 0, top: 53, width: 100, height: 80 },
      alignIndex: guidesToAlignCandidates([guide]),
      view: { x: 0, y: 0, zoom: 1 },
      guideEnabled: true,
      gridEnabled: false,
      gridSize: 8
    });
    expect(decision.dTop).toBeCloseTo(-3, 6);
    expect(decision.dHeight).toBeCloseTo(3, 6);
    expect(decision.dWidth).toBe(0);
  });

  it('inferResizeSide 识别右边', () => {
    const side = inferResizeSide(
      { left: 0, top: 0, width: 100, height: 100 },
      { left: 0, top: 0, width: 110, height: 100 }
    );
    expect(side).toBe('right');
  });
});
