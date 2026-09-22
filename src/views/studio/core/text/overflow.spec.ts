/**
 * 文本溢出归一化与中间切分单测（P1-T26-07）。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  TEXT_OVERFLOW_OPTIONS,
  resolveTextOverflow,
  splitMiddleEllipsis,
  textOverflowForStore
} from './overflow';

describe('resolveTextOverflow', () => {
  it('缺省为结尾省略', () => {
    expect(resolveTextOverflow(undefined)).toBe('ellipsis');
    expect(resolveTextOverflow(null)).toBe('ellipsis');
    expect(resolveTextOverflow('')).toBe('ellipsis');
    expect(resolveTextOverflow('unknown')).toBe('ellipsis');
  });

  it('旧 clip 归一为 wrap', () => {
    expect(resolveTextOverflow('clip')).toBe('wrap');
  });

  it('五态原样通过且写盘不产出 clip', () => {
    for (const m of ['wrap', 'ellipsis', 'middle', 'cut', 'visible'] as const) {
      expect(resolveTextOverflow(m)).toBe(m);
      expect(textOverflowForStore(m)).toBe(m);
    }
  });

  it('面板选项恰好覆盖五态且无历史 clip', () => {
    expect(TEXT_OVERFLOW_OPTIONS.map(o => o.value)).toEqual([
      'wrap',
      'ellipsis',
      'middle',
      'cut',
      'visible'
    ]);
    expect(TEXT_OVERFLOW_OPTIONS.some(o => (o.value as string) === 'clip')).toBe(false);
  });
});

describe('splitMiddleEllipsis', () => {
  it('空串两半皆空', () => {
    expect(splitMiddleEllipsis('')).toEqual({ start: '', end: '' });
  });

  it('偶数长度对半分', () => {
    expect(splitMiddleEllipsis('abcd')).toEqual({ start: 'ab', end: 'cd' });
  });

  it('奇数长度前半多一字', () => {
    expect(splitMiddleEllipsis('abc')).toEqual({ start: 'ab', end: 'c' });
  });
});
