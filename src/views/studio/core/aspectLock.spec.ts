/**
 * aspectLock 纯函数单测
 * 20260922-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { ASPECT_MIN_SIZE, applyAspectLockAfterResize, aspectRatioOf, companionSize } from './aspectLock';

describe('aspectRatioOf', () => {
  it('正宽高返回宽/高', () => {
    expect(aspectRatioOf({ width: 200, height: 100 })).toBe(2);
  });

  it('非正尺寸返回 null', () => {
    expect(aspectRatioOf({ width: 0, height: 10 })).toBeNull();
    expect(aspectRatioOf({ width: 10, height: 0 })).toBeNull();
  });
});

describe('companionSize', () => {
  it('定宽求高', () => {
    expect(companionSize('width', 200, 2)).toEqual({ width: 200, height: 100 });
  });

  it('定高求宽', () => {
    expect(companionSize('height', 50, 2)).toEqual({ width: 100, height: 50 });
  });

  it('过小值抬到最小尺寸', () => {
    const out = companionSize('width', 1, 2);
    expect(out.width).toBe(ASPECT_MIN_SIZE);
    expect(out.height).toBe(ASPECT_MIN_SIZE);
  });
});

describe('applyAspectLockAfterResize', () => {
  const start = { left: 100, top: 50, width: 200, height: 100 };
  const ratio = 2;

  it('拖右边：定宽求高并垂直居中', () => {
    const next = applyAspectLockAfterResize({ left: 100, top: 50, width: 240, height: 100 }, start, 'right', ratio);
    expect(next.width).toBe(240);
    expect(next.height).toBe(120);
    expect(next.left).toBe(100);
    expect(next.top).toBe(40);
  });

  it('拖底边：定高求宽并水平居中', () => {
    const next = applyAspectLockAfterResize({ left: 100, top: 50, width: 200, height: 150 }, start, 'bottom', ratio);
    expect(next.height).toBe(150);
    expect(next.width).toBe(300);
    expect(next.top).toBe(50);
    expect(next.left).toBe(50);
  });

  it('拖右下角：锚定左上，按主导轴补齐', () => {
    const next = applyAspectLockAfterResize(
      { left: 100, top: 50, width: 260, height: 110 },
      start,
      'bottom-right',
      ratio
    );
    expect(next.left).toBe(100);
    expect(next.top).toBe(50);
    expect(next.width).toBe(260);
    expect(next.height).toBe(130);
  });

  it('拖左上角：锚定右下', () => {
    const next = applyAspectLockAfterResize({ left: 80, top: 40, width: 220, height: 110 }, start, 'top-left', ratio);
    expect(next.left + next.width).toBe(start.left + start.width);
    expect(next.top + next.height).toBe(start.top + start.height);
    expect(next.width / next.height).toBeCloseTo(ratio, 1);
  });

  it('主导边取整后再推次边，避免双边独立 round 打歪比例', () => {
    const next = applyAspectLockAfterResize({ left: 100, top: 50, width: 241.4, height: 100 }, start, 'right', ratio);
    expect(next.width).toBe(241);
    expect(next.height).toBe(Math.round(241 / 2));
  });
});
