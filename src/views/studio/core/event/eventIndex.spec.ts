/**
 * 事件索引单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { buildEventIndex, eventsFromIndex, patchEventIndex } from './eventIndex';

function node(id: string, events?: ComponentSchema['events']): ComponentSchema {
  return {
    id,
    type: 'button',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    events
  };
}

describe('event/eventIndex', () => {
  it('构建与命中；无事件节点不占槽', () => {
    const idx = buildEventIndex([
      node('a', [{ id: 'e1', trigger: 'click', actions: [] }]),
      node('b')
    ]);
    expect(idx.size).toBe(1);
    expect(eventsFromIndex(idx, 'a')).toHaveLength(1);
    expect(eventsFromIndex(idx, 'b')).toEqual([]);
  });

  it('增量补丁', () => {
    const idx = buildEventIndex([]);
    patchEventIndex(idx, 'x', [{ id: 'e', trigger: 'hover', actions: [] }]);
    expect(idx.has('x')).toBe(true);
    patchEventIndex(idx, 'x', []);
    expect(idx.has('x')).toBe(false);
  });
});
