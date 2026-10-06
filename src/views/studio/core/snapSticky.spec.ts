/**
 * 吸附滞回单测。
 *
 * 重点验证两件事：① 已吸附时阈值确实放宽（滞回带生效）；
 * ② 分轴独立—— 一轴吸住不影响另一轴。
 * 20261006-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { SNAP_RELEASE_SCREEN, SNAP_THRESHOLD_SCREEN } from './constants';
import { axisThreshold, createSnapSticky, updateSticky } from './snapSticky';

describe('core/snapSticky 吸附滞回', () => {
  it('未吸附时用进入阈值，已吸附时用更宽的释放阈值', () => {
    const z = 1;
    expect(axisThreshold(false, z)).toBe(SNAP_THRESHOLD_SCREEN);
    expect(axisThreshold(true, z)).toBe(SNAP_RELEASE_SCREEN);
    // 滞回带成立：释放阈值必须严格大于进入阈值，否则滞回无效
    expect(SNAP_RELEASE_SCREEN).toBeGreaterThan(SNAP_THRESHOLD_SCREEN);
  });

  it('阈值同样按 zoom 换算到世界坐标', () => {
    expect(axisThreshold(false, 2)).toBe(SNAP_THRESHOLD_SCREEN / 2);
    expect(axisThreshold(true, 2)).toBe(SNAP_RELEASE_SCREEN / 2);
    // zoom 为 0（除零保护）不应产生 Infinity/NaN
    expect(Number.isFinite(axisThreshold(true, 0))).toBe(true);
  });

  it('有修正量即视为该轴已吸附', () => {
    const s = createSnapSticky();
    updateSticky({ dx: 0, dy: -2.5 }, s);
    expect(s.y).toBe(true);
    expect(s.x).toBe(false);
  });

  it('分轴独立：X 吸住不影响 Y 的阈值选择', () => {
    const s = createSnapSticky();
    updateSticky({ dx: 1.5, dy: 0 }, s);
    // X 已吸附 → 用宽阈值；Y 未吸附 → 用窄阈值。这正是 Figma 的行为
    expect(axisThreshold(s.x, 1)).toBe(SNAP_RELEASE_SCREEN);
    expect(axisThreshold(s.y, 1)).toBe(SNAP_THRESHOLD_SCREEN);
  });

  it('修正量为 0 即断开粘滞', () => {
    const s = createSnapSticky();
    updateSticky({ dx: 3, dy: 3 }, s);
    expect(s).toEqual({ x: true, y: true });
    updateSticky({ dx: 0, dy: 0 }, s);
    expect(s).toEqual({ x: false, y: false });
  });

  it('updateSticky 原地返回同一引用（调用方可直接存回，无需重新赋值）', () => {
    const s = createSnapSticky();
    expect(updateSticky({ dx: 1, dy: 1 }, s)).toBe(s);
  });

  it('典型抖动序列：阈值附近来回不会被反复解除', () => {
    // 模拟：进入阈值内吸上 → 轻微抖动滑到 8 像素处（介于 6 与 10 之间）
    // → 释放阈值 8 < 10，仍吸上 → 继续拖到 11 才松开
    const s = createSnapSticky();
    updateSticky({ dx: 0.8, dy: 0 }, s); // 吸上
    expect(s.x).toBe(true);
    // 抖动到滞回带内：此时应用宽阈值 10，8 < 10 仍然吸上
    const t = axisThreshold(s.x, 1);
    expect(8).toBeLessThan(t);
    updateSticky({ dx: 0.8, dy: 0 }, s);
    expect(s.x).toBe(true);
    // 明确拉开到 11，超过释放阈值 → 断开
    expect(11).toBeGreaterThan(axisThreshold(true, 1));
    updateSticky({ dx: 0, dy: 0 }, s);
    expect(s.x).toBe(false);
  });
});
describe('updateSticky 读 held 标记而非 dx（M1 修复）', () => {
  it('只有等间距吸附（dx 非零但 heldX=false）不置吸住', () => {
    // 这是修复前的 bug：dx 是 align.dx + spacing.dx，只发生等间距吸附时
    // dx 非零会被误判成「参考线吸住」，下一帧就把该轴阈值放宽到 10px。
    const s = createSnapSticky();
    updateSticky({ dx: 1.2, dy: 0, heldX: false, heldY: false }, s);
    expect(s.x).toBe(false);
    expect(s.y).toBe(false);
  });

  it('参考线吸住时才置位，且分轴独立', () => {
    const s = createSnapSticky();
    updateSticky({ dx: 1.2, dy: 0, heldX: true, heldY: false }, s);
    expect(s.x).toBe(true);
    expect(s.y).toBe(false);
  });

  it('held 缺失时退回 dx 判定（兼容直接构造 decision 的调用方与测试）', () => {
    const s = createSnapSticky();
    updateSticky({ dx: 0, dy: -2 }, s);
    expect(s.x).toBe(false);
    expect(s.y).toBe(true);
  });
});
