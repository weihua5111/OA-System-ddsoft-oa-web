/**
 * rotateSnap 单测。20260924-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { snapRotateDegrees } from './rotateSnap';

describe('snapRotateDegrees', () => {
  it('吸附到 15° 网格', () => {
    expect(snapRotateDegrees(0)).toBe(0);
    expect(snapRotateDegrees(7)).toBe(0);
    expect(snapRotateDegrees(8)).toBe(15);
    expect(snapRotateDegrees(22)).toBe(15);
    expect(snapRotateDegrees(23)).toBe(30);
  });

  it('近 360 吸附到 0 或 345', () => {
    expect(snapRotateDegrees(352)).toBe(345);
    expect(snapRotateDegrees(353)).toBe(0);
    expect(snapRotateDegrees(359)).toBe(0);
  });

  it('非法 step 不改角', () => {
    expect(snapRotateDegrees(17, 0)).toBe(17);
    expect(snapRotateDegrees(Number.NaN)).toBeNaN();
  });
});
