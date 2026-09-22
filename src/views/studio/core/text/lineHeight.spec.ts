/**
 * 行高 %/px 双模式单测（P1-T26-09）。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  LINE_HEIGHT_RATIO_DEFAULT,
  clampLineHeightRatio,
  lineHeightFromDisplay,
  lineHeightToDisplay
} from './lineHeight';

describe('clampLineHeightRatio', () => {
  it('缺省与非法回退默认', () => {
    expect(clampLineHeightRatio(Number.NaN)).toBe(LINE_HEIGHT_RATIO_DEFAULT);
    expect(clampLineHeightRatio(Infinity)).toBe(LINE_HEIGHT_RATIO_DEFAULT);
  });

  it('钳到 0.5–10', () => {
    expect(clampLineHeightRatio(0.1)).toBe(0.5);
    expect(clampLineHeightRatio(20)).toBe(10);
    expect(clampLineHeightRatio(1.5)).toBe(1.5);
  });
});

describe('lineHeightToDisplay / fromDisplay', () => {
  it('% 与倍数互转（150% ≡ 1.5）', () => {
    expect(lineHeightToDisplay(1.5, '%', 14)).toBe(150);
    expect(lineHeightFromDisplay(150, '%', 14)).toBe(1.5);
  });

  it('px 与倍数互转', () => {
    expect(lineHeightToDisplay(1.5, 'px', 14)).toBe(21);
    expect(lineHeightFromDisplay(21, 'px', 14)).toBe(1.5);
  });

  it('往返不漂', () => {
    const ratio = 1.2;
    for (const unit of ['%', 'px'] as const) {
      const shown = lineHeightToDisplay(ratio, unit, 16);
      expect(lineHeightFromDisplay(shown, unit, 16)).toBeCloseTo(ratio, 5);
    }
  });

  it('px 录入过小被钳到 0.5', () => {
    expect(lineHeightFromDisplay(1, 'px', 14)).toBe(0.5);
  });
});
