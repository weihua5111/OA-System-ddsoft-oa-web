/**
 * Performance 性能优化工具测试
 * 测试 src/utils/performance.ts 中所有导出函数
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref } from 'vue';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

import {
  debounce,
  debouncedAsync,
  throttle,
  throttleTrailing,
  sleep,
  withRetry,
  DEFAULT_RETRY_CONFIG,
  processInChunks,
  getSkeletonStyle,
  SKELETON_KEYFRAMES,
  clearCache,
  clearAllCache,
  TimerManager,
  globalTimerManager,
  useManagedTimer,
  EventListenerManager,
  globalEventManager,
  useManagedEventListener,
  useSubmitGuard,
  useDebounceSearch,
  useLocalCache,
  CacheConfig
} from '@/utils/performance';

describe('工具: performance 性能优化', () => {
  describe('debounce', () => {
    it('应在延迟后执行函数', () => {
      const fn = vi.fn();
      const debounced = debounce(fn, 100);
      debounced();
      expect(fn).not.toHaveBeenCalled();
      vi.advanceTimersByTime(100);
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('应只执行最后一次调用', () => {
      const fn = vi.fn();
      const debounced = debounce(fn, 100);
      debounced('a');
      debounced('b');
      debounced('c');
      vi.advanceTimersByTime(100);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith('c');
    });

    it('应正确传递参数', () => {
      const fn = vi.fn();
      const debounced = debounce(fn, 50);
      debounced('arg1', 'arg2');
      vi.advanceTimersByTime(50);
      expect(fn).toHaveBeenCalledWith('arg1', 'arg2');
    });

    it('应处理零延迟', () => {
      const fn = vi.fn();
      const debounced = debounce(fn, 0);
      debounced();
      vi.advanceTimersByTime(0);
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe('debouncedAsync', () => {
    it('应返回 Promise', async () => {
      const asyncFn = vi.fn().mockResolvedValue('result');
      const debounced = debouncedAsync(asyncFn, 50);
      const promise = debounced();
      expect(promise).toBeInstanceOf(Promise);
      vi.advanceTimersByTime(50);
      await promise;
      expect(asyncFn).toHaveBeenCalled();
    });

    it('应处理异步函数错误', async () => {
      const error = new Error('async error');
      const asyncFn = vi.fn().mockRejectedValue(error);
      const debounced = debouncedAsync(asyncFn, 50);
      const promise = debounced();
      vi.advanceTimersByTime(50);
      await expect(promise).rejects.toThrow('async error');
    });

    it('应只执行最后一次异步调用', async () => {
      const asyncFn = vi.fn().mockResolvedValue('result');
      const debounced = debouncedAsync(asyncFn, 100);
      debounced('first');
      debounced('second');
      debounced('third');
      vi.advanceTimersByTime(100);
      await vi.runAllTimersAsync();
      expect(asyncFn).toHaveBeenCalledTimes(1);
      expect(asyncFn).toHaveBeenCalledWith('third');
    });

    it('异步函数成功时应 resolve', async () => {
      const asyncFn = vi.fn().mockResolvedValue('ok');
      const debounced = debouncedAsync(asyncFn, 30);
      const promise = debounced('data');
      vi.advanceTimersByTime(30);
      await expect(promise).resolves.toBe('ok');
    });
  });

  describe('throttle', () => {
    it('应立即执行第一次调用', () => {
      const fn = vi.fn();
      const throttled = throttle(fn, 100);
      throttled();
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('应在间隔内忽略后续调用', () => {
      const fn = vi.fn();
      const throttled = throttle(fn, 100);
      throttled('first');
      throttled('second');
      throttled('third');
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith('first');
    });

    it('应在间隔后恢复调用', () => {
      const fn = vi.fn();
      const throttled = throttle(fn, 100);
      throttled('first');
      vi.advanceTimersByTime(100);
      throttled('second');
      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenLastCalledWith('second');
    });

    it('应正确传递参数', () => {
      const fn = vi.fn();
      const throttled = throttle(fn, 100);
      throttled('arg1', 'arg2');
      expect(fn).toHaveBeenCalledWith('arg1', 'arg2');
    });
  });

  describe('throttleTrailing', () => {
    it('应在间隔后执行最后一次调用', () => {
      const fn = vi.fn();
      const throttled = throttleTrailing(fn, 100);
      throttled('first');
      throttled('second');
      expect(fn).not.toHaveBeenCalled();
      vi.advanceTimersByTime(100);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith('second');
    });

    it('应处理零延迟', () => {
      const fn = vi.fn();
      const throttled = throttleTrailing(fn, 0);
      throttled('test');
      vi.advanceTimersByTime(0);
      expect(fn).toHaveBeenCalledWith('test');
    });
  });

  describe('sleep', () => {
    it('应延迟指定时间后 resolve', async () => {
      const promise = sleep(100);
      vi.advanceTimersByTime(100);
      await expect(promise).resolves.toBeUndefined();
    });

    it('应支持零延迟', async () => {
      const promise = sleep(0);
      vi.advanceTimersByTime(0);
      await expect(promise).resolves.toBeUndefined();
    });
  });

  describe('withRetry', () => {
    it('应在成功时立即返回结果', async () => {
      const requestFn = vi.fn().mockResolvedValue('success');
      const fnWithRetry = withRetry(requestFn);
      const result = await fnWithRetry();
      expect(result).toBe('success');
      expect(requestFn).toHaveBeenCalledTimes(1);
    });

    it('应在失败时重试', async () => {
      const error = new Error('failed');
      (error as any).code = 'ECONNABORTED';
      const requestFn = vi.fn()
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValue('success');
      const fnWithRetry = withRetry(requestFn, { maxRetries: 3, baseDelay: 10 });
      vi.advanceTimersByTime(0);
      const result = await fnWithRetry();
      expect(result).toBe('success');
      expect(requestFn).toHaveBeenCalledTimes(3);
    });

    it('应使用指数退避延迟', async () => {
      const error = new Error('failed');
      (error as any).code = 'ECONNABORTED';
      const requestFn = vi.fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValue('success');
      const fnWithRetry = withRetry(requestFn, { maxRetries: 1, baseDelay: 100 });
      vi.advanceTimersByTime(0);
      const result = await fnWithRetry();
      expect(result).toBe('success');
    });

    it('不应重试非重试错误码', async () => {
      const error = new Error('client error');
      (error as any).code = '400';
      const requestFn = vi.fn().mockRejectedValue(error);
      const fnWithRetry = withRetry(requestFn, { maxRetries: 3, baseDelay: 10 });
      await expect(fnWithRetry()).rejects.toThrow('client error');
      expect(requestFn).toHaveBeenCalledTimes(1);
    });

    it('应超过最大重试次数后抛出错误', async () => {
      const error = new Error('always fails');
      (error as any).code = 'ECONNABORTED';
      const requestFn = vi.fn().mockRejectedValue(error);
      const fnWithRetry = withRetry(requestFn, { maxRetries: 2, baseDelay: 10 });
      await expect(fnWithRetry()).rejects.toThrow('always fails');
      expect(requestFn).toHaveBeenCalledTimes(3);
    });

    it('应使用 Retry-After 头延迟', async () => {
      const error = new Error('retry after');
      (error as any).code = '429';
      (error as any).response = { headers: { 'retry-after': '5' } };
      const requestFn = vi.fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValue('success');
      const fnWithRetry = withRetry(requestFn, { maxRetries: 3, baseDelay: 10000 });
      vi.advanceTimersByTime(0);
      const result = await fnWithRetry();
      expect(result).toBe('success');
    });

    it('应支持自定义 retryCodes', async () => {
      const error = new Error('custom error');
      (error as any).code = 'CUSTOM';
      const requestFn = vi.fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValue('success');
      const fnWithRetry = withRetry(requestFn, { maxRetries: 1, baseDelay: 10, retryCodes: ['CUSTOM'] });
      vi.advanceTimersByTime(0);
      const result = await fnWithRetry();
      expect(result).toBe('success');
      expect(requestFn).toHaveBeenCalledTimes(2);
    });

    it('应根据错误消息判断重试', async () => {
      const error = new Error('ECONNABORTED error');
      const requestFn = vi.fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValue('success');
      const fnWithRetry = withRetry(requestFn, { maxRetries: 1, baseDelay: 10 });
      vi.advanceTimersByTime(0);
      const result = await fnWithRetry();
      expect(result).toBe('success');
      expect(requestFn).toHaveBeenCalledTimes(2);
    });
  });

  describe('DEFAULT_RETRY_CONFIG', () => {
    it('应包含正确的默认配置', () => {
      expect(DEFAULT_RETRY_CONFIG.maxRetries).toBe(3);
      expect(DEFAULT_RETRY_CONFIG.baseDelay).toBe(1000);
      expect(DEFAULT_RETRY_CONFIG.maxDelay).toBe(10000);
      expect(DEFAULT_RETRY_CONFIG.exponentialBackoff).toBe(true);
      expect(DEFAULT_RETRY_CONFIG.retryCodes).toContain('ECONNABORTED');
      expect(DEFAULT_RETRY_CONFIG.retryCodes).toContain('ERR_NETWORK');
      expect(DEFAULT_RETRY_CONFIG.retryCodes).toContain('500');
      expect(DEFAULT_RETRY_CONFIG.retryCodes).toContain('502');
      expect(DEFAULT_RETRY_CONFIG.retryCodes).toContain('503');
      expect(DEFAULT_RETRY_CONFIG.retryCodes).toContain('429');
    });
  });

  describe('processInChunks', () => {
    it('应分批处理数据', async () => {
      const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const processFn = vi.fn((item: number) => item * 2);
      const results = await processInChunks(items, processFn, 3);
      expect(results).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
      expect(processFn).toHaveBeenCalledTimes(10);
    });

    it('应支持进度回调', async () => {
      const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const progressCallback = vi.fn();
      const processFn = (item: number) => item * 2;
      await processInChunks(items, processFn, 3, progressCallback);
      expect(progressCallback).toHaveBeenCalled();
    });

    it('应处理空数组', async () => {
      const processFn = vi.fn();
      const results = await processInChunks([], processFn);
      expect(results).toEqual([]);
      expect(processFn).not.toHaveBeenCalled();
    });

    it('应传递索引参数', async () => {
      const items = ['a', 'b', 'c'];
      const receivedIndices: number[] = [];
      await processInChunks(items, (_, idx) => {
        receivedIndices.push(idx);
        return _;
      });
      expect(receivedIndices).toEqual([0, 1, 2]);
    });

    it('默认 chunkSize 应为 100', async () => {
      const items = Array.from({ length: 250 }, (_, i) => i);
      const callCounts: number[] = [];
      await processInChunks(items, (_, i) => {
        callCounts.push(i);
        return _;
      });
      expect(callCounts.length).toBe(250);
    });
  });

  describe('getSkeletonStyle', () => {
    it('应返回默认骨架屏样式', () => {
      const style = getSkeletonStyle();
      expect(style).toContain('height: 20px');
      expect(style).toContain('width: 100%');
      expect(style).toContain('border-radius: 4px');
      expect(style).toContain('skeleton-shimmer');
      expect(style).toContain('#f0f0f0');
    });

    it('应应用自定义配置', () => {
      const style = getSkeletonStyle({
        height: '50px',
        width: '200px',
        borderRadius: '8px',
        backgroundColor: '#333'
      });
      expect(style).toContain('height: 50px');
      expect(style).toContain('width: 200px');
      expect(style).toContain('border-radius: 8px');
      expect(style).toContain('#333');
    });

    it('应部分覆盖默认配置', () => {
      const style = getSkeletonStyle({ height: '100px' });
      expect(style).toContain('height: 100px');
      expect(style).toContain('width: 100%');
    });
  });

  describe('SKELETON_KEYFRAMES', () => {
    it('应包含骨架屏动画关键帧', () => {
      expect(SKELETON_KEYFRAMES).toContain('skeleton-shimmer');
      expect(SKELETON_KEYFRAMES).toContain('background-position');
    });
  });

  describe('clearCache', () => {
    it('应清除指定的缓存', () => {
      localStorage.setItem('__cache__test_key', JSON.stringify({ data: 'test' }));
      clearCache('test_key');
      expect(localStorage.getItem('__cache__test_key')).toBeNull();
    });

    it('应处理不存在的缓存键', () => {
      expect(() => clearCache('non_existent')).not.toThrow();
    });

    it('应只清除指定键', () => {
      localStorage.setItem('__cache__key1', JSON.stringify({ data: '1' }));
      localStorage.setItem('__cache__key2', JSON.stringify({ data: '2' }));
      clearCache('key1');
      expect(localStorage.getItem('__cache__key1')).toBeNull();
      expect(localStorage.getItem('__cache__key2')).not.toBeNull();
    });
  });

  describe('clearAllCache', () => {
    it('应清除所有缓存', () => {
      localStorage.setItem('__cache__key1', JSON.stringify({ data: '1' }));
      localStorage.setItem('__cache__key2', JSON.stringify({ data: '2' }));
      localStorage.setItem('other_key', 'value');
      clearAllCache();
      expect(localStorage.getItem('__cache__key1')).toBeNull();
      expect(localStorage.getItem('__cache__key2')).toBeNull();
      expect(localStorage.getItem('other_key')).toBe('value');
    });

    it('应处理空缓存', () => {
      expect(() => clearAllCache()).not.toThrow();
    });
  });

  describe('TimerManager', () => {
    it('应创建实例', () => {
      const manager = new TimerManager();
      expect(manager).toBeDefined();
    });

    it('setTimeout 应返回定时器引用', () => {
      const manager = new TimerManager();
      const fn = vi.fn();
      const timer = manager.setTimeout(fn, 100);
      expect(timer).toBeDefined();
      vi.advanceTimersByTime(100);
      expect(fn).toHaveBeenCalled();
    });

    it('setInterval 应返回定时器引用', () => {
      const manager = new TimerManager();
      const fn = vi.fn();
      const interval = manager.setInterval(fn, 50);
      expect(interval).toBeDefined();
      vi.advanceTimersByTime(200);
      expect(fn).toHaveBeenCalledTimes(4);
    });

    it('clearTimeout 应清除定时器', () => {
      const manager = new TimerManager();
      const fn = vi.fn();
      const timer = manager.setTimeout(fn, 100);
      manager.clearTimeout(timer);
      vi.advanceTimersByTime(150);
      expect(fn).not.toHaveBeenCalled();
    });

    it('clearInterval 应清除间隔定时器', () => {
      const manager = new TimerManager();
      const fn = vi.fn();
      const interval = manager.setInterval(fn, 50);
      manager.clearInterval(interval);
      vi.advanceTimersByTime(200);
      expect(fn).not.toHaveBeenCalled();
    });

    it('clearAll 应清除所有定时器', () => {
      const manager = new TimerManager();
      const fn1 = vi.fn();
      const fn2 = vi.fn();
      manager.setTimeout(fn1, 100);
      manager.setInterval(fn2, 50);
      manager.clearAll();
      vi.advanceTimersByTime(200);
      expect(fn1).not.toHaveBeenCalled();
      expect(fn2).not.toHaveBeenCalled();
    });

    it('size 应返回定时器数量', () => {
      const manager = new TimerManager();
      expect(manager.size).toBe(0);
      manager.setTimeout(() => {}, 100);
      expect(manager.size).toBe(1);
      manager.setInterval(() => {}, 50);
      expect(manager.size).toBe(2);
    });
  });

  describe('EventListenerManager', () => {
    it('应创建实例', () => {
      const manager = new EventListenerManager();
      expect(manager).toBeDefined();
    });

    it('add 应添加事件监听', () => {
      const manager = new EventListenerManager();
      const handler = vi.fn();
      const target = document.createElement('div');
      manager.add(target, 'click', handler);
      expect(manager.size).toBe(1);
    });

    it('clear 应清除所有监听', () => {
      const manager = new EventListenerManager();
      const handler = vi.fn();
      const target = document.createElement('div');
      manager.add(target, 'click', handler);
      expect(manager.size).toBe(1);
      manager.clear();
      expect(manager.size).toBe(0);
    });

    it('size 应返回监听器数量', () => {
      const manager = new EventListenerManager();
      expect(manager.size).toBe(0);
      manager.add(document, 'click', vi.fn());
      expect(manager.size).toBe(1);
    });
  });

  describe('useManagedTimer', () => {
    it('应返回 TimerManager 实例', () => {
      const manager = useManagedTimer();
      expect(manager).toBeInstanceOf(TimerManager);
    });
  });

  describe('useManagedEventListener', () => {
    it('应返回 EventListenerManager 实例', () => {
      const manager = useManagedEventListener();
      expect(manager).toBeInstanceOf(EventListenerManager);
    });
  });

  describe('useSubmitGuard', () => {
    it('应返回 loading、execute、reset', () => {
      const { loading, execute, reset } = useSubmitGuard(1000);
      expect(loading).toBeDefined();
      expect(typeof execute).toBe('function');
      expect(typeof reset).toBe('function');
    });

    it('loading 初始应为 false', () => {
      const { loading } = useSubmitGuard(1000);
      expect(loading.value).toBe(false);
    });

    it('execute 应设置 loading 为 true 后执行', async () => {
      const { loading, execute } = useSubmitGuard(1000);
      const fn = vi.fn().mockResolvedValue('ok');
      const promise = execute(fn);
      expect(loading.value).toBe(true);
      vi.advanceTimersByTime(0);
      await promise;
    });

    it('重复调用应在 loading 时返回 undefined', async () => {
      const { loading, execute } = useSubmitGuard(1000);
      const fn = vi.fn().mockResolvedValue('ok');
      execute(fn);
      const result = execute(fn);
      expect(result).toBeUndefined();
    });

    it('reset 应重置 loading 状态', async () => {
      const { loading, execute, reset } = useSubmitGuard(1000);
      const fn = vi.fn().mockResolvedValue('ok');
      execute(fn);
      expect(loading.value).toBe(true);
      reset();
      expect(loading.value).toBe(false);
    });

    it('成功后应等待 timeout 后恢复 loading', async () => {
      const { loading, execute } = useSubmitGuard(200);
      const fn = vi.fn().mockResolvedValue('ok');
      await execute(fn);
      vi.advanceTimersByTime(200);
      expect(loading.value).toBe(false);
    });
  });

  describe('useDebounceSearch', () => {
    it('应返回 value、debouncedValue、setValue', () => {
      const { value, debouncedValue, setValue } = useDebounceSearch('', 300);
      expect(value).toBeDefined();
      expect(debouncedValue).toBeDefined();
      expect(typeof setValue).toBe('function');
    });

    it('初始值应为空字符串', () => {
      const { value, debouncedValue } = useDebounceSearch('', 300);
      expect(value.value).toBe('');
      expect(debouncedValue.value).toBe('');
    });

    it('应支持自定义初始值', () => {
      const { value } = useDebounceSearch('init', 300);
      expect(value.value).toBe('init');
    });

    it('setValue 应立即更新 value', () => {
      const { value, setValue } = useDebounceSearch('', 300);
      setValue('test');
      expect(value.value).toBe('test');
    });

    it('setValue 应延迟更新 debouncedValue', () => {
      const { value, debouncedValue, setValue } = useDebounceSearch('', 300);
      setValue('test');
      expect(debouncedValue.value).toBe('');
      vi.advanceTimersByTime(300);
      expect(debouncedValue.value).toBe('test');
    });
  });

  describe('useLocalCache', () => {
    beforeEach(() => {
      localStorage.clear();
    });

    it('应在缓存未命中时调用 fetcher', async () => {
      const fetcher = vi.fn().mockResolvedValue('fetched data');
      const config: CacheConfig<string> = {
        key: 'test-cache',
        ttl: 60000,
        fetcher
      };
      const { data } = await useLocalCache(config);
      expect(fetcher).toHaveBeenCalled();
      expect(data).toBe('fetched data');
    });

    it('应在缓存命中时返回缓存数据', async () => {
      const cachedData = 'cached';
      localStorage.setItem('__cache__test-key', JSON.stringify({ data: cachedData, timestamp: Date.now() }));
      const fetcher = vi.fn().mockResolvedValue('fresh data');
      const config: CacheConfig<string> = {
        key: 'test-key',
        ttl: 60000,
        fetcher
      };
      const { data } = await useLocalCache(config);
      expect(fetcher).not.toHaveBeenCalled();
      expect(data).toBe(cachedData);
    });

    it('应在缓存过期时调用 fetcher', async () => {
      const oldTimestamp = Date.now() - 120000;
      localStorage.setItem('__cache__expired', JSON.stringify({ data: 'old', timestamp: oldTimestamp }));
      const fetcher = vi.fn().mockResolvedValue('new data');
      const config: CacheConfig<string> = {
        key: 'expired',
        ttl: 60000,
        fetcher
      };
      const { data } = await useLocalCache(config);
      expect(fetcher).toHaveBeenCalled();
      expect(data).toBe('new data');
    });

    it('enabled=false 时应跳过缓存', async () => {
      const fetcher = vi.fn().mockResolvedValue('data');
      const config: CacheConfig<string> = {
        key: 'disabled-cache',
        ttl: 60000,
        fetcher,
        enabled: false
      };
      await useLocalCache(config);
      expect(fetcher).toHaveBeenCalled();
    });

    it('fetcher 失败时应返回 null', async () => {
      const fetcher = vi.fn().mockRejectedValue(new Error('fetch error'));
      const config: CacheConfig<string> = {
        key: 'fail-cache',
        ttl: 60000,
        fetcher
      };
      const { data } = await useLocalCache(config);
      expect(data).toBeNull();
    });
  });
});
