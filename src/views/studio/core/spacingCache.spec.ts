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

  it('池的排列变了（选中把节点抬到最上层）仍复用同一份索引', () => {
    const pool = [box('a', 0), box('b', 200), box('c', 400)];
    const index = spacingIndexOf(pool);
    // 起拖会把节点抬到最上层（bringToFront），orderedComponents 随之重排；
    // 同一批盒子的另一个排列不该被当成另一份池，否则载入时的空闲预热就白建了
    expect(spacingIndexOf([box('b', 200), box('a', 0), box('c', 400)])).toBe(index);
    expect(spacingIndexOf([box('b', 200), box('c', 400), box('a', 0)], new Set(['c']))).toBe(index);
  });

  it('左坐标并列时的次序由规范序决定，不受入参排列影响', () => {
    const forward = spacingIndexOf([box('a', 0), box('b', 0)]);
    expect(forward.xs.map(item => item.id)).toEqual(['a', 'b']);
    expect(spacingIndexOf([box('b', 0), box('a', 0)])).toBe(forward);
  });

  it('两份池交替取用不会互相挤掉', () => {
    const poolA = [box('a', 0), box('b', 200)];
    const poolB = [box('c', 0), box('d', 200)];
    const indexA = spacingIndexOf(poolA);
    const indexB = spacingIndexOf(poolB);
    expect(spacingIndexOf(poolB)).toBe(indexB);
    expect(spacingIndexOf(poolA)).toBe(indexA);
  });

  it('改选区只换排除集，索引复用不重建', () => {
    const pool = [box('a', 0), box('b', 200), box('c', 400)];
    const base = spacingIndexOf(pool, new Set(['a']));
    // 选中/松手/拖动起手的排除集各不相同，池是同一份就不该再建一次
    expect(spacingIndexOf(pool, new Set(['b']))).toBe(base);
    expect(spacingIndexOf(pool, new Set(['a', 'b']))).toBe(base);
    expect(spacingIndexOf(pool, new Set())).toBe(base);
  });

  it('被排除的节点动了仍复用：微移一串按键不重建', () => {
    const own = new Set(['b']);
    const index = spacingIndexOf([box('a', 0), box('b', 200), box('c', 400)], own);
    // 只有 b 走了：它的几何不进宽松键，靠宽松键命中上一份
    expect(spacingIndexOf([box('a', 0), box('b', 210), box('c', 400)], own)).toBe(index);
  });

  it('拖动期间那份索引不冒充精确键：换成不排除它的查询必须重建', () => {
    // 拖动 b 起手：按当时几何建一份，b 被排除
    const start = spacingIndexOf([box('a', 0), box('b', 200), box('c', 400)], new Set(['b']));
    // 拖到别处：b 的几何变了，但被排除 → 宽松键命中，复用 start 合法（b 不参与）
    const dragging = spacingIndexOf([box('a', 0), box('b', 900), box('c', 400)], new Set(['b']));
    expect(dragging).toBe(start);
    // 改选 a：这回 b 要参与，绝不能拿到 b 还停在 200 的那份
    const after = spacingIndexOf([box('a', 0), box('b', 900), box('c', 400)], new Set(['a']));
    expect(after).not.toBe(start);
  });

  it('排除集不同不共用同一个宽松键', () => {
    // 建这份时 a 在 900 且被排除
    const withA = spacingIndexOf([box('a', 900), box('b', 0), box('c', 400)], new Set(['a']));
    // a 挪回 0（与 b 的几何一模一样），改成排除 b：这次 a 要参与，
    // 若宽松键只看「没被排除那几位的几何」，就会误命中那份 a 还停在 900 的索引
    const withB = spacingIndexOf([box('a', 0), box('b', 0), box('c', 400)], new Set(['b']));
    expect(withB).not.toBe(withA);
  });

  it('没被排除的节点动了必须重建', () => {
    const own = new Set(['b']);
    const index = spacingIndexOf([box('a', 0), box('b', 200), box('c', 400)], own);
    expect(spacingIndexOf([box('a', 0), box('b', 200), box('c', 420)], own)).not.toBe(index);
  });

  it('reset 之后重新建索引', () => {
    const first = spacingIndexOf([box('a', 0), box('b', 200)]);
    resetSpacingIndexCache();
    expect(spacingIndexOf([box('a', 0), box('b', 200)])).not.toBe(first);
  });

  it('缓存有上限，最久未用的会被挤掉', () => {
    const pools = Array.from({ length: 9 }, (_, i) => [box(`a${i}`, 0), box(`b${i}`, 200)]);
    const first = spacingIndexOf(pools[0]);
    for (const pool of pools.slice(1)) spacingIndexOf(pool);
    expect(spacingIndexOf(pools[0])).not.toBe(first);
  });
});
