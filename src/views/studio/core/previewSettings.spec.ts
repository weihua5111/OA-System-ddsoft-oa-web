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

  it('全屏占满（画布尺寸未知时退回铺满窗口）', () => {
    expect(previewFrameStyle(DEFAULT_PAGE_PREVIEW as typeof DEFAULT_PAGE_PREVIEW & object, 1)).toEqual({
      width: '100%',
      height: '100%',
      maxWidth: '100%',
      maxHeight: '100%'
    });
  });

  /**
   * 20261008-chenweihua
   * 预览按画布 100% 显示：画框必须容得下画布，且**不能**再挂 max-width/max-height:100%，
   * 否则小窗口下画框被压缩、画布被迫缩小，100% 就守不住了。
   */
  it('全屏 = 画布 100% 尺寸，且放开 max 限制', () => {
    const canvas = { width: 1280, height: 720 };
    expect(previewFrameStyle(DEFAULT_PAGE_PREVIEW as typeof DEFAULT_PAGE_PREVIEW & object, 16 / 9, canvas)).toEqual({
      width: '1280px',
      height: '720px',
      maxWidth: 'none',
      maxHeight: 'none'
    });
    // 换一个画布尺寸同样成立（尺寸由画布属性决定，代码不猜）
    expect(
      previewFrameStyle(DEFAULT_PAGE_PREVIEW as typeof DEFAULT_PAGE_PREVIEW & object, 1.6, {
        width: 1440,
        height: 900
      })
    ).toEqual({
      width: '1440px',
      height: '900px',
      maxWidth: 'none',
      maxHeight: 'none'
    });
  });

  /**
   * 20261008-chenweihua
   * 「指定高宽」填小值曾把整张画布塞进 100×100 的框、缩成缩略图
   * （用户看到"预览怎么那么小"）。现在 px 值只作为下限。
   */
  it('指定高宽的像素值钳到不小于画布（= 画布 100%）', () => {
    const tiny = resolvePagePreview({
      contentMode: 'canvas',
      layout: 'fixedSize',
      width: { value: 100, unit: 'px' },
      height: { value: 100, unit: 'px' }
    });
    const canvas = { width: 1280, height: 720 };
    expect(previewFrameStyle(tiny, 16 / 9, canvas)).toEqual({
      width: '1280px',
      height: '720px',
      maxWidth: 'none',
      maxHeight: 'none'
    });

    // 填得比画布大：按用户填的显示，居中留白
    const bigger = resolvePagePreview({
      contentMode: 'canvas',
      layout: 'fixedSize',
      width: { value: 2000, unit: 'px' },
      height: { value: 1200, unit: 'px' }
    });
    expect(previewFrameStyle(bigger, 16 / 9, canvas).width).toBe('2000px');
    expect(previewFrameStyle(bigger, 16 / 9, canvas).height).toBe('1200px');

    // 高填小、宽用百分比：只有 px 那一侧被钳，百分比原样透出
    const mixed = resolvePagePreview({
      contentMode: 'canvas',
      layout: 'fixedSize',
      width: { value: 80, unit: '%' },
      height: { value: 50, unit: 'px' }
    });
    const mixedStyle = previewFrameStyle(mixed, 16 / 9, canvas);
    expect(mixedStyle.width).toBe('80%');
    expect(mixedStyle.height).toBe('720px');
  });

  it('画布尺寸缺失时退回旧行为（不做下限钳制）', () => {
    const tiny = resolvePagePreview({
      contentMode: 'canvas',
      layout: 'fixedSize',
      width: { value: 100, unit: 'px' },
      height: { value: 100, unit: 'px' }
    });
    expect(previewFrameStyle(tiny, 2).width).toBe('100px');
    expect(previewFrameStyle(tiny, 2, { width: 0, height: 0 }).width).toBe('100px');
  });
});
