/**
 * panelNumber 单测。20260924-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  clampPanelNumber,
  formatPanelNumber,
  parsePanelNumber,
  scrubUnitDelta,
  stepUnitDelta
} from './panelNumber';

describe('panelNumber', () => {
  it('scrub / step 灵敏度', () => {
    expect(scrubUnitDelta(3, false, false)).toBe(3);
    expect(scrubUnitDelta(3, true, false)).toBe(30);
    expect(scrubUnitDelta(3, false, true)).toBeCloseTo(0.3);
    expect(stepUnitDelta(1, false, false)).toBe(1);
    expect(stepUnitDelta(-1, true, false)).toBe(-10);
  });

  it('format / parse / clamp', () => {
    expect(formatPanelNumber(12.5)).toBe('12.5');
    expect(formatPanelNumber(12)).toBe('12');
    expect(parsePanelNumber(' 8.2 ')).toBe(8.2);
    expect(parsePanelNumber('')).toBe(null);
    expect(clampPanelNumber(0, 1, 100)).toBe(1);
    expect(clampPanelNumber(200, 1, 100)).toBe(100);
  });
});
