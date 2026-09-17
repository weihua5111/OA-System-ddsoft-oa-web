/**
 * 2026-09-17 chenweihua：Phase4 容差；P1 近邻外扩；企业级 SNAP_QUERY_MARGIN=1500
 */
import { describe, expect, it } from 'vitest';
import {
  SNAP_QUERY_MARGIN,
  SNAP_TOLERANCE,
  aabbInQueryMargin,
  worldSnapTolerance
} from '@/views/design/app/snapPolicy';

describe('worldSnapTolerance', () => {
  it('现网：固定世界坐标容差，不随 zoom 缩小', () => {
    expect(worldSnapTolerance()).toBe(SNAP_TOLERANCE);
    expect(worldSnapTolerance(0.5)).toBe(SNAP_TOLERANCE);
    expect(worldSnapTolerance(2)).toBe(SNAP_TOLERANCE);
  });
});

describe('aabbInQueryMargin', () => {
  it('活动外扩内命中、外扩外未命中', () => {
    expect(aabbInQueryMargin(0, 0, 100, 100, 120, 20, 140, 40, 50)).toBe(true);
    expect(aabbInQueryMargin(0, 0, 100, 100, 200, 20, 220, 40, 50)).toBe(false);
  });

  it('默认 margin 为企业级 SNAP_QUERY_MARGIN', () => {
    expect(SNAP_QUERY_MARGIN).toBe(1500);
    // 距活动右边 1400：落在默认外扩内
    expect(aabbInQueryMargin(0, 0, 100, 100, 1500, 20, 1600, 40)).toBe(true);
    // 距活动右边 1600：落在默认外扩外
    expect(aabbInQueryMargin(0, 0, 100, 100, 1700, 20, 1800, 40)).toBe(false);
  });
});
