/**
 * 2026-09-17 chenweihua：Phase3 同距增量判定单测
 */
import { describe, expect, it } from 'vitest';
import { buildEqualDistanceSet, countRoundedDistances } from '@/views/design/app/equalDistance';

describe('countRoundedDistances', () => {
  it('统计有效距离', () => {
    const m = countRoundedDistances([10.4, 10.4, 20, 0, 6000]);
    expect(m.get(10)).toBe(2);
    expect(m.get(20)).toBe(1);
    expect(m.has(0)).toBe(false);
  });
});

describe('buildEqualDistanceSet', () => {
  it('仅静物：次数≥2 为同距', () => {
    const staticCounts = countRoundedDistances([40, 40, 50]);
    const set = buildEqualDistanceSet(staticCounts, []);
    expect(set.has(40)).toBe(true);
    expect(set.has(50)).toBe(false);
  });

  it('静物1次 + 活动同距 → 同距', () => {
    const staticCounts = countRoundedDistances([40, 50, 50]);
    const set = buildEqualDistanceSet(staticCounts, [40]);
    expect(set.has(40)).toBe(true);
    expect(set.has(50)).toBe(true);
  });

  it('无静物时仅活动边也可成同距', () => {
    const set = buildEqualDistanceSet(null, [12, 12.2]);
    expect(set.has(12)).toBe(true);
  });

  it('与全量再统计等价（抽样）', () => {
    const staticDists = [10, 10, 20, 30, 30, 30];
    const active = [20, 40];
    const incremental = buildEqualDistanceSet(countRoundedDistances(staticDists), active);
    const full = countRoundedDistances([...staticDists, ...active]);
    const fullEqual = new Set<number>();
    full.forEach((c, d) => {
      if (c >= 2) fullEqual.add(d);
    });
    expect([...incremental].sort()).toEqual([...fullEqual].sort());
  });
});
