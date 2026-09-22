/**
 * 事件调试日志单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  clearEventLog,
  listEventLog,
  pushEventLog,
  resetEventLogForTest,
  snapshotVariables
} from './debugLog';

describe('event/debugLog', () => {
  it('序号单调递增；满容量丢最早', () => {
    resetEventLogForTest();
    for (let i = 0; i < 205; i += 1) {
      pushEventLog({
        kind: 'node',
        trigger: 'click',
        nodeId: 'n',
        actionTypes: ['navigate'],
        variables: {}
      });
    }
    const list = listEventLog();
    expect(list).toHaveLength(200);
    expect(list[0]!.seq).toBe(6);
    expect(list[list.length - 1]!.seq).toBe(205);
    clearEventLog();
    expect(listEventLog()).toHaveLength(0);
  });

  it('变量快照为浅拷贝', () => {
    const m = new Map<string, string | number | boolean>([['a', 1]]);
    const snap = snapshotVariables(m);
    m.set('a', 2);
    expect(snap.a).toBe(1);
  });
});
