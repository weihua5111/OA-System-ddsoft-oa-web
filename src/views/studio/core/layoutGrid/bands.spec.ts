/**
 * 布局网格 / 基线网格条带单测。20260923-chenweihua
 * 审计修：裁剪段、分轴抽稀依赖的 from/to、same*、effectiveHidden。
 */

import { describe, expect, it } from 'vitest';
import { defaultBaselineGrid, defaultLayoutGrid } from '../../types/layout';
import {
  type LayoutGridBandCandidate,
  beginBandCollect,
  collectBaselineLines,
  collectLayoutGridFills,
  collectLayoutGridLines,
  collectPageLayoutGridCandidates,
  hostHasVisibleGrids,
  hostIntersectsView,
  resolveSegmentSize,
  resolveSegmentStarts,
  sameBaselineGrid,
  sameLayoutGrids
} from './bands';

describe('layoutGrid/bands', () => {
  it('stretch 跨满均分：12 列无 gutter 时段宽 = inner/12', () => {
    const starts = resolveSegmentStarts(1200, 12, 0, 0, 0, 'stretch');
    expect(starts).toHaveLength(12);
    expect(starts[0]).toBe(0);
    expect(starts[1]).toBe(100);
    expect(resolveSegmentSize(1200, 12, 0, 0, 0, 'stretch')).toBe(100);
  });

  it('center 固定段宽居中', () => {
    const starts = resolveSegmentStarts(200, 2, 10, 0, 40, 'center');
    expect(starts[0]).toBe(55);
    expect(starts[1]).toBe(105);
  });

  it('columns 产出竖线并裁在容器 y 段', () => {
    beginBandCollect();
    const grid = { ...defaultLayoutGrid('columns'), id: 'g1', count: 2, gutter: 0, margin: 0 };
    const lines = collectLayoutGridLines({ left: 10, top: 20, width: 200, height: 100, layoutGrids: [grid] });
    const xs = lines.filter(l => l.axis === 'x');
    expect(xs.map(l => l.pos)).toEqual([10, 110, 210]);
    expect(xs.every(l => l.from === 20 && l.to === 120)).toBe(true);
  });

  it('columns / rows 产出半透明色带；均匀 grid 不铺带', () => {
    beginBandCollect();
    const cols = { ...defaultLayoutGrid('columns'), id: 'c1', count: 2, gutter: 0, margin: 0 };
    const fills = collectLayoutGridFills({ left: 10, top: 20, width: 200, height: 100, layoutGrids: [cols] });
    expect(fills).toHaveLength(2);
    expect(fills[0]).toMatchObject({ left: 10, top: 20, width: 100, height: 100 });
    expect(fills[1]).toMatchObject({ left: 110, top: 20, width: 100, height: 100 });

    beginBandCollect();
    const rows = { ...defaultLayoutGrid('rows'), id: 'r1', count: 2, gutter: 0, margin: 0 };
    const rowFills = collectLayoutGridFills({ left: 0, top: 0, width: 50, height: 100, layoutGrids: [rows] });
    expect(rowFills).toHaveLength(2);
    expect(rowFills[0]).toMatchObject({ left: 0, top: 0, width: 50, height: 50 });

    beginBandCollect();
    const uniform = { ...defaultLayoutGrid('grid'), id: 'g1', size: 50 };
    expect(collectLayoutGridFills({ left: 0, top: 0, width: 100, height: 100, layoutGrids: [uniform] })).toHaveLength(
      0
    );
  });

  it('grid 跨列跨行：双向等距且裁在内边距内', () => {
    beginBandCollect();
    const grid = { ...defaultLayoutGrid('grid'), id: 'g1', size: 50, margin: 0 };
    const lines = collectLayoutGridLines({ left: 0, top: 0, width: 100, height: 100, layoutGrids: [grid] });
    expect(lines.some(l => l.axis === 'x' && l.pos === 0 && l.from === 0 && l.to === 100)).toBe(true);
    expect(lines.some(l => l.axis === 'y' && l.pos === 50)).toBe(true);
  });

  it('baseline 按 spacing+offset 出横线并裁 x', () => {
    beginBandCollect();
    const bg = { ...defaultBaselineGrid(), enabled: true, spacing: 10, offset: 5 };
    const lines = collectBaselineLines({ left: 2, top: 0, width: 40, height: 35, baselineGrid: bg });
    expect(lines.map(l => l.pos)).toEqual([5, 15, 25, 35]);
    expect(lines.every(l => l.from === 2 && l.to === 42)).toBe(true);
  });

  it('页汇总吸附候选含竖横轴', () => {
    const grid = { ...defaultLayoutGrid('columns'), id: 'g1', count: 2, gutter: 0 };
    // 运行时为轻量条带描述 {axis,value,from,to}，与导出标注的 GuideCandidate 不同构，测试侧收窄
    const cands = collectPageLayoutGridCandidates([
      { left: 0, top: 0, width: 100, height: 50, layoutGrids: [grid] }
    ]) as unknown as LayoutGridBandCandidate[];
    expect(cands.some(c => c.axis === 'x')).toBe(true);
  });

  it('hidden / effectiveHidden 不产出线', () => {
    beginBandCollect();
    const grid = { ...defaultLayoutGrid('grid'), id: 'g1', size: 10 };
    expect(
      collectLayoutGridLines({ left: 0, top: 0, width: 100, height: 100, layoutGrids: [grid], hidden: true })
    ).toHaveLength(0);
    expect(
      collectLayoutGridLines({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        layoutGrids: [grid],
        effectiveHidden: true
      })
    ).toHaveLength(0);
  });

  it('hostHasVisibleGrids / hostIntersectsView', () => {
    const grid = { ...defaultLayoutGrid('columns'), id: 'g1' };
    expect(hostHasVisibleGrids({ left: 0, top: 0, width: 10, height: 10, layoutGrids: [grid] })).toBe(true);
    expect(hostHasVisibleGrids({ left: 0, top: 0, width: 10, height: 10 })).toBe(false);
    expect(
      hostIntersectsView({ left: 0, top: 0, width: 10, height: 10 }, { left: 5, top: 5, width: 20, height: 20 })
    ).toBe(true);
    expect(
      hostIntersectsView({ left: 0, top: 0, width: 10, height: 10 }, { left: 20, top: 20, width: 10, height: 10 })
    ).toBe(false);
  });

  it('sameLayoutGrids / sameBaselineGrid', () => {
    const a = [{ ...defaultLayoutGrid('columns'), id: '1' }];
    const b = [{ ...defaultLayoutGrid('columns'), id: '1' }];
    expect(sameLayoutGrids(a, b)).toBe(true);
    expect(sameLayoutGrids(a, [{ ...a[0]!, count: 6 }])).toBe(false);
    expect(sameBaselineGrid(null, undefined)).toBe(true);
    expect(sameBaselineGrid(defaultBaselineGrid(), { ...defaultBaselineGrid(), enabled: true })).toBe(false);
  });
});
