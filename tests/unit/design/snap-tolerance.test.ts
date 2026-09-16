/**
 * 2026-09-17 chenweihua：Phase4 容差策略单测
 */
import { describe, expect, it } from 'vitest';
import { SNAP_TOLERANCE, worldSnapTolerance } from '@/views/design/app/snapPolicy';

describe('worldSnapTolerance', () => {
  it('现网：固定世界坐标容差，不随 zoom 缩小', () => {
    expect(worldSnapTolerance()).toBe(SNAP_TOLERANCE);
    expect(worldSnapTolerance(0.5)).toBe(SNAP_TOLERANCE);
    expect(worldSnapTolerance(2)).toBe(SNAP_TOLERANCE);
  });
});
