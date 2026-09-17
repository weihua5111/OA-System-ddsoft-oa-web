/**
 * 20260918-chenweihua
 * 单位换算与参考线纯函数单测。
 */

import { describe, expect, it } from 'vitest';
import {
  createGuide,
  guidesToAlignCandidates,
  hitTestGuide,
  nodeAxisTargets,
  normalizeGuides,
  snapGuidePosition
} from './guides';
import { formatLabel } from './ruler';
import { formatUnitLabel, nextUnit, pxToUnit, unitToPx } from './unit';

describe('core/unit', () => {
  it('px ↔ in/cm 往返', () => {
    expect(unitToPx(1, 'in')).toBe(96);
    expect(pxToUnit(96, 'in')).toBe(1);
    expect(unitToPx(2.54, 'cm')).toBeCloseTo(96, 5);
  });

  it('nextUnit 循环', () => {
    expect(nextUnit('px')).toBe('pt');
    expect(nextUnit('in')).toBe('px');
  });

  it('formatUnitLabel：非 px 显示换算值', () => {
    expect(formatUnitLabel({ worldPx: 96, unit: 'in', zoom: 1, formatPxLabel: formatLabel })).toBe('1');
    expect(formatUnitLabel({ worldPx: 0, unit: 'mm', zoom: 1, formatPxLabel: formatLabel })).toBe('0');
  });
});

describe('core/guides', () => {
  it('normalizeGuides 过滤坏数据', () => {
    expect(normalizeGuides(null)).toEqual([]);
    expect(normalizeGuides([{ id: 'a', axis: 'x', position: 10 }, { id: 1 }])).toEqual([
      { id: 'a', axis: 'x', position: 10, locked: undefined, color: undefined }
    ]);
  });

  it('hitTestGuide 按轴距离命中', () => {
    const guides = [createGuide('x', 100), createGuide('y', 50)];
    expect(hitTestGuide(guides, { x: 101, y: 0 }, 3)).toBe(guides[0].id);
    expect(hitTestGuide(guides, { x: 0, y: 52 }, 3)).toBe(guides[1].id);
    expect(hitTestGuide(guides, { x: 200, y: 200 }, 3)).toBeNull();
  });

  it('guidesToAlignCandidates 竖/横各贡献单轴，异轴为 Infinity', () => {
    const vx = createGuide('x', 40);
    const hy = createGuide('y', 80);
    const [cx, cy] = guidesToAlignCandidates([vx, hy]);
    expect(cx.xs).toEqual([40, 40, 40]);
    expect(cx.ys).toEqual([Infinity, Infinity, Infinity]);
    expect(cy.ys).toEqual([80, 80, 80]);
    expect(cy.xs).toEqual([Infinity, Infinity, Infinity]);
  });

  it('snapGuidePosition 吸到最近目标', () => {
    expect(snapGuidePosition({ position: 98, targets: [0, 100, 200], thresholdWorld: 6 })).toBe(100);
    expect(snapGuidePosition({ position: 50, targets: [0, 100], thresholdWorld: 6 })).toBe(50);
  });

  it('nodeAxisTargets 输出三边', () => {
    expect(nodeAxisTargets([{ left: 10, top: 20, width: 40, height: 60 }], 'x')).toEqual([10, 30, 50]);
  });
});
