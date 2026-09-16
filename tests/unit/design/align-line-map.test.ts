/**
 * 2026-09-17 chenweihua：Phase2 AlignLineMap / SnapAxis1D 单测
 */
import { describe, expect, it } from 'vitest';
import { AlignLineMap, topKOffsets } from '@/views/design/app/alignLineMap';
import { SnapAxis1D } from '@/views/design/app/snapAxis1D';

describe('SnapAxis1D', () => {
  it('容差内命中最近值', () => {
    const axis = new SnapAxis1D();
    axis.add(100);
    axis.add(108);
    expect(axis.nearest(103, 6)).toBe(100);
    expect(axis.nearest(106, 6)).toBe(108);
    expect(axis.nearest(120, 6)).toBeNull();
  });

  it('collect 返回容差内全部', () => {
    const axis = new SnapAxis1D();
    axis.add(10);
    axis.add(12);
    axis.add(30);
    expect(axis.collect(11, 2).sort((a, b) => a - b)).toEqual([10, 12]);
  });
});

describe('AlignLineMap', () => {
  it('同轴多线合并跨度', () => {
    const map = new AlignLineMap();
    map.addVertical(50, 0, 40);
    map.addVertical(50, 80, 120);
    const segs = map.queryVertical(52, 6);
    expect(segs).toHaveLength(1);
    expect(segs[0].offset).toBe(50);
    expect(segs[0].start).toBe(0);
    expect(segs[0].end).toBe(120);
  });

  it('横线查询', () => {
    const map = new AlignLineMap();
    map.addHorizontal(200, 10, 90);
    expect(map.queryHorizontal(203, 6)[0]?.offset).toBe(200);
    expect(map.queryHorizontal(220, 6)).toHaveLength(0);
  });
});

describe('topKOffsets', () => {
  it('保留距 probe 最近的 K 个', () => {
    const got = topKOffsets([1, 10, 20, 100, 5], 8, 3);
    expect(got).toHaveLength(3);
    expect(got.sort((a, b) => a - b)).toEqual([1, 5, 10]);
  });
});
