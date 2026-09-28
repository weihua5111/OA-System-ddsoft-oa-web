/**
 * panelMixed 单测。20260924-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { isUniformRounded } from './panelMixed';

describe('isUniformRounded', () => {
  it('空或单元素为一致', () => {
    expect(isUniformRounded([])).toBe(true);
    expect(isUniformRounded([12.4])).toBe(true);
  });

  it('取整后相同算一致', () => {
    expect(isUniformRounded([10.2, 10.4])).toBe(true);
    expect(isUniformRounded([10, 11])).toBe(false);
  });
});
