/**
 * 画布尺寸预设单测。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { clampCanvasSide, matchCanvasPreset } from './canvasPresets';
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH, MAX_CANVAS_SIZE, MIN_CANVAS_SIZE } from './constants';

describe('canvasPresets', () => {
  it('clampCanvasSide 收边并取整', () => {
    expect(clampCanvasSide(100.6)).toBe(101);
    expect(clampCanvasSide(0)).toBe(MIN_CANVAS_SIZE);
    expect(clampCanvasSide(99999)).toBe(MAX_CANVAS_SIZE);
    expect(clampCanvasSide(Number.NaN)).toBe(MIN_CANVAS_SIZE);
  });

  it('matchCanvasPreset 命中默认桌面尺寸', () => {
    const hit = matchCanvasPreset(DEFAULT_CANVAS_WIDTH, DEFAULT_CANVAS_HEIGHT);
    expect(hit?.id).toBe('desktop-1440');
    expect(matchCanvasPreset(1, 1)).toBeNull();
  });
});
