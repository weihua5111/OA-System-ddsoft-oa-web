/**
 * 图片滤镜参数内核单测（A3，20261005-chenweihua）
 *
 * 守四件事：
 *   ① 脏数据不许把渲染带崩：非对象、非法字符串、越界数值一律当未设置或夹紧；
 *   ② 「中性 = 未启用」判定必须与写入侧一致，否则拖回原位仍会重算整张图，
 *      或者明明设了参数却不生效；
 *   ③ 缓存签名只由参数决定，与对象键序无关 —— 每次 readImageFilters 都会产出新对象，
 *      签名不稳会让缓存永不命中；
 *   ④ 降级路径只输出 CSS filter 真能表达的那部分，读不到像素的（卷积、胶片色调）
 *      如实为空，不假装生效。
 *
 * 不覆盖：位图构建（需要真实 canvas 与 fabric 编码，属于渲染链路，
 * 由 engine 侧的手工验证与打包后的人工走查兜底）。
 */

import { describe, expect, it } from 'vitest';
import {
  EMBOSS_MATRIX,
  SHARPEN_MATRIX,
  hasActiveImageFilters,
  imageFilterFallbackCss,
  imageFilterKey,
  peekFilteredImage,
  readImageFilters
} from './imageFilters';

describe('readImageFilters', () => {
  it('props 缺失、filters 不是对象时按未启用处理', () => {
    expect(readImageFilters(undefined)).toEqual({});
    expect(readImageFilters({})).toEqual({});
    expect(readImageFilters({ filters: null })).toEqual({});
    expect(readImageFilters({ filters: 'x' })).toEqual({});
  });

  it('数值越界夹紧到面板范围，模糊按 fabric 契约停在 0~1', () => {
    expect(readImageFilters({ filters: { blur: -1 } })).toEqual({ blur: 0 });
    expect(readImageFilters({ filters: { blur: 5 } })).toEqual({ blur: 1 });
    expect(readImageFilters({ filters: { brightness: -3 } })).toEqual({ brightness: -1 });
    expect(readImageFilters({ filters: { hue: 9 } })).toEqual({ hue: 2 });
    expect(readImageFilters({ filters: { noise: 5000 } })).toEqual({ noise: 1000 });
    expect(readImageFilters({ filters: { pixelate: 99 } })).toEqual({ pixelate: 20 });
  });

  it('非法类型与非 true 的开关一律丢弃', () => {
    expect(readImageFilters({ filters: { brightness: '0.5', contrast: Number.NaN, blur: Infinity } })).toEqual({});
    expect(readImageFilters({ filters: { invert: 1, sharpen: 'true', sepia: false } })).toEqual({});
    expect(readImageFilters({ filters: { grayscaleMode: 'rainbow' } })).toEqual({});
    expect(readImageFilters({ filters: { grayscaleMode: 'luminosity' } })).toEqual({ grayscaleMode: 'luminosity' });
  });

  it('17 项参数能整体还原（8 个数值 + 3 个灰度 + 10 个开关减去 1 个灰度模式）', () => {
    const props = {
      filters: {
        blur: 0.5,
        brightness: 0.2,
        contrast: -0.2,
        saturation: 0.3,
        vibrance: 0.4,
        hue: 1.5,
        noise: 300,
        pixelate: 6,
        grayscaleMode: 'average',
        invert: true,
        sharpen: true,
        emboss: true,
        sepia: true,
        blackWhite: true,
        brownie: true,
        vintage: true,
        technicolor: true,
        kodachrome: true,
        polaroid: true
      }
    };
    expect(readImageFilters(props)).toEqual(props.filters);
  });
});

