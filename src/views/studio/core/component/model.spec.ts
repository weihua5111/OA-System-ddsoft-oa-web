/**
 * model.ts 树工具单测：collectDescendantIds（多选移动的刚体平移依赖它）。
 * 20261216-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { collectDescendantIds } from './model';

/** 只填树遍历用到的字段，其余给最小值（类型断言避开无关字段噪音） */
function node(id: string, parentId: string | null = null): ComponentSchema {
  return { id, parentId } as ComponentSchema;
}

describe('collectDescendantIds', () => {
  const tree = [node('a'), node('a1', 'a'), node('a2', 'a'), node('a1x', 'a1'), node('b'), node('b1', 'b')];

  it('根自身不返回，多层子孙全展开', () => {
    expect(collectDescendantIds(tree, ['a']).sort()).toEqual(['a1', 'a1x', 'a2'].sort());
  });

  it('已单独选中的子孙不重复返回（避免与 members 双重位移）', () => {
    // a 与 a1 同时选中：a1 属于 members，carried 只补 a1x、a2
    expect(collectDescendantIds(tree, ['a', 'a1']).sort()).toEqual(['a1x', 'a2'].sort());
  });

  it('多个根一起展开且共享子孙只出现一次', () => {
    expect(collectDescendantIds(tree, ['a', 'b']).sort()).toEqual(['a1', 'a1x', 'a2', 'b1'].sort());
    // r 的两个子树共享同一条孙链时，g 只应出现一次；c 已被选中故不返回
    const diamond = [node('r'), node('c', 'r'), node('d', 'r'), node('g', 'c'), node('g2', 'd')];
    expect(collectDescendantIds(diamond, ['r', 'c']).sort()).toEqual(['d', 'g', 'g2'].sort());
  });

  it('叶子节点没有子孙', () => {
    expect(collectDescendantIds(tree, ['a1x'])).toEqual([]);
    expect(collectDescendantIds([], ['a'])).toEqual([]);
  });

  it('空选中集零开销返回空', () => {
    expect(collectDescendantIds(tree, [])).toEqual([]);
  });

  it('父子成环（脏数据）不会死循环', () => {
    const cyclic = [node('x', 'y'), node('y', 'x')];
    expect(collectDescendantIds(cyclic, ['x'])).toEqual(['y']);
  });
});
