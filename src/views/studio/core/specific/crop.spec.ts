/**
 * 图片裁剪（D3-3.18）纯函数：矩形校验/钳制/手柄拖拽换算/object-view-box 转换。
 * 20260929-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  CROP_MIN_FRACTION,
  clampRect,
  cropToObjectViewBox,
  dragCropRect,
  fullCropRect,
  readImageCrop,
  worldDeltaToLocal,
  writeImageCrop
} from './crop';

describe('readImageCrop', () => {
  it('无 crops / 空对象 / 缺省索引 → null（不裁剪）', () => {
    expect(readImageCrop(undefined, 0)).toBeNull();
    expect(readImageCrop({}, 0)).toBeNull();
    expect(readImageCrop({ crops: {} }, 0)).toBeNull();
  });

  it('读合法矩形；数字/字符串索引都命中', () => {
    const props = { crops: { 1: { x: 0.1, y: 0.2, w: 0.5, h: 0.4 } } };
    expect(readImageCrop(props, 1)).toEqual({ x: 0.1, y: 0.2, w: 0.5, h: 0.4 });
    expect(readImageCrop(props, 0)).toBeNull();
  });

  it('非法矩形 → null：越界、负尺寸、非数字、类型错误', () => {
    expect(readImageCrop({ crops: { 0: { x: -0.1, y: 0, w: 0.5, h: 0.4 } } }, 0)).toBeNull();
    expect(readImageCrop({ crops: { 0: { x: 0, y: 0, w: 1.2, h: 0.4 } } }, 0)).toBeNull();
    expect(readImageCrop({ crops: { 0: { x: 0, y: 0, w: 0, h: 0.4 } } }, 0)).toBeNull();
    expect(readImageCrop({ crops: { 0: { x: '0', y: 0, w: 0.5, h: 0.4 } } }, 0)).toBeNull();
    expect(readImageCrop({ crops: { 0: 'rect' } }, 0)).toBeNull();
  });
});

describe('writeImageCrop', () => {
  it('写入新索引时保留其它索引', () => {
    const prev = { crops: { 0: { x: 0, y: 0, w: 0.5, h: 0.5 } } };
    const patch = writeImageCrop(prev, 1, { x: 0.2, y: 0.2, w: 0.3, h: 0.3 });
    expect(patch.crops).toEqual({
      0: { x: 0, y: 0, w: 0.5, h: 0.5 },
      1: { x: 0.2, y: 0.2, w: 0.3, h: 0.3 }
    });
  });

  it('无旧 crops 时只含新键；写入前钳制越界值', () => {
    const patch = writeImageCrop(undefined, 0, { x: 0.9, y: 0.9, w: 0.5, h: 0.5 });
    const rect = patch.crops as Record<string, { x: number; y: number; w: number; h: number }>;
    expect(rect['0'].x + rect['0'].w).toBeLessThanOrEqual(1);
    expect(rect['0'].y + rect['0'].h).toBeLessThanOrEqual(1);
  });
});

describe('clampRect', () => {
  it('位置钳到 0~1-w 内', () => {
    expect(clampRect(-0.5, 1.5, 0.5, 0.5)).toEqual({ x: 0, y: 0.5, w: 0.5, h: 0.5 });
  });

  it('最小尺寸下限', () => {
    const r = clampRect(0.5, 0.5, 0.001, 0.001);
    expect(r.w).toBe(CROP_MIN_FRACTION);
    expect(r.h).toBe(CROP_MIN_FRACTION);
  });
});

describe('dragCropRect', () => {
  it('move：整体平移且不越界', () => {
    const moved = dragCropRect({ x: 0.2, y: 0.2, w: 0.3, h: 0.3 }, 'move', 0.6, -0.1);
    expect(moved.x).toBe(0.7);
    expect(moved.y).toBe(0.1);
    expect(moved.w).toBe(0.3);
    expect(moved.h).toBe(0.3);
    // 超出边界被钳制
    const clamped = dragCropRect({ x: 0.9, y: 0.9, w: 0.3, h: 0.3 }, 'move', 0.5, 0.5);
    expect(clamped.x + clamped.w).toBeLessThanOrEqual(1);
    expect(clamped.y + clamped.h).toBeLessThanOrEqual(1);
  });

  it('se：右下角放大宽高', () => {
    const r = dragCropRect({ x: 0.1, y: 0.1, w: 0.3, h: 0.3 }, 'se', 0.2, 0.1);
    expect(r.w).toBeCloseTo(0.5);
    expect(r.h).toBeCloseTo(0.4);
    expect(r.x).toBe(0.1);
    expect(r.y).toBe(0.1);
  });

  it('nw：左上角拖动时 x/y 右移、宽高缩小', () => {
    const r = dragCropRect({ x: 0.3, y: 0.3, w: 0.4, h: 0.4 }, 'nw', 0.1, 0.1);
    expect(r.x).toBeCloseTo(0.4);
    expect(r.y).toBeCloseTo(0.4);
    expect(r.w).toBeCloseTo(0.3);
    expect(r.h).toBeCloseTo(0.3);
  });

  it('拖到最小尺寸不崩溃；越界被钳制', () => {
    const r = dragCropRect({ x: 0.5, y: 0.5, w: 0.3, h: 0.3 }, 'nw', 0.8, 0.8);
    expect(r.w).toBeGreaterThanOrEqual(CROP_MIN_FRACTION);
    expect(r.h).toBeGreaterThanOrEqual(CROP_MIN_FRACTION);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
  });
});

describe('cropToObjectViewBox / fullCropRect', () => {
  it('inset 与归一化矩形一致（top/right/bottom/left 百分数）', () => {
    expect(cropToObjectViewBox({ x: 0.1, y: 0.2, w: 0.5, h: 0.3 })).toBe('inset(20% 40% 50% 10%)');
    expect(cropToObjectViewBox(fullCropRect())).toBe('inset(0% 0% 0% 0%)');
  });
});

describe('worldDeltaToLocal', () => {
  it('无旋转时世界增量按节点宽高归一化', () => {
    expect(worldDeltaToLocal(100, 50, 0, 200, 100)).toEqual({ dx: 0.5, dy: 0.5 });
  });

  it('旋转 90°：局部轴映射成立（局部 x 轴被转到世界正下）', () => {
    // 节点顺时针转 90°：局部 x 轴指向屏幕下方 (0,1)。世界向下拖 1 → 局部 x 增加 1、y 不变。
    const local = worldDeltaToLocal(0, 1, 90, 1, 1);
    expect(local.dx).toBeCloseTo(1, 5);
    expect(local.dy).toBeCloseTo(0, 5);
  });

  it('旋转 45°：R(-θ) 还原可逆（先转后逆回零）', () => {
    const fwd = worldDeltaToLocal(2, 3, 45, 10, 10);
    // 用局部增量反推世界增量应还原：world = R(θ)·local
    const rad = (45 * Math.PI) / 180;
    const lx = fwd.dx * 10;
    const ly = fwd.dy * 10;
    const wx = lx * Math.cos(rad) - ly * Math.sin(rad);
    const wy = lx * Math.sin(rad) + ly * Math.cos(rad);
    expect(wx).toBeCloseTo(2, 5);
    expect(wy).toBeCloseTo(3, 5);
  });

  it('宽高非正数时安全返回零增量', () => {
    expect(worldDeltaToLocal(1, 1, 0, 0, 0)).toEqual({ dx: 0, dy: 0 });
  });
});
