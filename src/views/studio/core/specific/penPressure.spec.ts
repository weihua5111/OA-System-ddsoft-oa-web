/**
 * 画笔压感渲染纯函数（D3-3.22）单测。20260930-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { buildPenWidthSegments, penWidthForPressure, readPenPressures } from './penPressure';

describe('core/specific/penPressure', () => {
  it('penWidthForPressure 满压=基准宽，零压=0.3x，钳制越界', () => {
    expect(penWidthForPressure(4, 1)).toBe(4);
    expect(penWidthForPressure(4, 0)).toBeCloseTo(4 * 0.3, 5);
    expect(penWidthForPressure(4, 0.5)).toBeCloseTo(4 * 0.65, 5);
    // 越界钳制到 [0,1]
    expect(penWidthForPressure(4, 2)).toBe(4);
    expect(penWidthForPressure(4, -1)).toBeCloseTo(4 * 0.3, 5);
    // 最低 0.5px，防过细不可见
    expect(penWidthForPressure(0.1, 0)).toBe(0.5);
  });

  it('readPenPressures 长度/数值非法返回 null', () => {
    expect(readPenPressures(undefined, 4)).toBeNull();
    expect(readPenPressures([1, 1], 4)).toBeNull();
    expect(readPenPressures([1, 2, 3, 4], 4)).toBeNull();
    expect(readPenPressures([1, 1.1, 0, 0.5], 4)).toBeNull();
    expect(readPenPressures([1, Number.NaN, 0, 0.5], 4)).toBeNull();
    expect(readPenPressures([1, 0.5, 0, 0.25, 0.9], 5)).toEqual([1, 0.5, 0, 0.25, 0.9]);
    // 点数不足 2 无意义
    expect(readPenPressures([0.5], 1)).toBeNull();
  });

  it('buildPenWidthSegments 全同宽返回 null（固定宽走原渲染）', () => {
    expect(buildPenWidthSegments([1, 1, 1, 1], 4)).toBeNull();
    expect(buildPenWidthSegments([0.5, 0.5], 4)).toBeNull();
    expect(buildPenWidthSegments([0.1, 0.1, 0.1], 1)).toBeNull();
  });

  it('buildPenWidthSegments 分段索引连续、宽度递减', () => {
    const segs = buildPenWidthSegments([1, 1, 0.5, 0.1, 0.1], 4)!;
    expect(segs).not.toBeNull();
    expect(segs[0]!.start).toBe(0);
    expect(segs[0]!.count).toBe(2);
    expect(segs[0]!.width).toBeGreaterThan(segs[1]!.width);
    // 段区间连续覆盖全部采样
    let cursor = 0;
    for (const s of segs) {
      expect(s.start).toBe(cursor);
      cursor += s.count;
    }
    expect(cursor).toBe(5);
  });

  it('buildPenWidthSegments 量化合并相邻近似宽', () => {
    // 两个压力差导致线宽差 < 半步长(0.25)时合并为一段
    const segs = buildPenWidthSegments([1, 0.98], 10, 0.5);
    expect(segs).toBeNull();
  });
});
