/**
 * 命中检测单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { buildHitIndex, hitNodeAt } from './hit';

function node(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'rect',
    left: 0,
    top: 0,
    width: 100,
    height: 80,
    rotate: 0,
    name: partial.id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...partial
  };
}

describe('canvas2d/hit', () => {
  it('顶层 zIndex 优先；隐藏不命中', () => {
    const nodes = [
      node({ id: 'a', left: 0, top: 0, zIndex: 1 }),
      node({ id: 'b', left: 10, top: 10, zIndex: 5 }),
      node({ id: 'c', left: 20, top: 20, zIndex: 9, hidden: true })
    ];
    const idx = buildHitIndex(nodes);
    expect(hitNodeAt({ x: 30, y: 30 }, nodes, idx)?.id).toBe('b');
    expect(hitNodeAt({ x: 500, y: 500 }, nodes, idx)).toBeNull();
  });

  it('skipLocked 跳过锁定', () => {
    const nodes = [node({ id: 'L', locked: true, zIndex: 10 })];
    const idx = buildHitIndex(nodes);
    expect(hitNodeAt({ x: 10, y: 10 }, nodes, idx, { skipLocked: true })).toBeNull();
    expect(hitNodeAt({ x: 10, y: 10 }, nodes, idx)?.id).toBe('L');
  });
});
