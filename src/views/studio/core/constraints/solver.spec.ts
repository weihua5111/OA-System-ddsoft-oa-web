/**
 * 20260918-chenweihua
 * 约束矩阵抽样单测（文档 19 / M8：5×5 闭式）。
 */

import { describe, expect, it } from 'vitest';
import type { Constraints } from '../layout/types';
import { applyConstraints } from './solver';

const oldSize = { width: 100, height: 80 };
const newSize = { width: 200, height: 160 };
const child = { left: 10, top: 20, width: 30, height: 40 };

function c(h: Constraints['horizontal'], v: Constraints['vertical']): Constraints {
  return { horizontal: h, vertical: v };
}

describe('core/constraints/solver', () => {
  it('left+top 不随父变', () => {
    expect(applyConstraints(child, c('left', 'top'), oldSize, newSize)).toEqual(child);
  });

  it('right：保持右边距', () => {
    const next = applyConstraints(child, c('right', 'top'), oldSize, newSize);
    expect(next.left).toBe(10 + 100);
    expect(next.width).toBe(30);
  });

  it('leftRight：拉伸宽度', () => {
    const next = applyConstraints(child, c('leftRight', 'top'), oldSize, newSize);
    expect(next.left).toBe(10);
    expect(next.width).toBe(200 - 10 - (100 - 10 - 30));
  });

  it('center 水平：随父宽增量一半平移', () => {
    const next = applyConstraints(child, c('center', 'top'), oldSize, newSize);
    expect(next.left).toBe(10 + 50);
  });

  it('scale 水平：等比缩放 left/width', () => {
    const next = applyConstraints(child, c('scale', 'top'), oldSize, newSize);
    expect(next.left).toBe(20);
    expect(next.width).toBe(60);
  });

  it('bottom / topBottom / center / scale 竖直抽样', () => {
    expect(applyConstraints(child, c('left', 'bottom'), oldSize, newSize).top).toBe(20 + 80);
    expect(applyConstraints(child, c('left', 'topBottom'), oldSize, newSize).height).toBe(160 - 20 - (80 - 20 - 40));
    expect(applyConstraints(child, c('left', 'center'), oldSize, newSize).top).toBe(20 + 40);
    const scaled = applyConstraints(child, c('left', 'scale'), oldSize, newSize);
    expect(scaled.top).toBe(40);
    expect(scaled.height).toBe(80);
  });
});
