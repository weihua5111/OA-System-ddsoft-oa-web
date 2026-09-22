/**
 * 文本溢出归一化单测。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { resolveTextOverflow, textOverflowForStore } from './overflow';

describe('resolveTextOverflow', () => {
  it('缺省为结尾省略', () => {
    expect(resolveTextOverflow(undefined)).toBe('ellipsis');
    expect(resolveTextOverflow(null)).toBe('ellipsis');
    expect(resolveTextOverflow('')).toBe('ellipsis');
  });

  it('旧 clip 归一为 wrap', () => {
    expect(resolveTextOverflow('clip')).toBe('wrap');
  });

  it('五态原样通过', () => {
    for (const m of ['wrap', 'ellipsis', 'middle', 'cut', 'visible'] as const) {
      expect(resolveTextOverflow(m)).toBe(m);
      expect(textOverflowForStore(m)).toBe(m);
    }
  });
});
