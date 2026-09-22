/**
 * 字体回退链与缺字提示单测（P1-T26-10）。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TEXT_FONT,
  TEXT_FONT_FALLBACKS,
  cssFontFamily,
  isFontFamilyAvailable,
  missingFontFamilyHint,
  missingFontWeightHint
} from './fontStack';

describe('cssFontFamily', () => {
  it('缺省主字体接完整回退链', () => {
    const css = cssFontFamily(undefined);
    expect(css.startsWith('"PingFang SC"') || css.startsWith('PingFang')).toBe(true);
    for (const f of TEXT_FONT_FALLBACKS) {
      expect(css).toContain(f === 'system-ui' || f === 'sans-serif' ? f : f);
    }
  });

  it('主字体去重，不重复出现在回退段', () => {
    const css = cssFontFamily('PingFang SC');
    const matches = css.match(/PingFang SC/g) ?? [];
    expect(matches.length).toBe(1);
  });

  it('含空格族名加引号', () => {
    expect(cssFontFamily('Source Han Sans SC')).toMatch(/^"Source Han Sans SC"/);
  });

  it('默认常量与面板缺省一致', () => {
    expect(DEFAULT_TEXT_FONT).toBe('PingFang SC');
  });
});

describe('isFontFamilyAvailable / hints', () => {
  it('通用族恒可用', () => {
    expect(isFontFamilyAvailable('system-ui', () => false)).toBe(true);
    expect(missingFontFamilyHint('sans-serif', () => false)).toBe('');
  });

  it('探测失败时给出缺字提示', () => {
    const hint = missingFontFamilyHint('Totally Fake Font', () => false);
    expect(hint).toContain('Totally Fake Font');
    expect(hint).toContain('回退链');
  });

  it('探测成功无提示', () => {
    expect(missingFontFamilyHint('Inter', () => true)).toBe('');
  });

  it('字重不可用提示', () => {
    expect(missingFontWeightHint('Inter', 900, () => false)).toContain('字重');
    expect(missingFontWeightHint('Inter', 400, () => true)).toBe('');
  });
});
