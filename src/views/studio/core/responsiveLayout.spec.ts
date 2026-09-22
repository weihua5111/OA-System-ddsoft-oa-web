/**
 * 视口分档单测（P1-T27-09）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  isTierManagedWidth,
  resolveLayoutTier,
  tierSuggestedWidth,
  STUDIO_PANEL_WIDTH_SPACIOUS,
  STUDIO_PANEL_WIDTH_STANDARD,
  STUDIO_UNSUPPORTED_MESSAGE
} from './responsiveLayout';

describe('responsiveLayout', () => {
  it('断点边界', () => {
    expect(resolveLayoutTier(1279)).toBe('blocked');
    expect(resolveLayoutTier(1280)).toBe('compact');
    expect(resolveLayoutTier(1599)).toBe('compact');
    expect(resolveLayoutTier(1600)).toBe('standard');
    expect(resolveLayoutTier(1920)).toBe('standard');
    expect(resolveLayoutTier(1921)).toBe('spacious');
  });

  it('建议宽度', () => {
    expect(tierSuggestedWidth('blocked')).toBeNull();
    expect(tierSuggestedWidth('compact')).toBe(STUDIO_PANEL_WIDTH_STANDARD);
    expect(tierSuggestedWidth('standard')).toBe(STUDIO_PANEL_WIDTH_STANDARD);
    expect(tierSuggestedWidth('spacious')).toBe(STUDIO_PANEL_WIDTH_SPACIOUS);
  });

  it('档位托管宽 vs 用户自定义', () => {
    expect(isTierManagedWidth(260, 260)).toBe(true);
    expect(isTierManagedWidth(240, 260)).toBe(true);
    expect(isTierManagedWidth(280, 260)).toBe(true);
    expect(isTierManagedWidth(250, 260)).toBe(false);
  });

  it('不支持文案', () => {
    expect(STUDIO_UNSUPPORTED_MESSAGE).toContain('1280');
  });
});
