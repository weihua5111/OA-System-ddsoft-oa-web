/**
 * 页级预览设置纯函数单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAGE_PREVIEW,
  canonicalizeLayout,
  normalizePagePreview,
  previewFrameStyle,
  resolvePagePreview
} from './previewSettings';

describe('previewSettings', () => {
  it('缺省 resolve 为预览页面 + 全屏', () => {
    expect(resolvePagePreview(undefined)).toEqual(DEFAULT_PAGE_PREVIEW);
    expect(normalizePagePreview(null)).toBeNull();
  });

  it('旧 fixedWidth/fixedHeight 归一为 fixedSize', () => {
    expect(canonicalizeLayout('fixedWidth')).toBe('fixedSize');
    expect(
      normalizePagePreview({
        contentMode: 'canvas',
        layout: 'fixedWidth',
        width: { value: 80, unit: '%' }
      })
    ).toEqual({
      contentMode: 'canvas',
      layout: 'fixedSize',
      width: { value: 80, unit: '%' },
      height: { value: 100, unit: '%' }
    });
  });

  it('脏数据回落合法枚举与尺寸', () => {
    expect(
      normalizePagePreview({
        contentMode: 'nope',
        layout: 'fixedSize',
        width: { value: -10, unit: 'em' }
      })
    ).toEqual({
      contentMode: 'page',
      layout: 'fixedSize',
      width: { value: 0, unit: 'px' },
      height: { value: 100, unit: '%' }
    });
  });

  it('指定高宽双尺寸生成 frame style', () => {
    const s = resolvePagePreview({
      contentMode: 'canvas',
      layout: 'fixedSize',
      width: { value: 80, unit: '%' },
      height: { value: 60, unit: '%' }
    });
    expect(s.layout).toBe('fixedSize');
    expect(previewFrameStyle(s, 2)).toEqual({
      width: '80%',
      height: '60%',
      maxWidth: '100%',
      maxHeight: '100%'
    });
  });

  it('全屏占满', () => {
    expect(previewFrameStyle(DEFAULT_PAGE_PREVIEW as typeof DEFAULT_PAGE_PREVIEW & object, 1)).toEqual({
      width: '100%',
      height: '100%',
      maxWidth: '100%',
      maxHeight: '100%'
    });
  });
});
