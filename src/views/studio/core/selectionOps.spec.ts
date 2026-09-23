/**
 * selectionOps 单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types/schema';
import {
  planCtrlSelectTarget,
  planInvertSelection,
  planSelectAll,
  planSelectParent,
  planSelectSameType,
  planSelectSiblings
} from './selectionOps';

function node(
  id: string,
  partial: Partial<ComponentSchema> = {}
): ComponentSchema {
  return {
    id,
    type: 'frame',
    name: id,
    left: 0,
    top: 0,
    width: 100,
    height: 100,
    ...partial
  } as ComponentSchema;
}

describe('selectionOps', () => {
  const tree = [
    node('root'),
    node('a', { parentId: 'root' }),
    node('b', { parentId: 'root' }),
    node('c', { parentId: 'a' }),
    node('hidden', { parentId: 'root', hidden: true })
  ];

  it('全选跳过隐藏', () => {
    expect(planSelectAll(tree, null).sort()).toEqual(['a', 'b', 'c', 'root'].sort());
  });

  it('反选', () => {
    expect(planInvertSelection(tree, ['a', 'root'], null).sort()).toEqual(['b', 'c'].sort());
  });

  it('选择父级 / 同父', () => {
    expect(planSelectParent(tree, ['c'])).toBe('a');
    expect(planSelectParent(tree, ['a', 'b'])).toBe('root');
    expect(planSelectParent(tree, ['a', 'c'])).toBeNull();
    expect(planSelectSiblings(tree, ['a'], null).sort()).toEqual(['a', 'b'].sort());
  });

  it('Ctrl 点选取父', () => {
    expect(planCtrlSelectTarget('c', 'a')).toBe('a');
    expect(planCtrlSelectTarget('root', null)).toBe('root');
  });

  it('深度内全选只含子孙', () => {
    expect(planSelectAll(tree, 'a').sort()).toEqual(['c']);
  });

  it('同类加选', () => {
    const mixed = [
      node('f1', { type: 'frame' }),
      node('t1', { type: 'text' }),
      node('t2', { type: 'text' }),
      node('f2', { type: 'frame' })
    ];
    expect(planSelectSameType(mixed, ['t1'], null).sort()).toEqual(['t1', 't2'].sort());
    expect(planSelectSameType(mixed, ['t1', 'f1'], null).sort()).toEqual(['t1', 'f1'].sort());
  });
});
