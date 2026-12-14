/**
 * 颜色格式 / 渐变预设 / 吸管单测。20260923-chenweihua
 */

import { describe, expect, it, vi } from 'vitest';
import {
  commitColorText,
  formatByColorFormat,
  hslToRgba,
  nextColorFormat,
  parseColorFormatInput,
  rgbaToHsb,
  rgbaToHsl
} from './colorFormat';
import { GRADIENT_PRESETS } from './gradientPresets';
import { isEyeDropperSupported, pickScreenColor } from './eyedropper';

describe('colorFormat', () => {
  it('nextColorFormat 循环', () => {
    expect(nextColorFormat('hex')).toBe('rgb');
    expect(nextColorFormat('hsb')).toBe('hex');
  });

  it('HSL 往返近似', () => {
    const src = { r: 13, g: 153, b: 255, a: 1 };
    const hsl = rgbaToHsl(src);
    const back = hslToRgba(hsl.h, hsl.s, hsl.l, hsl.a);
    expect(Math.abs(back.r - src.r)).toBeLessThanOrEqual(1);
    expect(Math.abs(back.g - src.g)).toBeLessThanOrEqual(1);
    expect(Math.abs(back.b - src.b)).toBeLessThanOrEqual(1);
  });

  it('format/parse rgb hsl hsb', () => {
    const c = { r: 255, g: 0, b: 0, a: 1 };
    expect(formatByColorFormat(c, 'hex')).toBe('#ff0000');
    expect(formatByColorFormat(c, 'rgb')).toBe('rgb(255, 0, 0)');
    expect(parseColorFormatInput('hsl(0, 100%, 50%)')?.r).toBe(255);
    expect(parseColorFormatInput('hsb(0, 100%, 100%)')?.r).toBe(255);
    expect(commitColorText('rgb(0, 128, 255)')).toBe('#0080ff');
  });

  it('HSB 纯白饱和度为 0', () => {
    expect(rgbaToHsb({ r: 255, g: 255, b: 255, a: 1 })).toMatchObject({ s: 0, b: 100 });
  });
});

describe('gradientPresets', () => {
  it('恰 12 套且每套至少两色标', () => {
    expect(GRADIENT_PRESETS).toHaveLength(12);
    for (const p of GRADIENT_PRESETS) {
      expect(p.stops.length).toBeGreaterThanOrEqual(2);
      expect(p.id).toBeTruthy();
    }
  });
});

describe('eyedropper', () => {
  it('无 EyeDropper 时 unsupported（jsdom）', async () => {
    expect(isEyeDropperSupported()).toBe(false);
    await expect(pickScreenColor()).resolves.toEqual({ ok: false, reason: 'unsupported' });
  });

  it('成功取色后统一为小写 HEX', async () => {
    vi.stubGlobal(
      'EyeDropper',
      // EyeDropper 是无状态的全局构造器桩，取色方法不碰 this，故对本块豁免 class-methods-use-this
      /* eslint-disable class-methods-use-this */
      class {
        open = () => Promise.resolve({ sRGBHex: '#A1B2C3' });
      }
      /* eslint-enable class-methods-use-this */
    );
    try {
      await expect(pickScreenColor()).resolves.toEqual({ ok: true, color: '#a1b2c3' });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('用户取消返回 aborted', async () => {
    vi.stubGlobal(
      'EyeDropper',
      /* eslint-disable class-methods-use-this */
      class {
        open = () => {
          const err = new Error('cancel');
          err.name = 'AbortError';
          return Promise.reject(err);
        };
      }
      /* eslint-enable class-methods-use-this */
    );
    try {
      await expect(pickScreenColor()).resolves.toEqual({ ok: false, reason: 'aborted' });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('非法色值返回 failed', async () => {
    vi.stubGlobal(
      'EyeDropper',
      /* eslint-disable class-methods-use-this */
      class {
        open = () => Promise.resolve({ sRGBHex: 'not-a-color' });
      }
      /* eslint-enable class-methods-use-this */
    );
    try {
      await expect(pickScreenColor()).resolves.toEqual({ ok: false, reason: 'failed' });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
