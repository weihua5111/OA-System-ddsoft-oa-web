/**
 * 多标签同步协议单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { parseTabSyncMessage, tabSyncChannelName } from './protocol';

describe('tabSync/protocol', () => {
  it('频道名按项目隔离', () => {
    expect(tabSyncChannelName('p1')).toBe('studio.tabsync.p1');
  });

  it('解析 docSaved；脏字段丢弃', () => {
    const ok = parseTabSyncMessage({
      t: 'docSaved',
      from: 'tab_1',
      projectId: 'proj',
      projectRevision: 3,
      pageRevisions: { pg1: 2, bad: 'x' },
      at: 100
    });
    expect(ok).toEqual({
      t: 'docSaved',
      from: 'tab_1',
      projectId: 'proj',
      projectRevision: 3,
      pageRevisions: { pg1: 2 },
      at: 100
    });
    expect(parseTabSyncMessage({ t: 'hello' })).toBeNull();
    expect(parseTabSyncMessage(null)).toBeNull();
  });
});
