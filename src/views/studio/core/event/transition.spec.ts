/**
 * 过渡 / spring / smartAnimate 单测（二期）。20260923-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  cssEasing,
  defaultTransition,
  easingAt,
  interpolateSmartFrame,
  pageTransitionStyles,
  runSmartAnimate,
  runTween
} from './transition';

describe('event/transition', () => {
  it('easingAt 边界与 spring 单调趋近 1', () => {
    expect(easingAt('linear', 0)).toBe(0);
    expect(easingAt('linear', 1)).toBe(1);
    expect(easingAt('ease-out', 0)).toBe(0);
    expect(easingAt('ease-out', 1)).toBe(1);
    const mid = easingAt('spring', 0.5);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThanOrEqual(1);
    expect(easingAt('spring', 1)).toBeGreaterThan(0.95);
  });

  it('interpolateSmartFrame 同 id 插值', () => {
    const frame = interpolateSmartFrame({ a: { x: 0, opacity: 0 } }, { a: { x: 100, opacity: 1 } }, 0.5);
    expect(frame.a?.x).toBe(50);
    expect(frame.a?.opacity).toBe(0.5);
  });

  it('runTween instant 立即结束', async () => {
    const seen: number[] = [];
    await runTween({
      transition: defaultTransition({ type: 'instant' }),
      onFrame: t => {
        seen.push(t);
      }
    });
    expect(seen).toEqual([1]);
  });

  it('runSmartAnimate 调用 apply', async () => {
    const frames: number[] = [];
    await runSmartAnimate(
      { n1: { x: 0 } },
      { n1: { x: 10 } },
      { type: 'smartAnimate', durationMs: 0, easing: 'linear' },
      snap => {
        frames.push(snap.n1?.x ?? -1);
      }
    );
    expect(frames.at(-1)).toBe(10);
  });

  it('pageTransitionStyles dissolve', () => {
    const to = pageTransitionStyles({ type: 'dissolve', durationMs: 300, easing: 'linear' }, 'to', 0.5);
    expect(Number(to.opacity)).toBeCloseTo(0.5);
    expect(cssEasing('spring')).toContain('cubic-bezier');
  });
});
