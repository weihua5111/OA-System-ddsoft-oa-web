/**
 * WCAG 对比度单测（P1-T27-05）。
 * 20260922-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { contrastRatio, contrastReport, relativeLuminance, resolveContrastBackground } from './contrast';

describe('contrast', () => {
  it('黑白 = 21:1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
  });

  it('同色 ≈ 1:1', () => {
    expect(contrastRatio('#336699', '#336699')).toBeCloseTo(1, 5);
  });

  it('非法色返回 null', () => {
    expect(contrastRatio('not-a-color', '#fff')).toBeNull();
    expect(contrastReport('#000', 'nope')).toBeNull();
  });

  it('AA / AAA 分级（普通文本）', () => {
    const pass = contrastReport('#000000', '#ffffff')!;
    expect(pass.normal).toBe('AAA');
    expect(pass.large).toBe('AAA');
    expect(pass.label).toBe('21.0:1');

    // #888 ≈ 3.5:1 — 大文本 AA，普通 fail
    const mid = contrastReport('#888888', '#ffffff')!;
    expect(mid.ratio).toBeGreaterThan(3);
    expect(mid.ratio).toBeLessThan(4.5);
    expect(mid.large).toBe('AA');
    expect(mid.normal).toBe('fail');
  });

  it('resolveContrastBackground 优先级', () => {
    expect(resolveContrastBackground({ fillColor: '#abc' })).toBe('#abc');
    expect(
      resolveContrastBackground({
        parentFillColor: '#111',
        pageBackground: { type: 'solid', color: '#eee' }
      })
    ).toBe('#111');
    expect(resolveContrastBackground({ pageBackground: { type: 'solid', color: '#eee' } })).toBe('#eee');
    expect(resolveContrastBackground({ pageBackground: { type: 'grid', bg: '#f5f5f5' } })).toBe('#f5f5f5');
    expect(resolveContrastBackground({})).toBe('#ffffff');
  });
});
