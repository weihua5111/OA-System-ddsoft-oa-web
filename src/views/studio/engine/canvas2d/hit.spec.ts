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

  it('pen 段命中；AABB 内空白不中', () => {
    const pen = node({
      id: 'p1',
      type: 'pen',
      left: 0,
      top: 0,
      width: 100,
      height: 80,
      points: [0, 0, 100, 0],
      style: { stroke: { color: '#000', width: 2 } },
      zIndex: 3
    });
    const idx = buildHitIndex([pen]);
    expect(hitNodeAt({ x: 50, y: 1 }, [pen], idx)?.id).toBe('p1');
    expect(hitNodeAt({ x: 50, y: 40 }, [pen], idx)).toBeNull();
  });

  it('connector 段命中', () => {
    const c = node({
      id: 'c1',
      type: 'connector',
      left: 0,
      top: 0,
      width: 100,
      height: 40,
      from: { x: 0, y: 20 },
      to: { x: 100, y: 20 },
      style: { stroke: { color: '#000', width: 2 } },
      props: { route: 'straight' },
      zIndex: 2
    });
    const idx = buildHitIndex([c]);
    expect(hitNodeAt({ x: 50, y: 21 }, [c], idx)?.id).toBe('c1');
    expect(hitNodeAt({ x: 50, y: 38 }, [c], idx)).toBeNull();
  });

  it('skipFrame + padWorld 橡皮口径；同 z 按文档序', () => {
    const fr = node({ id: 'f1', type: 'frame', left: 0, top: 0, width: 200, height: 200, zIndex: 1 });
    const sticky = node({ id: 's1', type: 'sticky', left: 10, top: 10, width: 40, height: 40, zIndex: 2 });
    const nodes = [fr, sticky];
    const idx = buildHitIndex(nodes);
    expect(hitNodeAt({ x: 150, y: 150 }, nodes, idx, { skipFrame: true })).toBeNull();
    expect(hitNodeAt({ x: 12, y: 12 }, nodes, idx, { skipFrame: true })?.id).toBe('s1');
  });

  it('同 zIndex 后出现的优先（文档序）', () => {
    const a = node({ id: 'a', left: 0, top: 0, width: 50, height: 50, zIndex: 1 });
    const b = node({ id: 'b', left: 10, top: 10, width: 50, height: 50, zIndex: 1 });
    const nodes = [a, b];
    const idx = buildHitIndex(nodes);
    expect(hitNodeAt({ x: 20, y: 20 }, nodes, idx)?.id).toBe('b');
  });
});
