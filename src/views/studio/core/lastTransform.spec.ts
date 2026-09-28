/**
 * lastTransform 单测。20260924-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  clearLastTransform,
  getLastTransform,
  planApplyLastTransform,
  rememberFlip,
  rememberMove,
  rememberRotate
} from './lastTransform';

describe('lastTransform', () => {
  it('remember + plan move/rotate/flip', () => {
    clearLastTransform();
    rememberMove(10, -4);
    expect(getLastTransform()).toEqual({ kind: 'move', dx: 10, dy: -4 });
    const moved = planApplyLastTransform([{ id: 'a', left: 0, top: 0, width: 2, height: 2, rotate: 0 }]);
    expect(moved[0]).toMatchObject({ left: 10, top: -4 });

    rememberRotate(90);
    expect(planApplyLastTransform([{ id: 'a', left: 0, top: 0, width: 1, height: 1, rotate: 10 }])[0]?.rotate).toBe(
      100
    );

    rememberFlip('horizontal');
    expect(planApplyLastTransform([{ id: 'a', left: 0, top: 0, width: 1, height: 1, rotate: 30 }])[0]?.rotate).toBe(
      -30
    );
  });

  it('零位移不记录', () => {
    clearLastTransform();
    rememberMove(0, 0);
    expect(getLastTransform()).toBe(null);
  });
});
