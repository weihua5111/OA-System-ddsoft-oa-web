/**
 * useRequestCancellator 单元测试
 * 测试请求取消管理器功能
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useRequestCancellator } from '@/composables/useRequestCancellator';

describe('useRequestCancellator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该返回正确的接口方法', () => {
      const cancellator = useRequestCancellator();

      expect(typeof cancellator.signal).toBe('object');
      expect(typeof cancellator.isCancelled).toBe('object');
      expect(typeof cancellator.createToken).toBe('function');
      expect(typeof cancellator.cancel).toBe('function');
      expect(typeof cancellator.reset).toBe('function');
    });

    it('初始状态应该未取消', () => {
      const cancellator = useRequestCancellator();

      expect(cancellator.isCancelled.value).toBe(false);
    });
  });

  describe('createToken - 创建取消令牌', () => {
    it('应该创建新的 AbortController 信号', () => {
      const cancellator = useRequestCancellator();

      const signal = cancellator.createToken();

      expect(signal).toBeInstanceOf(AbortSignal);
    });

    it('重复调用应该取消之前的请求', () => {
      const cancellator = useRequestCancellator();

      const signal1 = cancellator.createToken();
      const signal2 = cancellator.createToken();

      expect(signal1.aborted).toBe(true);
      expect(signal2.aborted).toBe(false);
    });

    it('创建新令牌后 isCancelled 应该重置为 false', () => {
      const cancellator = useRequestCancellator();

      cancellator.cancel();
      expect(cancellator.isCancelled.value).toBe(true);

      cancellator.createToken();
      expect(cancellator.isCancelled.value).toBe(false);
    });
  });

  describe('cancel - 取消请求', () => {
    it('应该设置 isCancelled 为 true', () => {
      const cancellator = useRequestCancellator();

      cancellator.cancel();

      expect(cancellator.isCancelled.value).toBe(true);
    });

    it('应该中止当前的 AbortController', () => {
      const cancellator = useRequestCancellator();

      const signal = cancellator.createToken();
      cancellator.cancel();

      expect(signal.aborted).toBe(true);
    });

    it('未创建令牌时调用 cancel 不应该报错', () => {
      const cancellator = useRequestCancellator();

      expect(() => cancellator.cancel()).not.toThrow();
    });
  });

  describe('reset - 重置状态', () => {
    it('应该重置所有状态', () => {
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      cancellator.cancel();

      cancellator.reset();

      expect(cancellator.signal.value).toBeNull();
      expect(cancellator.isCancelled.value).toBe(false);
    });

    it('重置后应该可以创建新令牌', () => {
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      cancellator.reset();
      const signal = cancellator.createToken();

      expect(signal.aborted).toBe(false);
    });
  });

  describe('AbortController 集成', () => {
    it('信号应该正确触发 abort 事件', () => {
      const cancellator = useRequestCancellator();
      const signal = cancellator.createToken();

      const abortHandler = vi.fn();
      signal.addEventListener('abort', abortHandler);

      cancellator.cancel();

      expect(abortHandler).toHaveBeenCalled();
    });

    it('可以用于 fetch 请求取消', async () => {
      const cancellator = useRequestCancellator();
      const signal = cancellator.createToken();

      const fetchPromise = new Promise((_, reject) => {
        const controller = new AbortController();
        controller.signal = signal;

        setTimeout(() => controller.abort(), 10);
      });

      cancellator.cancel();

      await expect(fetchPromise).rejects.toThrow();
    });
  });

  describe('多次创建令牌', () => {
    it('应该支持多次创建和取消', () => {
      const cancellator = useRequestCancellator();

      const signal1 = cancellator.createToken();
      cancellator.cancel();
      expect(cancellator.isCancelled.value).toBe(true);

      const signal2 = cancellator.createToken();
      expect(signal2.aborted).toBe(false);
      expect(cancellator.isCancelled.value).toBe(false);

      const signal3 = cancellator.createToken();
      cancellator.cancel();
      expect(signal3.aborted).toBe(true);
    });
  });
});
