/**
 * useRequest 单元测试
 * 测试请求封装功能
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRequest } from '@/composables/useRequest';

describe('useRequest', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该有初始状态值', () => {
      const mockRequest = vi.fn().mockResolvedValue({ data: 'test' });
      const { data, loading, error, status } = useRequest(mockRequest);

      expect(data.value).toBeNull();
      expect(loading.value).toBe(false);
      expect(error.value).toBeNull();
      expect(status.value).toBe('idle');
    });

    it('应该有正确的状态计算属性', () => {
      const mockRequest = vi.fn().mockResolvedValue({ data: 'test' });
      const { isSuccess, isError, isIdle } = useRequest(mockRequest);

      expect(isSuccess.value).toBe(false);
      expect(isError.value).toBe(false);
      expect(isIdle.value).toBe(true);
    });
  });

  describe('execute - 执行请求', () => {
    it('应该正确执行请求', async () => {
      const mockRequest = vi.fn().mockResolvedValue({ name: 'test' });
      const { data, execute, loading } = useRequest(mockRequest, {
        transform: res => res.name
      });

      await execute();

      expect(data.value).toBe('test');
      expect(loading.value).toBe(false);
    });

    it('请求中应该设置 loading 为 true', async () => {
      let resolveFn: (value: unknown) => void;
      const mockRequest = vi.fn().mockImplementation(() => new Promise(r => (resolveFn = r)));
      const { loading, execute } = useRequest(mockRequest as any);

      const executePromise = execute();

      expect(loading.value).toBe(true);

      resolveFn!({ data: 'test' });
      await executePromise;
    });

    it('请求成功时状态应该变为 success', async () => {
      const mockRequest = vi.fn().mockResolvedValue({ data: 'test' });
      const { status, execute } = useRequest(mockRequest);

      await execute();

      expect(status.value).toBe('success');
    });

    it('请求失败时状态应该变为 error', async () => {
      const mockRequest = vi.fn().mockRejectedValue(new Error('请求失败'));
      const { status, error, execute } = useRequest(mockRequest);

      await execute();

      expect(status.value).toBe('error');
      expect(error.value).toBeInstanceOf(Error);
    });

    it('应该触发防重复提交', async () => {
      const mockRequest = vi
        .fn()
        .mockImplementation(() => new Promise(r => setTimeout(() => r({ data: 'test' }), 100)));
      const { loading, execute } = useRequest(mockRequest as any);

      const promise1 = execute();
      const promise2 = execute();

      expect(loading.value).toBe(true);

      await Promise.all([promise1, promise2]);
    });
  });

  describe('retryCount - 重试机制', () => {
    it('失败时应该重试指定次数', async () => {
      let attempts = 0;
      const mockRequest = vi.fn().mockImplementation(() => {
        attempts++;
        if (attempts < 3) {
          return Promise.reject(new Error('失败'));
        }
        return Promise.resolve({ data: 'success' });
      });

      const { data, execute } = useRequest(mockRequest as any, {
        retryCount: 3,
        retryDelay: 10
      });

      await execute();

      expect(attempts).toBe(3);
      expect(data.value).toBe('success');
    });

    it('所有重试都失败后应该设置错误状态', async () => {
      const mockRequest = vi.fn().mockRejectedValue(new Error('一直失败'));
      const { error, execute } = useRequest(mockRequest, {
        retryCount: 2,
        retryDelay: 10
      });

      await execute();

      expect(error.value).toBeInstanceOf(Error);
    });

    it('retryCount 为 0 时不应该重试', async () => {
      let attempts = 0;
      const mockRequest = vi.fn().mockImplementation(() => {
        attempts++;
        return Promise.reject(new Error('失败'));
      });

      const { error, execute } = useRequest(mockRequest as any, {
        retryCount: 0,
        retryDelay: 10
      });

      await execute();

      expect(attempts).toBe(1);
    });
  });

  describe('transform - 数据转换', () => {
    it('应该正确转换响应数据', async () => {
      const mockRequest = vi.fn().mockResolvedValue({ id: 1, name: 'test' });
      const { data, execute } = useRequest(mockRequest, {
        transform: (res: any) => res.name
      });

      await execute();

      expect(data.value).toBe('test');
    });
  });

  describe('callbacks - 回调函数', () => {
    it('成功时应该调用 onSuccess', async () => {
      const mockRequest = vi.fn().mockResolvedValue({ data: 'test' });
      const onSuccess = vi.fn();
      const { execute } = useRequest(mockRequest, { onSuccess });

      await execute();

      expect(onSuccess).toHaveBeenCalledWith('test');
    });

    it('失败时应该调用 onError', async () => {
      const mockRequest = vi.fn().mockRejectedValue(new Error('test error'));
      const onError = vi.fn();
      const { execute } = useRequest(mockRequest, {
        onError,
        retryCount: 0
      });

      await execute();

      expect(onError).toHaveBeenCalled();
    });
  });

  describe('reset - 重置状态', () => {
    it('应该重置所有状态', async () => {
      const mockRequest = vi.fn().mockResolvedValue({ data: 'test' });
      const { data, loading, error, status, execute, reset } = useRequest(mockRequest);

      await execute();
      reset();

      expect(data.value).toBeNull();
      expect(loading.value).toBe(false);
      expect(error.value).toBeNull();
      expect(status.value).toBe('idle');
    });
  });

  describe('setData - 手动设置数据', () => {
    it('应该手动设置数据而不发起请求', async () => {
      const mockRequest = vi.fn().mockResolvedValue({ data: 'test' });
      const { data, setData } = useRequest(mockRequest);

      setData({ name: 'manual data' });

      expect(data.value).toBe('manual data');
      expect(mockRequest).not.toHaveBeenCalled();
    });

    it('应该支持设置为 null', () => {
      const mockRequest = vi.fn().mockResolvedValue({ data: 'test' });
      const { data, setData } = useRequest(mockRequest);

      setData({ name: 'test' });
      setData(null);

      expect(data.value).toBeNull();
    });
  });

  describe('immediate - 立即执行', () => {
    it('设置 immediate 为 true 时应该立即执行', async () => {
      const mockRequest = vi.fn().mockResolvedValue({ data: 'test' });
      const { data } = useRequest(mockRequest, {
        immediate: true,
        transform: (res: any) => res.data
      });

      await new Promise(resolve => setTimeout(resolve, 50));

      expect(data.value).toBe('test');
    });
  });

  describe('状态转换', () => {
    it('idle -> loading -> success', async () => {
      const statusHistory: string[] = [];
      const mockRequest = vi.fn().mockImplementation(() => {
        statusHistory.push('loading');
        return new Promise(r =>
          setTimeout(() => {
            statusHistory.push('success');
            r({ data: 'test' });
          }, 20)
        );
      });

      const { status, execute } = useRequest(mockRequest as any, {
        transform: (res: any) => res.data
      });

      expect(status.value).toBe('idle');
      const promise = execute();
      expect(status.value).toBe('loading');
      await promise;
      expect(status.value).toBe('success');
    });
  });
});
