/**
 * 设备安全区几何单测（P2-T34-02）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types';
import {
  collectSafeAreaGuideLines,
  insetsToGuideLines
} from './deviceSafeArea';
import {
  matchFramePresetOriented,
  resolveSafeAreaInsets,
  rotateSafeAreaToLandscape,
  swapFrameOrientation
} from './framePresets';

function frame(id: string, width: number, height: number): ComponentSchema {
  return {
    id,
    type: 'frame',
    name: '画板',
    left: 10,
    top: 20,
    width,
    height,
    rotate: 0,
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {}
  };
}

describe('deviceSafeArea / framePresets 横竖屏', () => {
  it('matchFramePresetOriented 识别横屏对调', () => {
    expect(matchFramePresetOriented(393, 852)?.landscape).toBe(false);
    expect(matchFramePresetOriented(852, 393)?.landscape).toBe(true);
    expect(matchFramePresetOriented(852, 393)?.preset.id).toBe('iphone-16');
    expect(matchFramePresetOriented(100, 100)).toBeNull();
  });

  it('rotateSafeAreaToLandscape 映射四边', () => {
    expect(rotateSafeAreaToLandscape({ top: 59, right: 0, bottom: 34, left: 0 })).toEqual({
      top: 0,
      right: 59,
      bottom: 0,
      left: 34
    });
  });

  it('resolveSafeAreaInsets 竖/横', () => {
    const hit = matchFramePresetOriented(393, 852)!;
    const portrait = resolveSafeAreaInsets(hit.preset, false)!;
    expect(portrait.top).toBe(59);
    expect(portrait.bottom).toBe(34);
    const land = resolveSafeAreaInsets(hit.preset, true)!;
    expect(land.right).toBe(59);
    expect(land.left).toBe(34);
  });

  it('swapFrameOrientation 交换边长', () => {
    expect(swapFrameOrientation(393, 852)).toEqual({ width: 852, height: 393 });
  });

  it('insetsToGuideLines 跳过 0 边', () => {
    const lines = insetsToGuideLines(
      { left: 0, top: 0, width: 393, height: 852 },
      { top: 59, right: 0, bottom: 34, left: 0 }
    );
    expect(lines).toHaveLength(2);
    expect(lines.every(l => l.axis === 'y')).toBe(true);
  });

  it('collectSafeAreaGuideLines 只收集命中预设的顶层画板', () => {
    const out: ReturnType<typeof insetsToGuideLines> = [];
    collectSafeAreaGuideLines(
      [
        frame('a', 393, 852),
        frame('b', 1440, 1024),
        frame('d', 360, 800),
        { ...frame('c', 360, 800), parentId: 'a' }
      ],
      out
    );
    // iPhone 16 + Android Compact：各上下两条；桌面无；子节点跳过
    expect(out.length).toBe(4);
  });
});
