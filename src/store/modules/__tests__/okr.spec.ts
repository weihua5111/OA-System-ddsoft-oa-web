/**
 * 20261010-chenweihua:Pinia OKR store 单测。
 *
 * 覆盖点：筛选态 setter的「相同值不bump」短路、resetQuery、markPendingMetricUpdate 去重、
 * query computed 的空串转 undefined（后端把 '' 当成真实过滤条件会导致查不到数据）。
 */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { useOkrStore } from '@/store/modules/okr';

describe('okr store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('初始状态：默认周期 c1、无团队、无关键词、version 为 0', () => {
    const store = useOkrStore();
    expect(store.cycleId).toBe('c1');
    expect(store.teamId).toBe('');
    expect(store.keyword).toBe('');
    expect(store.version).toBe(0);
    expect(store.initialized).toBe(false);
    expect(store.pendingMetricUpdateKrIds).toEqual([]);
  });

  it('ensureInitialized 只生效一次', () => {
    const store = useOkrStore();
    store.ensureInitialized();
    expect(store.initialized).toBe(true);
    store.ensureInitialized();
    expect(store.initialized).toBe(true);
  });

  it('setCycleId 变更时 bump，相同值不 bump', () => {
    const store = useOkrStore();
    store.setCycleId('c2');
    expect(store.cycleId).toBe('c2');
    expect(store.version).toBe(1);
    store.setCycleId('c2');
    expect(store.version).toBe(1);
  });

  it('setTeamId 变更时 bump，相同值不 bump', () => {
    const store = useOkrStore();
    store.setTeamId('t1');
    expect(store.teamId).toBe('t1');
    expect(store.version).toBe(1);
    store.setTeamId('t1');
    expect(store.version).toBe(1);
  });

  it('setKeyword 变更时 bump，相同值不 bump', () => {
    const store = useOkrStore();
    store.setKeyword('增长');
    expect(store.keyword).toBe('增长');
    expect(store.version).toBe(1);
    store.setKeyword('增长');
    expect(store.version).toBe(1);
  });

  it('resetQuery 恢复默认并 bump', () => {
    const store = useOkrStore();
    store.setCycleId('c3');
    store.setTeamId('t2');
    store.setKeyword('留存');
    const before = store.version;
    store.resetQuery();
    expect(store.cycleId).toBe('c1');
    expect(store.teamId).toBe('');
    expect(store.keyword).toBe('');
    expect(store.version).toBe(before + 1);
  });

  it('bump 手动递增 version', () => {
    const store = useOkrStore();
    store.bump();
    store.bump();
    expect(store.version).toBe(2);
  });

  it('markPendingMetricUpdate 去重且不改 KR 数值', () => {
    const store = useOkrStore();
    store.markPendingMetricUpdate('kr-1');
    store.markPendingMetricUpdate('kr-1');
    expect(store.pendingMetricUpdateKrIds).toEqual(['kr-1']);
    store.markPendingMetricUpdate('kr-2');
    expect(store.pendingMetricUpdateKrIds).toEqual(['kr-1', 'kr-2']);
  });

  it('query computed：空串转 undefined，赋值后同步更新', () => {
    const store = useOkrStore();
    expect(store.query).toEqual({ cycleId: 'c1', teamId: undefined, keyword: undefined });
    store.setTeamId('t9');
    store.setKeyword('留存率');
    expect(store.query).toEqual({ cycleId: 'c1', teamId: 't9', keyword: '留存率' });
  });
});
