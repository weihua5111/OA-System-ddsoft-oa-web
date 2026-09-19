/**
 * 约束销钉单测（M8 二期硬化）。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { hPinState, toggleHorizontalPin, toggleVerticalPin, vPinState } from './pins';

describe('toggleHorizontalPin', () => {
  it('左+右 → leftRight；再点左只留右', () => {
    expect(toggleHorizontalPin('left', 'right')).toBe('leftRight');
    expect(toggleHorizontalPin('leftRight', 'left')).toBe('right');
  });

  it('中心 / 缩放互斥，再点回退 left', () => {
    expect(toggleHorizontalPin('left', 'center')).toBe('center');
    expect(toggleHorizontalPin('center', 'center')).toBe('left');
    expect(toggleHorizontalPin('left', 'scale')).toBe('scale');
    expect(toggleHorizontalPin('scale', 'scale')).toBe('left');
  });

  it('从 scale 点边销切到边', () => {
    expect(toggleHorizontalPin('scale', 'left')).toBe('left');
    expect(toggleHorizontalPin('scale', 'right')).toBe('right');
  });
});

describe('toggleVerticalPin', () => {
  it('上+下 → topBottom', () => {
    expect(toggleVerticalPin('top', 'bottom')).toBe('topBottom');
    expect(toggleVerticalPin('topBottom', 'bottom')).toBe('top');
  });
});

describe('pin state 回显', () => {
  it('leftRight 双亮', () => {
    expect(hPinState('leftRight')).toEqual({
      left: true,
      right: true,
      center: false,
      scale: false
    });
  });

  it('center 只亮中心', () => {
    expect(vPinState('center')).toEqual({
      top: false,
      bottom: false,
      center: true,
      scale: false
    });
  });
});
