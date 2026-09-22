/**
 * 容器进退纯函数单测。
 * 20260922-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  buildParentMap,
  canEnterDepth,
  isDescendantOf,
  isHitAllowedInDepth,
  planEnter,
  pruneDepthStack
} from './selectionDepth';
import type { ComponentSchema } from '../types/schema';

function node(partial: Partial<ComponentSchema> & { id: string; type?: string }): ComponentSchema {
  return {
    id: partial.id,
    type: (partial.type ?? 'rect') as ComponentSchema['type'],
    name: partial.name ?? partial.id,
    left: 0,
    top: 0,
    width: 100,
    height: 40,
    rotate: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex: 1,
    parentId: partial.parentId ?? null,
    groupId: partial.groupId ?? null,
    style: {},
    props: {}
  } as ComponentSchema;
}

describe('selectionDepth', () => {
  it('isDescendantOf 沿 parentId 上行', () => {
    const nodes = [
      node({ id: 'f', type: 'frame' }),
      node({ id: 'a', parentId: 'f' }),
      node({ id: 'b', parentId: 'a' })
    ];
    const map = buildParentMap(nodes);
    expect(isDescendantOf('b', 'f', map)).toBe(true);
    expect(isDescendantOf('a', 'f', map)).toBe(true);
    expect(isDescendantOf('f', 'f', map)).toBe(false);
    expect(isDescendantOf('a', 'b', map)).toBe(false);
  });

  it('空 frame 凭 container 能力可进', () => {
    const frame = node({ id: 'f', type: 'frame' });
    expect(canEnterDepth(frame, [frame])).toBe(true);
    expect(canEnterDepth(node({ id: 'r', type: 'rect' }), [node({ id: 'r', type: 'rect' })])).toBe(false);
  });

  it('planEnter：单选 frame → depth；编组扩全', () => {
    const frame = node({ id: 'f', type: 'frame' });
    const child = node({ id: 'c', parentId: 'f' });
    expect(planEnter(['f'], [frame, child])).toEqual({ kind: 'depth', containerId: 'f' });

    const a = node({ id: 'a', groupId: 'g1' });
    const b = node({ id: 'b', groupId: 'g1' });
    expect(planEnter(['a'], [a, b])).toEqual({ kind: 'group', ids: ['a', 'b'] });
    expect(planEnter(['a', 'b'], [a, b])).toBeNull();
  });

  it('pruneDepthStack：选中逃出则弹出', () => {
    const nodes = [
      node({ id: 'f', type: 'frame' }),
      node({ id: 'c', parentId: 'f' }),
      node({ id: 'out' })
    ];
    const map = buildParentMap(nodes);
    expect(pruneDepthStack(['f'], ['c'], map)).toEqual(['f']);
    expect(pruneDepthStack(['f'], ['out'], map)).toEqual([]);
    expect(pruneDepthStack(['f'], [], map)).toEqual(['f']);
  });

  it('isHitAllowedInDepth：只认子孙', () => {
    const map = buildParentMap([
      node({ id: 'f', type: 'frame' }),
      node({ id: 'c', parentId: 'f' }),
      node({ id: 'out' })
    ]);
    expect(isHitAllowedInDepth('c', 'f', map)).toBe(true);
    expect(isHitAllowedInDepth('f', 'f', map)).toBe(false);
    expect(isHitAllowedInDepth('out', 'f', map)).toBe(false);
    expect(isHitAllowedInDepth('out', null, map)).toBe(true);
  });
});
