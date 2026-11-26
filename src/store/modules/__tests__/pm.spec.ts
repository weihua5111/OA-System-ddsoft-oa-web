import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePmStore } from '../pm';

vi.mock('@/service/api/pm', () => ({
  pmProjectApi: {
    detail: vi.fn(async (id: string) => ({ id, name: '测试项目', version: 0 })),
    config: vi.fn(async () => ({ workflow: {}, roles: [] }))
  }
}));

describe('pm store（20261127-chenweihua）', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
  });

  it('视图配置本地持久化往返', () => {
    const store = usePmStore();
    const cfg = { columns: ['title', 'status'], filters: { priority: 'P0' } };
    store.saveViewConfig('p1', 'list', cfg);
    const loaded = store.loadViewConfig<typeof cfg>('p1', 'list');
    expect(loaded).toEqual(cfg);
  });

  it('视图配置按项目+视图类型隔离', () => {
    const store = usePmStore();
    store.saveViewConfig('p1', 'list', { a: 1 });
    store.saveViewConfig('p2', 'list', { a: 2 });
    store.saveViewConfig('p1', 'kanban', { b: 3 });
    expect(store.loadViewConfig<{ a: number }>('p1', 'list')).toEqual({ a: 1 });
    expect(store.loadViewConfig<{ a: number }>('p2', 'list')).toEqual({ a: 2 });
    expect(store.loadViewConfig<{ b: number }>('p1', 'kanban')).toEqual({ b: 3 });
  });

  it('损坏 JSON 返回 null 不抛', () => {
    const store = usePmStore();
    localStorage.setItem('pm:view:p1:list', '{bad json');
    expect(store.loadViewConfig('p1', 'list')).toBeNull();
  });

  it('项目缓存命中不重复请求', async () => {
    const store = usePmStore();
    const { pmProjectApi } = await import('@/service/api/pm');
    await store.loadProject('p1');
    await store.loadProject('p1');
    expect(pmProjectApi.detail).toHaveBeenCalledTimes(1);
    store.invalidate('p1');
    await store.loadProject('p1');
    expect(pmProjectApi.detail).toHaveBeenCalledTimes(2);
  });
});
