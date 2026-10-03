/**
 * 画板预设尺寸库单测。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  FRAME_PRESET_CATEGORY_ORDER,
  FRAME_SIZE_PRESETS,
  clampFrameSide,
  groupFramePresetsByCategory,
  isFramePresetTarget,
  matchFramePreset,
  resolveFramePresetSelectValue,
  shouldRenameFrameForPreset
} from './framePresets';

describe('framePresets', () => {
  it('覆盖四类设备且 id 唯一', () => {
    const cats = new Set(FRAME_SIZE_PRESETS.map(p => p.category));
    for (const c of FRAME_PRESET_CATEGORY_ORDER) {
      expect(cats.has(c)).toBe(true);
    }
    const ids = FRAME_SIZE_PRESETS.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('matchFramePreset 精确命中宽高', () => {
    const hit = matchFramePreset(393, 852);
    expect(hit?.id).toBe('iphone-16');
    expect(matchFramePreset(100, 100)).toBeNull();
  });

  it('resolveFramePresetSelectValue 横屏仍回预设 id', () => {
    expect(resolveFramePresetSelectValue([{ width: 852, height: 393 }])).toBe('iphone-16');
  });

  it('groupFramePresetsByCategory 顺序与过滤空组', () => {
    const groups = groupFramePresetsByCategory();
    expect(groups.map(g => g.category)).toEqual([...FRAME_PRESET_CATEGORY_ORDER]);
    expect(groups.every(g => g.items.length > 0)).toBe(true);
  });

  it('clampFrameSide 收边', () => {
    expect(clampFrameSide(Number.NaN)).toBe(1);
    expect(clampFrameSide(0)).toBe(1);
    expect(clampFrameSide(99999)).toBe(8192);
    expect(clampFrameSide(390.6)).toBe(391);
  });

  it('isFramePresetTarget 仅 frame / frameBoard', () => {
    expect(isFramePresetTarget('frame')).toBe(true);
    expect(isFramePresetTarget('frameBoard')).toBe(true);
    expect(isFramePresetTarget('rect')).toBe(false);
  });

  it('shouldRenameFrameForPreset 保护手写名', () => {
    expect(shouldRenameFrameForPreset('', 'frame')).toBe(true);
    expect(shouldRenameFrameForPreset('frame', 'frame')).toBe(true);
    expect(shouldRenameFrameForPreset('画框', 'frame')).toBe(true);
    expect(shouldRenameFrameForPreset('iPhone 16', 'frame')).toBe(true);
    expect(shouldRenameFrameForPreset('登录页', 'frame')).toBe(false);
  });

  it('resolveFramePresetSelectValue：混选尺寸回自定义', () => {
    expect(resolveFramePresetSelectValue([])).toBe('custom');
    expect(resolveFramePresetSelectValue([{ width: 393, height: 852 }])).toBe('iphone-16');
    expect(
      resolveFramePresetSelectValue([
        { width: 393, height: 852 },
        { width: 1440, height: 1024 }
      ])
    ).toBe('custom');
    expect(resolveFramePresetSelectValue([{ width: 100, height: 100 }])).toBe('custom');
  });
});
