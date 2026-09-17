/**
 * 20260918-chenweihua
 * history store：双预算裁剪、合并、清空 future。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { HISTORY_MAX_STEPS } from '../core/constants';
import { snapshotPageEdit } from '../core/historySnapshot';
import type { ComponentSchema } from '../types';
import { useHistoryStore } from './history';

function node(id: string): ComponentSchema {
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

function entry(label: string, id: string, at: number) {
  return {
    label,
    pageId: 'p1',
    before: snapshotPageEdit([], null),
    after: snapshotPageEdit([node(id)], null),
    at
  };
}

describe('stores/history', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('push 清空 future；合并同 label 窗口内条目', () => {
    const history = useHistoryStore();
    history.push(entry('外观', 'a', 1000));
    const orphan = { ...entry('外观', 'x', 1), bytes: 10 };
    history.pushFuture(orphan);
    expect(history.future.length).toBe(1);

    history.push(entry('外观', 'b', 1200));
    expect(history.past).toHaveLength(1);
    expect(history.past[0].after.components[0].id).toBe('b');
    expect(history.future).toHaveLength(0);
  });

  it('步数超过 HISTORY_MAX_STEPS 时裁掉最旧', () => {
    const history = useHistoryStore();
    for (let i = 0; i < HISTORY_MAX_STEPS + 10; i += 1) {
      history.push(entry(`步进-${i}`, `n${i}`, i * 10_000));
    }
    expect(history.past.length).toBe(HISTORY_MAX_STEPS);
    expect(history.past[0].label).toBe('步进-10');
  });

  it('merge:false 时同 label 窗口内也不合并（参考线离散操作）', () => {
    const history = useHistoryStore();
    history.push(entry('添加参考线', 'a', 1000), { merge: false });
    history.push(entry('添加参考线', 'b', 1100), { merge: false });
    expect(history.past).toHaveLength(2);
    expect(history.past[0].after.components[0].id).toBe('a');
    expect(history.past[1].after.components[0].id).toBe('b');
  });
});
