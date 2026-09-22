/**
 * 文本尺寸三态单测（P1-T26-08）。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { TEXT_SIZING_OPTIONS, resolveTextSizing, textSizingForStore } from './sizing';

describe('resolveTextSizing / textSizingForStore', () => {
  it('缺省为固定', () => {
    expect(resolveTextSizing(undefined, undefined)).toBe('fixed');
    expect(resolveTextSizing(null, null)).toBe('fixed');
  });

  it('Figma 三态往返一致', () => {
    for (const mode of ['auto-width', 'auto-height', 'fixed'] as const) {
      const pair = textSizingForStore(mode);
      expect(resolveTextSizing(pair.sizeH, pair.sizeV)).toBe(mode);
    }
  });

  it('自动宽度 = 双 hug', () => {
    expect(textSizingForStore('auto-width')).toEqual({ sizeH: 'hug', sizeV: 'hug' });
  });

  it('自动高度 = 定宽 + hug 高', () => {
    expect(textSizingForStore('auto-height')).toEqual({ sizeH: 'fixed', sizeV: 'hug' });
  });

  it('历史 hug+fixed 按自动宽度回显', () => {
    expect(resolveTextSizing('hug', 'fixed')).toBe('auto-width');
  });

  it('面板选项恰好三态', () => {
    expect(TEXT_SIZING_OPTIONS.map(o => o.value)).toEqual(['auto-width', 'auto-height', 'fixed']);
  });
});
