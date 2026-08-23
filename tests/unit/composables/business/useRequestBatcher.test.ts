/**
 * useRequestBatcher Hook 测试
 * 测试请求批量合并功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { nextTick, ref } from 'vue';

describe('useRequestBatcher Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('初始化', () => {
    it('应该创建 useRequestBatcher hook', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: async () => new Map(),
      });

      expect(batcher).toBeDefined();
      expect(batcher.add).toBeDefined();
      expect(batcher.flush).toBeDefined();
      expect(batcher.clear).toBeDefined();
      expect(batcher.queueSize).toBeDefined();
      expect(batcher.loading).toBeDefined();
    });

    it('初始 queueSize 应该为 0', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: async () => new Map(),
      });

      expect(batcher.queueSize.value).toHaveLength(0);
    });

    it('初始 loading 应该为 false', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: async () => new Map(),
      });

      expect(batcher.loading.value).toBe(false);
    });
  });

  describe('add - 添加请求', () => {
    it('应该返回 Promise', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: async (keys) => {
          const map = new Map();
          keys.forEach((k) => map.set(k, { id: k, name: `Item ${k}` }));
          return map;
        },
      });

      const result = batcher.add('key1');
      expect(result).toBeInstanceOf(Promise);
    });

    it('添加请求后 queueSize 应该增加', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: async (keys) => {
          const map = new Map();
          keys.forEach((k) => map.set(k, { id: k }));
          return map;
        },
      });

      batcher.add('key1');
      expect(batcher.queueSize.value).toHaveLength(1);
    });

    it('达到 batchSize 时应该立即触发批量请求', async () => {
      const batchRequest = vi.fn().mockImplementation(async (keys) => {
        const map = new Map();
        keys.forEach((k) => map.set(k, { id: k }));
        return map;
      });

      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 3,
        batchInterval: 1000,
        batchRequest,
      });

      batcher.add('key1');
      batcher.add('key2');
      expect(batchRequest).not.toHaveBeenCalled();

      batcher.add('key3');
      expect(batchRequest).toHaveBeenCalledWith(['key1', 'key2', 'key3']);
    });
  });

  describe('flush - 手动刷新', () => {
    it('应该立即执行当前队列', async () => {
      const batchRequest = vi.fn().mockImplementation(async (keys) => {
        const map = new Map();
        keys.forEach((k) => map.set(k, { id: k }));
        return map;
      });

      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 1000,
        batchRequest,
      });

      batcher.add('key1');
      batcher.add('key2');
      batcher.flush();

      expect(batchRequest).toHaveBeenCalledWith(['key1', 'key2']);
    });

    it('flush 后 queueSize 应该清空', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 1000,
        batchRequest: async (keys) => {
          const map = new Map();
          keys.forEach((k) => map.set(k, { id: k }));
          return map;
        },
      });

      batcher.add('key1');
      batcher.flush();
      await vi.runAllTimersAsync();

      expect(batcher.queueSize.value).toHaveLength(0);
    });
  });

  describe('clear - 清空队列', () => {
    it('应该清空队列', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 1000,
        batchRequest: async () => new Map(),
      });

      batcher.add('key1');
      batcher.add('key2');

      batcher.clear();

      expect(batcher.queueSize.value).toHaveLength(0);
    });

    it('清空队列应该拒绝所有待处理的 Promise', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 1000,
        batchRequest: async () => new Map(),
      });

      const promise1 = batcher.add('key1');
      batcher.clear();

      await expect(promise1).rejects.toThrow('Queue cleared');
    });
  });

  describe('时间窗口触发', () => {
    it('时间窗口到期时应该触发批量请求', async () => {
      const batchRequest = vi.fn().mockImplementation(async (keys) => {
        const map = new Map();
        keys.forEach((k) => map.set(k, { id: k }));
        return map;
      });

      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest,
      });

      batcher.add('key1');
      expect(batchRequest).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(100);
      expect(batchRequest).toHaveBeenCalledWith(['key1']);
    });

    it('批量请求完成后应该分发结果', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: async (keys) => {
          const map = new Map();
          keys.forEach((k) => map.set(k, { id: k, name: `Result ${k}` }));
          return map;
        },
      });

      const promise = batcher.add('key1');
      await vi.advanceTimersByTimeAsync(100);

      const result = await promise;
      expect(result).toEqual({ id: 'key1', name: 'Result key1' });
    });

    it('批量请求失败时应该 reject 所有请求', async () => {
      const { useRequestBatcher } = await import('@/composables/useRequestBatcher');
      const batcher = useRequestBatcher({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: async () => {
          throw new Error('Batch request failed');
        },
      });

      const promise = batcher.add('key1');
      await vi.advanceTimersByTimeAsync(100);

      await expect(promise).rejects.toThrow('Batch request failed');
    });
  });

  describe('createBatcherFactory', () => {
    it('应该创建带默认配置的批处理器工厂', async () => {
      const { createBatcherFactory } = await import('@/composables/useRequestBatcher');
      const createBatcher = createBatcherFactory({
        batchKey: 'default',
        batchSize: 5,
        batchInterval: 200,
      });

      const batcher = createBatcher({
        batchKey: 'custom',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: async () => new Map(),
      });

      expect(batcher).toBeDefined();
      expect(batcher.queueSize.value).toHaveLength(0);
    });
  });
});
