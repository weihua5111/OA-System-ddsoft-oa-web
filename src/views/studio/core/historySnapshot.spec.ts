/**
 * 20260918-chenweihua
 * historySnapshot 纯函数单测：深拷贝隔离、合并窗口、字节估算。
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types';
import { buildHistoryEntry, canMergeEntries, cloneValue, mergeIntoTop, snapshotPageEdit } from './historySnapshot';

function makeNode(id: string): ComponentSchema {
  return {
    id,
    type: 'rect',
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
    props: {}
  };
}

describe('core/historySnapshot', () => {
  it('cloneValue 与源隔离', () => {
    const node = makeNode('a');
    const cloned = cloneValue(node);
    cloned.left = 99;
    expect(node.left).toBe(0);
  });

  it('snapshotPageEdit 拷贝 components 与 background', () => {
    const components = [makeNode('a')];
    const snap = snapshotPageEdit(components, { type: 'solid', color: '#fff' }, []);
    components[0].left = 5;
    expect(snap.components[0].left).toBe(0);
    expect(snap.background).toEqual({ type: 'solid', color: '#fff' });
    expect(snap.guides).toEqual([]);
  });

  it('snapshotPageEdit 拷贝 guides', () => {
    const guides = [{ id: 'g1', axis: 'x' as const, position: 12 }];
    const snap = snapshotPageEdit([], null, guides);
    guides[0].position = 99;
    expect(snap.guides[0].position).toBe(12);
  });

  it('snapshotPageEdit 可带页面事件/变量', () => {
    const events = [{ id: 'e1', trigger: 'pageLoad' as const, actions: [] }];
    const variables = [{ id: 'v1', name: 'score', type: 'number' as const, scope: 'page' as const, defaultValue: 0 }];
    const snap = snapshotPageEdit([], null, [], undefined, { events, variables });
    events[0].id = 'mutated';
    variables[0].name = 'x';
    expect(snap.events?.[0].id).toBe('e1');
    expect(snap.variables?.[0].name).toBe('score');
  });

  it('canMergeEntries：同 label/page 且在窗口内才合并', () => {
    const base = buildHistoryEntry({
      label: '外观',
      pageId: 'p1',
      before: snapshotPageEdit([], null),
      after: snapshotPageEdit([makeNode('a')], null),
      at: 1000
    });
    expect(canMergeEntries(base, { label: '外观', pageId: 'p1', at: 1500, now: 1500, windowMs: 800 })).toBe(true);
    expect(canMergeEntries(base, { label: '外观', pageId: 'p1', at: 2000, now: 2000, windowMs: 800 })).toBe(false);
    expect(canMergeEntries(base, { label: '删除', pageId: 'p1', at: 1100, now: 1100, windowMs: 800 })).toBe(false);
  });

  it('mergeIntoTop 保留 before、换 after', () => {
    const top = buildHistoryEntry({
      label: '外观',
      pageId: 'p1',
      before: snapshotPageEdit([makeNode('a')], null),
      after: snapshotPageEdit([makeNode('b')], null),
      at: 1000
    });
    const next = buildHistoryEntry({
      label: '外观',
      pageId: 'p1',
      before: snapshotPageEdit([makeNode('x')], null),
      after: snapshotPageEdit([makeNode('c')], null),
      at: 1200
    });
    mergeIntoTop(top, next);
    expect(top.before.components[0].id).toBe('a');
    expect(top.after.components[0].id).toBe('c');
    expect(top.at).toBe(1200);
    expect(top.bytes).toBeGreaterThan(0);
  });
});
