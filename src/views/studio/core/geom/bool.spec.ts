/**
 * 20260918-chenweihua
 * 转曲 + 布尔面积关系单测（文档 20 / M9）。
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { booleanOperate, vectorWorldArea } from './bool';
import { subPathsToD } from './pathSvg';
import { toVector } from './toVector';

function rect(id: string, left: number, top: number, width: number, height: number): ComponentSchema {
  return {
    id,
    type: 'rect',
    left,
    top,
    width,
    height,
    rotate: 0,
    name: id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { fill: { type: 'solid', color: '#000', opacity: 1 } },
    radius: 0,
    opacity: 1,
    props: {}
  };
}

describe('toVector', () => {
  it('矩形转曲为 4 锚点闭合路径', () => {
    const v = toVector(rect('a', 10, 20, 100, 50));
    expect(v).not.toBeNull();
    expect(v!.type).toBe('vector');
    expect(v!.subPaths[0].closed).toBe(true);
    expect(v!.subPaths[0].anchors).toHaveLength(4);
    expect(v!.subPaths[0].anchors[2]).toMatchObject({ x: 100, y: 50 });
  });

  it('椭圆转曲为 4 平滑锚点', () => {
    const v = toVector({ ...rect('e', 0, 0, 100, 80), type: 'ellipse' });
    expect(v!.subPaths[0].anchors).toHaveLength(4);
    expect(v!.subPaths[0].anchors.every(a => a.smooth)).toBe(true);
  });

  it('subPathsToD 产出可解析 path', () => {
    const v = toVector(rect('a', 0, 0, 10, 10))!;
    const d = subPathsToD(v.subPaths);
    expect(d.startsWith('M')).toBe(true);
    expect(d.includes('Z')).toBe(true);
  });
});

describe('booleanOperate', () => {
  it('并集面积 ≈ A∪B', () => {
    const a = rect('a', 0, 0, 100, 100);
    const b = rect('b', 50, 50, 100, 100);
    const result = booleanOperate([a, b], 'union');
    expect(result).not.toBeNull();
    const area = vectorWorldArea(result!);
    // 10000 + 10000 - 2500 = 17500
    expect(area).toBeGreaterThan(17000);
    expect(area).toBeLessThan(18000);
  });

  it('交集面积 ≈ 重叠区', () => {
    const a = rect('a', 0, 0, 100, 100);
    const b = rect('b', 50, 50, 100, 100);
    const result = booleanOperate([a, b], 'intersect');
    const area = vectorWorldArea(result!);
    expect(area).toBeGreaterThan(2400);
    expect(area).toBeLessThan(2600);
  });

  it('差集 A-B 面积 ≈ 7500', () => {
    const a = rect('a', 0, 0, 100, 100);
    const b = rect('b', 50, 50, 100, 100);
    const result = booleanOperate([a, b], 'subtract');
    const area = vectorWorldArea(result!);
    expect(area).toBeGreaterThan(7400);
    expect(area).toBeLessThan(7600);
  });

  it('完全减空：保留空 subPaths', () => {
    const a = rect('a', 10, 10, 20, 20);
    const b = rect('b', 0, 0, 100, 100);
    const result = booleanOperate([a, b], 'subtract');
    expect(result).not.toBeNull();
    expect(result!.subPaths).toEqual([]);
    expect(result!.boolFrom?.op).toBe('subtract');
  });

  it('少于 2 个返回 null', () => {
    expect(booleanOperate([rect('a', 0, 0, 10, 10)], 'union')).toBeNull();
  });
});
