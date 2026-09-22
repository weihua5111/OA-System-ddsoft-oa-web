/**
 * P1-T26-04 锁定/隐藏层级传播单测。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { buildInheritMap, inheritOf } from './lockHideInherit';
import type { ComponentSchema } from '../types/schema';

function node(
  id: string,
  patch: Partial<ComponentSchema> = {}
): ComponentSchema {
  return {
    id,
    type: 'frame',
    name: id,
    left: 0,
    top: 0,
    width: 100,
    height: 100,
    rotate: 0,
    zIndex: 0,
    locked: false,
    hidden: false,
    parentId: null,
    ...patch
  } as ComponentSchema;
}

describe('buildInheritMap', () => {
  it('自身 locked：可选中、不可拖', () => {
    const map = buildInheritMap([node('a', { locked: true })]);
    expect(inheritOf(map, 'a')).toEqual({
      effectiveHidden: false,
      selectBlocked: false,
      dragBlocked: true
    });
  });

  it('父 locked：子不可选但仍可见，且不可拖', () => {
    const map = buildInheritMap([
      node('p', { locked: true }),
      node('c', { parentId: 'p' })
    ]);
    expect(inheritOf(map, 'p').selectBlocked).toBe(false);
    expect(inheritOf(map, 'p').dragBlocked).toBe(true);
    expect(inheritOf(map, 'c')).toEqual({
      effectiveHidden: false,
      selectBlocked: true,
      dragBlocked: true
    });
  });

  it('父 hidden：子 effectiveHidden，不改写子字段语义', () => {
    const child = node('c', { parentId: 'p', hidden: false });
    const map = buildInheritMap([node('p', { hidden: true }), child]);
    expect(child.hidden).toBe(false);
    expect(inheritOf(map, 'c').effectiveHidden).toBe(true);
    expect(inheritOf(map, 'p').effectiveHidden).toBe(true);
  });

  it('祖父 locked 传至孙', () => {
    const map = buildInheritMap([
      node('g', { locked: true }),
      node('p', { parentId: 'g' }),
      node('c', { parentId: 'p' })
    ]);
    expect(inheritOf(map, 'c').selectBlocked).toBe(true);
    expect(inheritOf(map, 'c').dragBlocked).toBe(true);
    expect(inheritOf(map, 'p').selectBlocked).toBe(true);
  });

  it('环状 parentId 不死循环', () => {
    const map = buildInheritMap([
      node('a', { parentId: 'b' }),
      node('b', { parentId: 'a' })
    ]);
    expect(inheritOf(map, 'a').effectiveHidden).toBe(false);
    expect(inheritOf(map, 'b').effectiveHidden).toBe(false);
  });
});
