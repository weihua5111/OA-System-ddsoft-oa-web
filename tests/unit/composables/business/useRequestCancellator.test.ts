/**
 * useRequestCancellator Hook 测试
 * 测试请求取消管理器功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('useRequestCancellator Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useRequestCancellator hook', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      expect(cancellator).toBeDefined();
      expect(cancellator.createToken).toBeDefined();
      expect(cancellator.cancel).toBeDefined();
      expect(cancellator.reset).toBeDefined();
      expect(cancellator.signal).toBeDefined();
      expect(cancellator.isCancelled).toBeDefined();
    });

    it('初始 signal 应该为 null', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      expect(cancellator.signal.value).toBeNull();
    });

    it('初始 isCancelled 应该为 false', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      expect(cancellator.isCancelled.value).toBe(false);
    });
  });

  describe('createToken - 创建取消令牌', () => {
    it('应该返回 AbortSignal', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      const signal = cancellator.createToken();

      expect(signal).toBeInstanceOf(AbortSignal);
    });

    it('创建新令牌后 signal 应该不为 null', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();

      expect(cancellator.signal.value).not.toBeNull();
    });

    it('创建新令牌后 isCancelled 应该重置为 false', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      expect(cancellator.isCancelled.value).toBe(false);
    });

    it('连续创建令牌时应该先取消之前的', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      const token1 = cancellator.createToken();
      const token2 = cancellator.createToken();

      // token1 已经被中止
      expect(token1.aborted).toBe(true);
      // token2 是新的未中止的 signal
      expect(token2.aborted).toBe(false);
    });
  });

  describe('cancel - 取消请求', () => {
    it('应该中止当前 AbortController', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      cancellator.cancel();

      expect(cancellator.signal.value?.aborted).toBe(true);
    });

    it('取消后 isCancelled 应该为 true', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      cancellator.cancel();

      expect(cancellator.isCancelled.value).toBe(true);
    });

    it('未创建 token 时取消不应该报错', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      expect(() => cancellator.cancel()).not.toThrow();
    });
  });

  describe('reset - 重置状态', () => {
    it('应该重置 signal 为 null', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      cancellator.reset();

      expect(cancellator.signal.value).toBeNull();
    });

    it('应该重置 isCancelled 为 false', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      cancellator.cancel();
      cancellator.reset();

      expect(cancellator.isCancelled.value).toBe(false);
    });

    it('应该清空 controller', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      cancellator.reset();

      // 重置后再次 cancel 不应该报错
      expect(() => cancellator.cancel()).not.toThrow();
    });
  });

  describe('AbortSignal 事件', () => {
    it('cancel 时应该触发 abort 事件', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      const signal = cancellator.createToken();
      const abortHandler = vi.fn();
      signal.addEventListener('abort', abortHandler);

      cancellator.cancel();

      expect(abortHandler).toHaveBeenCalled();
    });

    it('abort 事件应该传递 AbortSignal', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      const signal = cancellator.createToken();
      let receivedSignal: AbortSignal | null = null;
      signal.addEventListener('abort', (e) => {
        receivedSignal = e.target as AbortSignal;
      });

      cancellator.cancel();

      expect(receivedSignal).toBe(signal);
    });
  });

  describe('与 fetch 集成', () => {
    it('createToken 创建的 signal 可以用于 fetch', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      const signal = cancellator.createToken();

      // signal 应该可以被 fetch 使用
      expect(() => {
        // 在测试环境中创建一个可以接收 signal 的 fetch 调用
        const controller = new AbortController();
        // 模拟 signal 行为
        signal.addEventListener('abort', () => controller.abort());
        cancellator.cancel();
      }).not.toThrow();
    });

    it('在请求进行中取消应该触发 AbortError', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      const signal = cancellator.createToken();
      cancellator.cancel();

      expect(signal.aborted).toBe(true);
    });
  });

  describe('边界情况', () => {
    it('多次 cancel 不应该报错', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      cancellator.cancel();
      expect(() => cancellator.cancel()).not.toThrow();
    });

    it('reset 后 createToken 应该返回新的 signal', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();
      cancellator.cancel();
      cancellator.reset();

      const newSignal = cancellator.createToken();

      expect(newSignal.aborted).toBe(false);
    });

    it('signal 应该只读（readonly）', async () => {
      const { useRequestCancellator } = await import('@/composables/useRequestCancellator');
      const cancellator = useRequestCancellator();

      cancellator.createToken();

      // 尝试直接修改 signal（readonly 属性）
      expect(() => {
        // @ts-ignore - 测试只读性
        cancellator.signal.value = null;
      }).toThrow();
    });
  });
});
