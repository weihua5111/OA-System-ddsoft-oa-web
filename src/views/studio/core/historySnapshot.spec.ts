/**
 * 20260918-chenweihua
 * historySnapshot 纯函数单测：深拷贝隔离、合并窗口、字节估算。
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types';
import {
  buildHistoryEntry,
  canMergeEntries,
  cloneValue,
  isDeepEqual,
  mergeIntoTop,
  snapshotPageEdit,
  snapshotPageEditShared
} from './historySnapshot';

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

  describe('snapshotPageEditShared（优化清单 C1：改后快照结构共享）', () => {
    it('isDeepEqual 覆盖对象/数组/undefined 字段', () => {
      expect(isDeepEqual({ a: 1, b: { c: [1, 2] } }, { a: 1, b: { c: [1, 2] } })).toBe(true);
      expect(isDeepEqual({ a: 1, b: { c: [1, 2] } }, { a: 1, b: { c: [1, 3] } })).toBe(false);
      expect(isDeepEqual({ a: undefined }, {})).toBe(false);
      expect(isDeepEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
      expect(isDeepEqual([1, 2], [1, 2, 3])).toBe(false);
    });

    it('未改动节点复用改前那份拷贝（零分配），改动节点重新深拷', () => {
      const before = snapshotPageEdit([makeNode('a'), makeNode('b')], null);
      const live = [makeNode('a'), makeNode('b')];
      live[1]!.left = 40;
      const shared = snapshotPageEditShared(before, {
        components: live,
        background: null,
        guides: [],
        activeBreakpointId: ''
      });
      // 未改的节点是同一份对象（结构共享）
      expect(shared.components[0]).toBe(before.components[0]);
      // 改过的节点是新拷贝，且与源脱钩
      expect(shared.components[1]).not.toBe(before.components[1]);
      live[1]!.left = 99;
      expect(shared.components[1]!.left).toBe(40);
    });

    it('与整页深拷贝逐字段等价（撤销/重做结果必须一致）', () => {
      const before = snapshotPageEdit([makeNode('a'), makeNode('b')], { type: 'solid', color: '#fff' }, [
        { id: 'g1', axis: 'x' as const, position: 10 }
      ]);
      const live = [makeNode('b'), makeNode('c')];
      live[0]!.zIndex = 3;
      const shared = snapshotPageEditShared(before, {
        components: live,
        background: { type: 'solid', color: '#000' },
        guides: [{ id: 'g1', axis: 'x', position: 10 }],
        activeBreakpointId: 'bp1'
      });
      const full = snapshotPageEdit(
        live,
        { type: 'solid', color: '#000' },
        [{ id: 'g1', axis: 'x', position: 10 }],
        undefined,
        {
          activeBreakpointId: 'bp1'
        }
      );
      expect(shared).toEqual(full);
      // 引用可以不同，内容必须逐字节一致
      expect(JSON.stringify(shared)).toBe(JSON.stringify(full));
    });

    it('数组顺序变化（重排/新增）按 id 对位，不会误共享', () => {
      const before = snapshotPageEdit([makeNode('a'), makeNode('b')], null);
      const reshuffled = [makeNode('b'), makeNode('a'), makeNode('z')];
      const shared = snapshotPageEditShared(before, {
        components: reshuffled,
        background: null,
        guides: [],
        activeBreakpointId: ''
      });
      expect(shared.components.map(node => node.id)).toEqual(['b', 'a', 'z']);
      expect(shared.components[0]).toBe(before.components[1]);
      expect(shared.components[1]).toBe(before.components[0]);
    });
  });
});
