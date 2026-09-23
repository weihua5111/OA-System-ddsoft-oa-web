/**
 * 激光笔轨迹单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  LASER_MAX_POINTS,
  type LaserPoint,
  clearLaserTrail,
  createLaserTrail,
  pruneLaserTrail,
  pushLaserPoint
} from './laserTrail';

describe('canvas2d/laserTrail', () => {
  it('上限丢最旧', () => {
    const trail: LaserPoint[] = [];
    for (let i = 0; i < LASER_MAX_POINTS + 5; i += 1) {
      pushLaserPoint(trail, i * 3, 0, 1000 + i);
    }
    expect(trail.length).toBe(LASER_MAX_POINTS);
    expect(trail[0]!.x).toBe(15);
  });

  it('距离不够则改末点', () => {
    const trail: LaserPoint[] = [];
    pushLaserPoint(trail, 0, 0, 1000);
    pushLaserPoint(trail, 0.5, 0, 1001);
    expect(trail.length).toBe(1);
    expect(trail[0]!.x).toBe(0.5);
    pushLaserPoint(trail, 10, 0, 1002);
    expect(trail.length).toBe(2);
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

describe('激光环形缓冲', () => {
  it('上限 O(1) 丢最旧，无 shift', () => {
    const trail = createLaserTrail();
    for (let i = 0; i < LASER_MAX_POINTS + 5; i += 1) {
      pushLaserPoint(trail, i * 3, 0, 1000 + i);
    }
    expect(trail.length).toBe(LASER_MAX_POINTS);
    pruneLaserTrail(trail, 1000 + LASER_MAX_POINTS + 5);
    expect(trail.length).toBe(LASER_MAX_POINTS);
  });
  it('clearLaserTrail 清空', () => {
    const trail = createLaserTrail();
    pushLaserPoint(trail, 0, 0, 1);
    pushLaserPoint(trail, 10, 0, 2);
    clearLaserTrail(trail);
    expect(trail.length).toBe(0);
  });
});
