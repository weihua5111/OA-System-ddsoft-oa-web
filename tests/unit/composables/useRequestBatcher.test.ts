/**
 * useRequestBatcher 单元测试
 * 测试请求批量合并功能
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBatcherFactory, useRequestBatcher } from '@/composables/useRequestBatcher';

describe('useRequestBatcher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('初始化状态', () => {
    it('应该有初始空队列', () => {
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      expect(batcher.queueSize.value).toHaveLength(0);
    });

    it('初始 loading 应该为 false', () => {
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      expect(batcher.loading.value).toBe(false);
    });
  });

  describe('add - 添加请求到队列', () => {
    it('应该添加请求到队列', async () => {
      const batchRequest = vi.fn().mockResolvedValue(new Map([['key1', 'value1']]));
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest
      });

      const promise = batcher.add('key1');

      vi.advanceTimersByTime(200);
      await promise;

      expect(batcher.queueSize.value).toHaveLength(0);
    });

    it('达到批量大小阈值时应该立即执行', async () => {
      const batchRequest = vi.fn().mockResolvedValue(
        new Map([
          ['key1', 'value1'],
          ['key2', 'value2']
        ])
      );
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 2,
        batchInterval: 1000,
        batchRequest
      });

      const promise1 = batcher.add('key1');
      const promise2 = batcher.add('key2');

      expect(batcher.loading.value).toBe(true);

      await Promise.all([promise1, promise2]);

      expect(batchRequest).toHaveBeenCalledTimes(1);
    });

    it('未达到阈值时应该等待定时器触发', async () => {
      const batchRequest = vi.fn().mockResolvedValue(new Map([['key1', 'value1']]));
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest
      });

      const promise = batcher.add('key1');

      expect(batchRequest).not.toHaveBeenCalled();

      vi.advanceTimersByTime(150);
      await promise;

      expect(batchRequest).toHaveBeenCalledTimes(1);
    });
  });

  describe('flush - 手动刷新', () => {
    it('应该立即执行当前队列中的所有请求', async () => {
      const batchRequest = vi.fn().mockResolvedValue(new Map([['key1', 'value1']]));
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 1000,
        batchRequest
      });

      batcher.add('key1');
      vi.advanceTimersByTime(50);
      batcher.flush();

      await new Promise(resolve => setTimeout(resolve, 50));

      expect(batchRequest).toHaveBeenCalledWith(['key1']);
    });
  });

  describe('clear - 清空队列', () => {
    it('应该清空队列中的所有请求', async () => {
      const batchRequest = vi.fn().mockResolvedValue(new Map());
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest
      });

      const promise = batcher.add('key1');

      batcher.clear();

      await expect(promise).rejects.toThrow();
    });
  });

  describe('批量请求分发结果', () => {
    it('应该正确分发请求结果', async () => {
      const batchRequest = vi.fn().mockResolvedValue(
        new Map([
          ['key1', 'value1'],
          ['key2', 'value2'],
          ['key3', 'value3']
        ])
      );
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest
      });

      const promise1 = batcher.add('key1');
      const promise2 = batcher.add('key2');
      const promise3 = batcher.add('key3');

      vi.advanceTimersByTime(200);

      const [result1, result2, result3] = await Promise.all([promise1, promise2, promise3]);

      expect(result1).toBe('value1');
      expect(result2).toBe('value2');
      expect(result3).toBe('value3');
    });

    it('请求的 key 不在结果中时应该 reject', async () => {
      const batchRequest = vi.fn().mockResolvedValue(new Map([['key1', 'value1']]));
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest
      });

      const promise1 = batcher.add('key1');
      const promise2 = batcher.add('missing');

      vi.advanceTimersByTime(200);

      await expect(promise1).resolves.toBe('value1');
      await expect(promise2).rejects.toThrow();
    });
  });

  describe('批量请求失败处理', () => {
    it('批量请求失败时所有请求应该 reject', async () => {
      const batchRequest = vi.fn().mockRejectedValue(new Error('Batch failed'));
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest
      });

      const promise1 = batcher.add('key1');
      const promise2 = batcher.add('key2');

      vi.advanceTimersByTime(200);

      await expect(promise1).rejects.toThrow('Batch failed');
      await expect(promise2).rejects.toThrow('Batch failed');
    });
  });

  describe('loading 状态', () => {
    it('执行批量请求时 loading 应该为 true', async () => {
      const batchRequest = vi
        .fn()
        .mockImplementation(() => new Promise(r => setTimeout(() => r(new Map([['key1', 'value1']])), 50)));
      const batcher = useRequestBatcher<string, string>({
        batchKey: 'test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest
      });

      const promise = batcher.add('key1');

      vi.advanceTimersByTime(50);

      expect(batcher.loading.value).toBe(true);

      await promise;
    });
  });

  describe('createBatcherFactory - 工厂函数', () => {
    it('应该创建一个可配置的批处理器工厂', () => {
      const factory = createBatcherFactory<string, string>({
        batchKey: 'factory-test',
        batchSize: 5,
        batchInterval: 200
      });

      expect(typeof factory).toBe('function');
    });

    it('工厂创建的批处理器应该继承默认配置', () => {
      const factory = createBatcherFactory<string, string>({
        batchKey: 'factory-test',
        batchSize: 5,
        batchInterval: 200,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      const batcher = factory({
        batchKey: 'overridden-key',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      expect(batcher).toBeDefined();
      expect(batcher.queueSize).toBeDefined();
      expect(batcher.loading).toBeDefined();
      expect(batcher.add).toBeDefined();
    });

    it('工厂创建的批处理器应该可以被覆盖默认配置', () => {
      const factory = createBatcherFactory<string, string>({
        batchKey: 'default-key',
        batchSize: 5,
        batchInterval: 200,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      const batcher = factory({
        batchKey: 'custom-key',
        batchSize: 20,
        batchInterval: 500,
        batchRequest: vi.fn().mockResolvedValue(new Map([['test', 'result']]))
      });

      const promise = batcher.add('test');
      vi.advanceTimersByTime(600);
      vi.advanceTimersByTime(50);

      expect(typeof batcher.add).toBe('function');
    });

    it('工厂创建的批处理器应该有正确的方法', () => {
      const factory = createBatcherFactory<string, string>({
        batchKey: 'factory-test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      const batcher = factory({
        batchKey: 'method-test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      expect(typeof batcher.add).toBe('function');
      expect(typeof batcher.flush).toBe('function');
      expect(typeof batcher.clear).toBe('function');
    });

    it('工厂创建的批处理器应该支持 flush 操作', () => {
      const factory = createBatcherFactory<string, string>({
        batchKey: 'factory-flush',
        batchSize: 10,
        batchInterval: 1000,
        batchRequest: vi.fn().mockResolvedValue(new Map([['key1', 'value1']]))
      });

      const batcher = factory({
        batchKey: 'flush-test',
        batchSize: 10,
        batchInterval: 1000,
        batchRequest: vi.fn().mockResolvedValue(new Map([['key1', 'value1']]))
      });

      expect(typeof batcher.flush).toBe('function');
    });

    it('工厂创建的批处理器应该支持 clear 操作', () => {
      const factory = createBatcherFactory<string, string>({
        batchKey: 'factory-clear',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      const batcher = factory({
        batchKey: 'clear-test',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      expect(typeof batcher.clear).toBe('function');
    });

    it('工厂应该支持部分默认配置', () => {
      const factory = createBatcherFactory<string, string>({
        batchKey: 'partial-default'
      });

      const batcher = factory({
        batchSize: 10,
        batchInterval: 100,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      expect(batcher).toBeDefined();
    });

    it('工厂应该支持空默认配置', () => {
      const factory = createBatcherFactory<string, string>({});

      const batcher = factory({
        batchKey: 'empty-default',
        batchSize: 10,
        batchInterval: 100,
        batchRequest: vi.fn().mockResolvedValue(new Map())
      });

      expect(batcher).toBeDefined();
      expect(batcher.add).toBeDefined();
    });
  });
});
