/**
 * 蒙版决议与路径变换单测（P3-T39-01）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types/schema';
import {
  canUseAsMask,
  findMaskFor,
  isActiveMask,
  maskByTargetId,
  maskClipPathCss,
  maskPathDRelativeTo
} from './mask';

function rect(
  id: string,
  left: number,
  top: number,
  width: number,
  height: number,
  zIndex: number,
  extra: Partial<ComponentSchema> = {}
): ComponentSchema {
  return {
    id,
    type: 'rect',
    left,
    top,
    width,
    height,
    rotate: 0,
    name: id,
    zIndex,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { fill: { type: 'solid', color: '#ccc' } },
    radius: 0,
    opacity: 1,
    props: {},
    ...extra
  };
}

describe('core/mask canUseAsMask / isActiveMask', () => {
  it('可转曲类型可作蒙版；text 不可', () => {
    expect(canUseAsMask(rect('a', 0, 0, 10, 10, 0))).toBe(true);
    expect(canUseAsMask(rect('t', 0, 0, 10, 10, 0, { type: 'text' }))).toBe(false);
  });

  it('isMask 且未隐藏才算有效蒙版', () => {
    const m = rect('m', 0, 0, 40, 40, 1, { isMask: true });
    expect(isActiveMask(m)).toBe(true);
    expect(isActiveMask({ ...m, hidden: true })).toBe(false);
    expect(isActiveMask(rect('x', 0, 0, 10, 10, 0))).toBe(false);
  });
});

describe('core/mask findMaskFor / maskByTargetId', () => {
  it('取同 parent 下 z 更低且最近的 isMask', () => {
    const low = rect('low', 0, 0, 20, 20, 1, { isMask: true });
    const mid = rect('mid', 0, 0, 20, 20, 2, { isMask: true });
    const hi = rect('hi', 10, 10, 30, 30, 5);
    const nodes = [low, mid, hi];
    expect(findMaskFor(hi, nodes)?.id).toBe('mid');
    expect(maskByTargetId(nodes).get('hi')?.id).toBe('mid');
  });

  it('蒙版自身不被裁；跨 parent 不生效', () => {
    const m = rect('m', 0, 0, 20, 20, 1, { isMask: true, parentId: 'p1' });
    const a = rect('a', 0, 0, 20, 20, 2, { parentId: 'p1' });
    const b = rect('b', 0, 0, 20, 20, 3, { parentId: 'p2' });
    expect(findMaskFor(m, [m, a, b])).toBeNull();
    expect(findMaskFor(a, [m, a, b])?.id).toBe('m');
    expect(findMaskFor(b, [m, a, b])).toBeNull();
  });

  it('隐藏的蒙版不参与', () => {
    const m = rect('m', 0, 0, 20, 20, 1, { isMask: true, hidden: true });
    const a = rect('a', 0, 0, 20, 20, 2);
    expect(findMaskFor(a, [m, a])).toBeNull();
  });

  it('第二个蒙版切断上一蒙版作用域', () => {
    const m1 = rect('m1', 0, 0, 10, 10, 1, { isMask: true });
    const a = rect('a', 0, 0, 10, 10, 2);
    const m2 = rect('m2', 0, 0, 10, 10, 3, { isMask: true });
    const b = rect('b', 0, 0, 10, 10, 4);
    const map = maskByTargetId([m1, a, m2, b]);
    expect(map.get('a')?.id).toBe('m1');
    expect(map.get('b')?.id).toBe('m2');
    expect(map.has('m1')).toBe(false);
    expect(map.has('m2')).toBe(false);
  });
});

describe('core/mask path relative', () => {
  it('矩形蒙版相对子节点生成 path d 与 clip-path CSS', () => {
    const mask = rect('m', 0, 0, 100, 100, 1, { isMask: true });
    const child = { left: 20, top: 30, width: 50, height: 40, rotate: 0 };
    const d = maskPathDRelativeTo(mask, child);
    expect(d).toBeTruthy();
    expect(d!).toMatch(/^M/);
    // 蒙版左上相对 child 为 (-20,-30)
    expect(d!).toContain('-20');
    expect(d!).toContain('-30');
    const css = maskClipPathCss(mask, child);
    expect(css).toMatch(/^path\(nonzero, "/);
    expect(css).toContain(d!);
  });

  it('椭圆蒙版可转 path', () => {
    const mask = rect('e', 0, 0, 80, 80, 1, { type: 'ellipse', isMask: true });
    const d = maskPathDRelativeTo(mask, { left: 0, top: 0, width: 80, height: 80 });
    expect(d).toBeTruthy();
    expect(d!).toMatch(/C/);
  });
});
