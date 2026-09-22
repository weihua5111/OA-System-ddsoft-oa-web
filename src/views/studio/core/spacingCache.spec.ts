/**
 * 20260922-chenweihua
 * 间距索引缓存：验证「内容没变就复用、变了必重建」这条唯一不变量。
 *
 * 依赖：core/spacingCache.ts
 * 被依赖：无
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { NodeBox } from '../types/schema';
import { resetSpacingIndexCache, spacingIndexOf } from './spacingCache';

function box(id: string, left: number, groupId?: string | null): NodeBox {
  return { id, left, top: 0, width: 100, height: 50, groupId };
}

describe('spacingIndexOf', () => {
  beforeEach(() => {
    resetSpacingIndexCache();
  });

  it('候选池内容不变时复用同一份索引', () => {
    const first = spacingIndexOf([box('a', 0), box('b', 200)]);
    const second = spacingIndexOf([box('a', 0), box('b', 200)]);
    expect(second).toBe(first);
  });

  it('位置变了就重建，不吃旧快照', () => {
    const first = spacingIndexOf([box('a', 0), box('b', 200)]);
    const second = spacingIndexOf([box('a', 0), box('b', 201)]);
    expect(second).not.toBe(first);
  });

  it('亚像素位移也算内容变化', () => {
    const first = spacingIndexOf([box('a', 0), box('b', 200)]);
    const second = spacingIndexOf([box('a', 0), box('b', 200.01)]);
    expect(second).not.toBe(first);
  });

  it('成员增删与编组变化都会换索引', () => {
    const base = spacingIndexOf([box('a', 0), box('b', 200)]);
    // 少一个：长度变
    expect(spacingIndexOf([box('a', 0)])).not.toBe(base);
    // 换 id：身份摘要变，长度不变也不能命中
    expect(spacingIndexOf([box('a', 0), box('c', 200)])).not.toBe(base);
    // 同组相邻不标缝，编组变了必须重建
    expect(spacingIndexOf([box('a', 0, 'g1'), box('b', 200, 'g1')])).not.toBe(base);
  });

  it('两份池交替取用不会互相挤掉', () => {
    const poolA = [box('a', 0), box('b', 200)];
    const poolB = [box('c', 0), box('d', 200)];
    const indexA = spacingIndexOf(poolA);
    const indexB = spacingIndexOf(poolB);
    expect(spacingIndexOf(poolB)).toBe(indexB);
    expect(spacingIndexOf(poolA)).toBe(indexA);
  });

  it('reset 之后重新建索引', () => {
    const first = spacingIndexOf([box('a', 0), box('b', 200)]);
    resetSpacingIndexCache();
    expect(spacingIndexOf([box('a', 0), box('b', 200)])).not.toBe(first);
  });

  it('第三份池会挤掉最久未用的那份', () => {
    const poolA = [box('a', 0), box('b', 200)];
    const poolB = [box('c', 0), box('d', 200)];
    const poolC = [box('e', 0), box('f', 200)];
    const indexA = spacingIndexOf(poolA);
    spacingIndexOf(poolB);
    // 再取 C：A 是最久未用，应被挤掉
    spacingIndexOf(poolC);
    expect(spacingIndexOf(poolA)).not.toBe(indexA);
  });
});
