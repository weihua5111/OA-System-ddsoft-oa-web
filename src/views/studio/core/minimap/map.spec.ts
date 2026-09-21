/**
 * 迷你地图几何单测。
 * 20260919-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { contentBounds, minimapPointToWorld, minimapTransform, unionBounds, worldViewport } from './map';

describe('minimap/map', () => {
  it('worldViewport 由平移与缩放反推', () => {
    const box = worldViewport({ x: -100, y: -50, zoom: 2 }, { width: 400, height: 200 });
    expect(box).toEqual({ left: 50, top: 25, width: 200, height: 100 });
  });

  it('unionBounds 包住内容与视口', () => {
    const box = unionBounds(
      { left: 0, top: 0, width: 100, height: 80 },
      { left: 200, top: -20, width: 40, height: 40 }
    );
    expect(box.left).toBe(0);
    expect(box.top).toBe(-20);
    expect(box.width).toBe(240);
    expect(box.height).toBe(100);
  });

  it('点击小图中心映射到包围盒中心', () => {
    const bounds = { left: 0, top: 0, width: 1000, height: 500 };
    const xform = minimapTransform(bounds, 200, 120, 0);
    const world = minimapPointToWorld(100, 60, xform);
    expect(world.x).toBeCloseTo(500, 0);
    expect(world.y).toBeCloseTo(250, 0);
  });

  it('空内容包围盒为 null', () => {
    expect(contentBounds([])).toBeNull();
  });
});
