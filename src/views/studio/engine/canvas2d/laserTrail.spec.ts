/**
 * 激光笔轨迹单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { LASER_MAX_POINTS, type LaserPoint, pruneLaserTrail, pushLaserPoint } from './laserTrail';

describe('canvas2d/laserTrail', () => {
  it('上限丢最旧', () => {
    const trail: LaserPoint[] = [];
    for (let i = 0; i < LASER_MAX_POINTS + 5; i += 1) {
      pushLaserPoint(trail, i, 0, 1000 + i);
    }
    expect(trail.length).toBe(LASER_MAX_POINTS);
    expect(trail[0]!.x).toBe(5);
  });

  it('TTL 剪头', () => {
    const trail: LaserPoint[] = [
      { x: 0, y: 0, t: 0 },
      { x: 1, y: 0, t: 100 },
      { x: 2, y: 0, t: 800 }
    ];
    // 851ms：仅 t=0 超时；t=100 仍在 850 窗内
    expect(pruneLaserTrail(trail, 851)).toBe(true);
    expect(trail.length).toBe(2);
    expect(trail[0]!.x).toBe(1);
    expect(pruneLaserTrail(trail, 2000)).toBe(false);
    expect(trail.length).toBe(0);
  });
});
