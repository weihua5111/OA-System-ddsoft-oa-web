/**
 * moveAxis 单测。20260924-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  constrainMoveDelta,
  pickDominantAxis,
  resolveMoveAxisLock
} from './moveAxis';

describe('moveAxis', () => {
  it('pickDominantAxis：相等取水平', () => {
    expect(pickDominantAxis(10, 3)).toBe('x');
    expect(pickDominantAxis(3, 10)).toBe('y');
    expect(pickDominantAxis(5, 5)).toBe('x');
  });

  it('constrainMoveDelta', () => {
    expect(constrainMoveDelta(8, 4, 'x')).toEqual({ dx: 8, dy: 0 });
    expect(constrainMoveDelta(8, 4, 'y')).toEqual({ dx: 0, dy: 4 });
    expect(constrainMoveDelta(8, 4, null)).toEqual({ dx: 8, dy: 4 });
  });

  it('resolveMoveAxisLock：松开清；钉死后保持', () => {
    expect(resolveMoveAxisLock(null, 10, 2, false)).toBe(null);
    expect(resolveMoveAxisLock(null, 0.2, 0.2, true)).toBe(null);
    expect(resolveMoveAxisLock(null, 10, 2, true)).toBe('x');
    expect(resolveMoveAxisLock('x', 2, 20, true)).toBe('x');
    expect(resolveMoveAxisLock('x', 2, 20, false)).toBe(null);
  });
});
