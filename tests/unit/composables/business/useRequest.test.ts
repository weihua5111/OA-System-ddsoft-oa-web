/**
 * useRequest Hook 测试
 * 测试统一请求状态管理功能（防重提交、重试、数据转换）
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('useRequest Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('初始化', () => {
    it('应该创建 useRequest hook', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      expect(request).toBeDefined();
      expect(request.data).toBeDefined();
      expect(request.loading).toBeDefined();
      expect(request.error).toBeDefined();
      expect(request.status).toBeDefined();
      expect(request.isSuccess).toBeDefined();
      expect(request.isError).toBeDefined();
      expect(request.isIdle).toBeDefined();
      expect(request.execute).toBeDefined();
      expect(request.reset).toBeDefined();
      expect(request.setData).toBeDefined();
    });

    it('初始 data 应该为 null', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      expect(request.data.value).toBeNull();
    });

    it('初始 loading 应该为 false', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      expect(request.loading.value).toBe(false);
    });

    it('初始 status 应该为 idle', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      expect(request.status.value).toBe('idle');
    });

    it('immediate 为 true 时应该立即执行', async () => {
      const mockFn = vi.fn().mockResolvedValue({ data: 'test' });
      const { useRequest } = await import('@/composables/useRequest');
      useRequest(() => mockFn(), { immediate: true });

      await vi.runAllTimersAsync();

      expect(mockFn).toHaveBeenCalled();
    });

    it('immediate 为 false 时不应该立即执行', async () => {
      const mockFn = vi.fn().mockResolvedValue({ data: 'test' });
      const { useRequest } = await import('@/composables/useRequest');
      useRequest(() => mockFn(), { immediate: false });

      expect(mockFn).not.toHaveBeenCalled();
    });
  });

  describe('execute - 执行请求', () => {
    it('请求成功时应该设置 data', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      const executePromise = request.execute();
      await vi.runAllTimersAsync();
      await executePromise;

      expect(request.data.value).toEqual({ data: 'test' });
    });

    it('请求成功时 status 应该为 success', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      const executePromise = request.execute();
      await vi.runAllTimersAsync();
      await executePromise;

      expect(request.status.value).toBe('success');
    });

    it('请求成功时 isSuccess 应该为 true', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      await request.execute();
      await vi.runAllTimersAsync();

      expect(request.isSuccess.value).toBe(true);
    });

    it('请求失败时 status 应该为 error', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.reject(new Error('Request failed')));

      await request.execute();
      await vi.runAllTimersAsync();

      expect(request.status.value).toBe('error');
    });

    it('请求失败时 error 应该包含错误信息', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.reject(new Error('Network error')));

      await request.execute();
      await vi.runAllTimersAsync();

      expect(request.error.value).toBeInstanceOf(Error);
      expect(request.error.value?.message).toBe('Network error');
    });

    it('请求失败时 isError 应该为 true', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.reject(new Error('Error')));

      await request.execute();
      await vi.runAllTimersAsync();

      expect(request.isError.value).toBe(true);
    });

    it('execute 过程中 loading 应该为 true', async () => {
      vi.useRealTimers();

      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => new Promise((resolve) => setTimeout(() => resolve({ data: 'test' }), 100)));

      const executePromise = request.execute();

      // 注意：在 fake timers 下，这个检查时机可能不准确
      expect(request.loading.value).toBe(true);

      await executePromise;
      vi.useFakeTimers();
    });
  });

  describe('防重复提交', () => {
    it('loading 时再次调用 execute 应该被阻止', async () => {
      vi.useRealTimers();

      const mockFn = vi.fn().mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve({ data: 'test' }), 100)));
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => mockFn());

      const preventFn = vi.fn();
      request.execute();
      await request.execute();

      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    it('loading 时 execute 应该调用 onPrevented', async () => {
      vi.useRealTimers();

      const { useRequest } = await import('@/composables/useRequest');
      const onPrevented = vi.fn();
      const request = useRequest(
        () => new Promise((resolve) => setTimeout(() => resolve({ data: 'test' }), 100)),
        { onPrevented }
      );

      request.execute();
      request.execute();

      expect(onPrevented).toHaveBeenCalled();
    });
  });

  describe('重试机制', () => {
    it('应该支持重试次数配置', async () => {
      const mockFn = vi
        .fn()
        .mockRejectedValueOnce(new Error('Error 1'))
        .mockRejectedValueOnce(new Error('Error 2'))
        .mockResolvedValue({ data: 'success' });

      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => mockFn(), { retryCount: 2, retryDelay: 10 });

      await request.execute();
      await vi.runAllTimersAsync();

      expect(mockFn).toHaveBeenCalledTimes(3);
    });

    it('所有重试都失败时应该返回最终错误', async () => {
      const mockFn = vi.fn().mockRejectedValue(new Error('Always fails'));

      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => mockFn(), { retryCount: 2, retryDelay: 10 });

      await request.execute();
      await vi.runAllTimersAsync();

      expect(request.error.value?.message).toBe('Always fails');
    });

    it('retryCount 为 0 时不应该重试', async () => {
      const mockFn = vi.fn().mockRejectedValue(new Error('Error'));

      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => mockFn(), { retryCount: 0 });

      await request.execute();
      await vi.runAllTimersAsync();

      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    it('第一次请求成功时不应该重试', async () => {
      const mockFn = vi.fn().mockResolvedValue({ data: 'success' });

      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => mockFn(), { retryCount: 3 });

      await request.execute();
      await vi.runAllTimersAsync();

      expect(mockFn).toHaveBeenCalledTimes(1);
    });
  });

  describe('数据转换', () => {
    it('应该支持 transform 函数', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(
        () => Promise.resolve({ rawData: 'test', extra: 'info' }),
        { transform: (res: any) => res.rawData }
      );

      await request.execute();
      await vi.runAllTimersAsync();

      expect(request.data.value).toBe('test');
    });

    it('无 transform 时应该返回原始数据', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      await request.execute();
      await vi.runAllTimersAsync();

      expect(request.data.value).toEqual({ data: 'test' });
    });
  });

  describe('回调函数', () => {
    it('成功时应该调用 onSuccess', async () => {
      const onSuccess = vi.fn();
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }), { onSuccess });

      await request.execute();
      await vi.runAllTimersAsync();

      expect(onSuccess).toHaveBeenCalledWith({ data: 'test' });
    });

    it('失败时应该调用 onError', async () => {
      const onError = vi.fn();
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.reject(new Error('Error')), { onError });

      await request.execute();
      await vi.runAllTimersAsync();

      expect(onError).toHaveBeenCalled();
    });
  });

  describe('reset - 重置状态', () => {
    it('应该重置所有状态', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      await request.execute();
      await vi.runAllTimersAsync();

      request.reset();

      expect(request.data.value).toBeNull();
      expect(request.loading.value).toBe(false);
      expect(request.error.value).toBeNull();
      expect(request.status.value).toBe('idle');
    });
  });

  describe('setData - 手动设置数据', () => {
    it('应该手动设置数据', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      request.setData({ data: 'manual' });

      expect(request.data.value).toEqual({ data: 'manual' });
    });

    it('应该支持设置为 null', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      request.setData({ data: 'test' });
      request.setData(null);

      expect(request.data.value).toBeNull();
    });
  });

  describe('computed 属性', () => {
    it('isIdle 在 idle 状态时应该为 true', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      expect(request.isIdle.value).toBe(true);
    });

    it('isIdle 在 loading 状态时应该为 false', async () => {
      vi.useRealTimers();

      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => new Promise((resolve) => setTimeout(() => resolve({ data: 'test' }), 100)));

      request.execute();

      expect(request.isIdle.value).toBe(false);
    });

    it('isSuccess 和 isError 不应该同时为 true', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      await request.execute();
      await vi.runAllTimersAsync();

      expect(request.isSuccess.value).toBe(true);
      expect(request.isError.value).toBe(false);
    });
  });

  describe('边界情况', () => {
    it('请求函数抛出非 Error 对象时应该转换为 Error', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.reject('String error'));

      await request.execute();
      await vi.runAllTimersAsync();

      expect(request.error.value).toBeInstanceOf(Error);
    });

    it('多次 reset 不应该报错', async () => {
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => Promise.resolve({ data: 'test' }));

      request.reset();
      expect(() => request.reset()).not.toThrow();
    });

    it('多次 execute 成功后再次 execute 应该可以', async () => {
      const mockFn = vi.fn().mockResolvedValue({ data: 'test' });
      const { useRequest } = await import('@/composables/useRequest');
      const request = useRequest(() => mockFn());

      await request.execute();
      await vi.runAllTimersAsync();

      request.reset();

      await request.execute();
      await vi.runAllTimersAsync();

      expect(mockFn).toHaveBeenCalledTimes(2);
    });
  });
});