describe('hasActiveImageFilters', () => {
  it('空参数与全中性值都判为未启用', () => {
    expect(hasActiveImageFilters({})).toBe(false);
    expect(hasActiveImageFilters({ blur: 0, brightness: 0, contrast: 0, saturation: 0 })).toBe(false);
    expect(hasActiveImageFilters({ vibrance: 0, hue: 0, noise: 0 })).toBe(false);
  });

  it('像素化 0~1 与关闭等效，从 2 起才算启用', () => {
    expect(hasActiveImageFilters({ pixelate: 0 })).toBe(false);
    expect(hasActiveImageFilters({ pixelate: 1 })).toBe(false);
    expect(hasActiveImageFilters({ pixelate: 2 })).toBe(true);
  });

  it('负值也是有效参数（亮度/对比度/饱和度/鲜艳/色相）', () => {
    expect(hasActiveImageFilters({ brightness: -0.01 })).toBe(true);
    expect(hasActiveImageFilters({ hue: -2 })).toBe(true);
    expect(hasActiveImageFilters({ blur: 0.01 })).toBe(true);
    expect(hasActiveImageFilters({ noise: 100 })).toBe(true);
  });

  it('灰度模式与 10 个开关任一为真即启用', () => {
    expect(hasActiveImageFilters({ grayscaleMode: 'average' })).toBe(true);
    for (const key of [
      'invert',
      'sharpen',
      'emboss',
      'sepia',
      'blackWhite',
      'brownie',
      'vintage',
      'technicolor',
      'kodachrome',
      'polaroid'
    ] as const) {
      expect(hasActiveImageFilters({ [key]: true })).toBe(true);
    }
  });
});

describe('imageFilterKey', () => {
  it('同一组参数无论对象键序如何都得到同一签名', () => {
    const a = imageFilterKey('a.png', { brightness: 0.2, blur: 0.5, sepia: true });
    const b = imageFilterKey('a.png', { sepia: true, blur: 0.5, brightness: 0.2 });
    expect(a).toBe(b);
  });

  it('图源或任一参数不同即签名不同，缺省与显式中性值等价', () => {
    expect(imageFilterKey('a.png', {})).toBe(imageFilterKey('a.png', { blur: 0 }));
    expect(imageFilterKey('a.png', {})).not.toBe(imageFilterKey('b.png', {}));
    expect(imageFilterKey('a.png', { brightness: 0.2 })).not.toBe(imageFilterKey('a.png', { brightness: 0.3 }));
    expect(imageFilterKey('a.png', { sepia: true })).not.toBe(imageFilterKey('a.png', { sepia: false }));
  });
});

describe('imageFilterFallbackCss', () => {
  it('中性或 CSS 表达不了的参数（卷积、胶片色调）输出空串，不假装生效', () => {
    expect(imageFilterFallbackCss({})).toBe('');
    expect(imageFilterFallbackCss({ sharpen: true, emboss: true, vintage: true, kodachrome: true })).toBe('');
  });

  it('CSS 能表达的部分按与 fabric 同向的近似换算', () => {
    expect(imageFilterFallbackCss({ blur: 0.5 })).toBe('blur(0.5px)');
    expect(imageFilterFallbackCss({ brightness: 0.2 })).toBe('brightness(1.2)');
    expect(imageFilterFallbackCss({ contrast: -0.25 })).toBe('contrast(0.75)');
    expect(imageFilterFallbackCss({ saturation: 0.5 })).toBe('saturate(1.5)');
    expect(imageFilterFallbackCss({ hue: 1 })).toBe('hue-rotate(180deg)');
    expect(imageFilterFallbackCss({ grayscaleMode: 'lightness', sepia: true, invert: true })).toBe(
      'grayscale(1) sepia(1) invert(1)'
    );
  });

  it('亮度/对比度/饱和度打到负端时不会产出非法 CSS 数值', () => {
    expect(imageFilterFallbackCss({ brightness: -1 })).toBe('brightness(0)');
    expect(imageFilterFallbackCss({ saturation: -1 })).toBe('saturate(0)');
  });
});

describe('peekFilteredImage', () => {
  it('无图源或参数中性时返回 null，让调用方走原图路径', () => {
    expect(peekFilteredImage('', { blur: 0.5 })).toBeNull();
    expect(peekFilteredImage('a.png', {})).toBeNull();
    expect(peekFilteredImage('a.png', { pixelate: 1 })).toBeNull();
  });

  it('参数有效但尚未构建时也返回 null，不阻塞绘制', () => {
    expect(peekFilteredImage('never-built.png', { sepia: true })).toBeNull();
  });
});

describe('滤镜矩阵常量', () => {
  it('与 design 的卷积矩阵逐值一致', () => {
    expect(SHARPEN_MATRIX).toEqual([0, -1, 0, -1, 5, -1, 0, -1, 0]);
    expect(EMBOSS_MATRIX).toEqual([1, 1, 1, 1, 0.7, -1, -1, -1, -1]);
  });
});
