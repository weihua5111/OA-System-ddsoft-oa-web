/**
 * 缩放百分点互转不变量。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { MAX_ZOOM, MIN_ZOOM } from './constants';
import {
  clampZoomPercent,
  parseZoomPercentInput,
  percentToZoom,
  zoomPercentBounds,
  zoomToPercent
} from './zoomPercent';

describe('zoomPercent', () => {
  it('bounds 与 MIN/MAX_ZOOM 对齐', () => {
    const { min, max } = zoomPercentBounds();
    expect(min).toBe(Math.round(MIN_ZOOM * 100));
    expect(max).toBe(Math.round(MAX_ZOOM * 100));
  });

  it('整百分点闭环：percent → zoom → percent 不丢档', () => {
    for (const p of [2, 50, 84, 100, 200, 6400]) {
      expect(zoomToPercent(percentToZoom(p))).toBe(clampZoomPercent(p));
    }
  });

  it('越界与非法输入被夹紧 / 拒绝', () => {
    expect(clampZoomPercent(0)).toBe(zoomPercentBounds().min);
    expect(clampZoomPercent(99999)).toBe(zoomPercentBounds().max);
    expect(clampZoomPercent(Number.NaN)).toBe(zoomPercentBounds().min);
    expect(parseZoomPercentInput('84%')).toBe(84);
    expect(parseZoomPercentInput(' 100 ')).toBe(100);
    expect(parseZoomPercentInput('abc')).toBeNull();
  });

  it('zoom 显示舍入与写入对称（常见中间值）', () => {
    expect(zoomToPercent(0.845)).toBe(85);
    expect(percentToZoom(85)).toBeCloseTo(0.85, 6);
  });
});
