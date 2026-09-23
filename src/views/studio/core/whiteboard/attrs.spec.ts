/**
 * 白板属性常量单测（文档 10 §9）。
 * 20260923-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  STICKY_COLOR_PRESETS,
  STICKY_FONT_SIZES,
  STICKY_SHADOW_PRESETS,
  matchStickyShadow,
  readSmoothing,
  snapStickyFontSize
} from './attrs';

describe('whiteboard attrs', () => {
  it('便签 8 色与字号三档齐全', () => {
    expect(STICKY_COLOR_PRESETS).toHaveLength(8);
    expect(STICKY_FONT_SIZES).toEqual([12, 14, 18]);
  });

  it('readSmoothing 钳制 0–1', () => {
    expect(readSmoothing(undefined)).toBe(0.5);
    expect(readSmoothing(0.75)).toBe(0.75);
    expect(readSmoothing(-1)).toBe(0);
    expect(readSmoothing(2)).toBe(1);
    expect(readSmoothing('x')).toBe(0.5);
  });

  it('snapStickyFontSize 就近三档', () => {
    expect(snapStickyFontSize(11)).toBe(12);
    expect(snapStickyFontSize(15)).toBe(14);
    expect(snapStickyFontSize(20)).toBe(18);
    expect(snapStickyFontSize(NaN)).toBe(14);
  });

  it('matchStickyShadow 识别预设', () => {
    expect(matchStickyShadow(undefined)).toBe('none');
    expect(matchStickyShadow([])).toBe('none');
    expect(matchStickyShadow([STICKY_SHADOW_PRESETS.s])).toBe('s');
    expect(matchStickyShadow([{ x: 1, y: 1, blur: 1, spread: 0, color: '#000' }])).toBe(null);
    expect(
      matchStickyShadow([{ ...STICKY_SHADOW_PRESETS.s, color: 'rgba(0,0,0,0.99)' }])
    ).toBe(null);
  });
});
