/**
 * 20261106-chenweihua:Pinia OKR store 单测（数据层已从 Mock 切到真实接口）。
 *
 * 覆盖点：
 * - 筛选态 setter 的「相同值不 bump」短路、notifyWritten、query 的空串转 undefined
 *   （后端把 '' 当成真实过滤条件会导致查不到数据）；
 * - 🔴 周期引导（ensureCycleLoaded）：初值必须为空而非写死的 'c1'，ID 只能来自接口，
 *   并发去重只发一次请求，失败时把原因交给 cycleError 而不是静默留在空周期上。
 *
 * 替身值用 `cy-real-01` 这类实现里绝不出现的标识，避免断言与兜底常量撞车（绿灯≠被保护）。
 */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useOkrStore } from '@/store/modules/okr';

const apiMocks = vi.hoisted(() => ({
  fetchCurrentCycle: vi.fn()
}));

vi.mock('@/service/api/okr', () => ({ fetchCurrentCycle: apiMocks.fetchCurrentCycle }));

/** 包一层 R 语义的成功响应；只给 store 真正读取的 id 字段 */
function okCycle(id: string | null) {
  return { code: 200, message: '', data: id === null ? null : { id } };
}

describe('okr store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    apiMocks.fetchCurrentCycle.mockReset();
  });

  it('初始状态：周期为空待解析、无部门、无关键词、version 为 0', () => {
    const store = useOkrStore();
    expect(store.cycleId).toBe('');
    expect(store.deptId).toBe('');
    expect(store.keyword).toBe('');
    expect(store.version).toBe(0);
    expect(store.cycleResolved).toBe(false);
    expect(store.cycleError).toBe('');
    expect(store.cycleReady).toBe(false);
  });

  it('ensureCycleLoaded 从真实接口取到周期后 cycleReady 为真', async () => {
    apiMocks.fetchCurrentCycle.mockResolvedValue(okCycle('cy-real-01'));
    const store = useOkrStore();
    await store.ensureCycleLoaded();
    expect(store.cycleId).toBe('cy-real-01');
    expect(store.cycleResolved).toBe(true);
    expect(store.cycleError).toBe('');
    expect(store.cycleReady).toBe(true);
  });

  it('接口返回空周期时不编造 ID：cycleId 留空、cycleReady 为假', async () => {
    apiMocks.fetchCurrentCycle.mockResolvedValue(okCycle(null));
    const store = useOkrStore();
    await store.ensureCycleLoaded();
    expect(store.cycleId).toBe('');
    expect(store.cycleReady).toBe(false);
    expect(store.cycleError).toBe('');
  });

  it('解析失败把原因写进 cycleError 且只尝试一次', async () => {
    apiMocks.fetchCurrentCycle.mockRejectedValue(new Error('接口 500'));
    const store = useOkrStore();
    await store.ensureCycleLoaded();
    expect(store.cycleError).toBe('接口 500');
    expect(store.cycleId).toBe('');
    await store.ensureCycleLoaded();
    expect(apiMocks.fetchCurrentCycle).toHaveBeenCalledTimes(1);
  });

  it('并发去重：多页面同时挂载只发一次请求', async () => {
    apiMocks.fetchCurrentCycle.mockResolvedValue(okCycle('cy-real-02'));
    const store = useOkrStore();
    await Promise.all([store.ensureCycleLoaded(), store.ensureCycleLoaded(), store.ensureCycleLoaded()]);
    expect(apiMocks.fetchCurrentCycle).toHaveBeenCalledTimes(1);
    expect(store.cycleId).toBe('cy-real-02');
  });

  it('setCycleId 变更时 bump，相同值不 bump', () => {
    const store = useOkrStore();
    store.setCycleId('c2');
    expect(store.cycleId).toBe('c2');
    expect(store.version).toBe(1);
    store.setCycleId('c2');
    expect(store.version).toBe(1);
  });

  it('setDeptId 变更时 bump，相同值不 bump', () => {
    const store = useOkrStore();
    store.setDeptId('101');
    expect(store.deptId).toBe('101');
    expect(store.version).toBe(1);
    store.setDeptId('101');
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

  it('resetQuery 清部门与关键词、重新解析周期并 bump', async () => {
    apiMocks.fetchCurrentCycle.mockResolvedValue(okCycle('cy-real-03'));
    const store = useOkrStore();
    await store.ensureCycleLoaded();
    store.setDeptId('202');
    store.setKeyword('留存');
    const before = store.version;
    await store.resetQuery();
    expect(apiMocks.fetchCurrentCycle).toHaveBeenCalledTimes(2);
    expect(store.deptId).toBe('');
    expect(store.keyword).toBe('');
    expect(store.cycleId).toBe('cy-real-03');
    expect(store.version).toBe(before + 1);
  });

  it('bump 手动递增 version', () => {
    const store = useOkrStore();
    store.bump();
    store.bump();
    expect(store.version).toBe(2);
  });

  it('notifyWritten 写文案并 bump（一写多刷不允许漏 bump）', () => {
    const store = useOkrStore();
    store.notifyWritten('已保存');
    expect(store.lastWriteMessage).toBe('已保存');
    expect(store.version).toBe(1);
  });

  it('consumeWriteMessage 取走即清空，重复取返回空串', () => {
    // 🔴 这是「一次写入只弹一条提示」的底层依据：页面侧多个区块的 watch 靠这里的清空动作互相让位。
    const store = useOkrStore();
    store.notifyWritten('已保存');
    expect(store.consumeWriteMessage()).toBe('已保存');
    expect(store.lastWriteMessage).toBe('');
    expect(store.consumeWriteMessage()).toBe('');
  });

  it('连续两次同名操作：第二次仍能取到文案（纯字符串比较会漏弹的那种）', () => {
    const store = useOkrStore();
    store.notifyWritten('已保存');
    expect(store.consumeWriteMessage()).toBe('已保存');
    store.notifyWritten('已保存');
    expect(store.consumeWriteMessage()).toBe('已保存');
  });

  it('query computed：空串转 undefined，赋值后同步更新', () => {
    const store = useOkrStore();
    expect(store.query).toEqual({ cycleId: undefined, deptId: undefined, keyword: undefined });
    store.setCycleId('c8');
    store.setDeptId('109');
    store.setKeyword('留存率');
    expect(store.query).toEqual({ cycleId: 'c8', deptId: '109', keyword: '留存率' });
  });
});
