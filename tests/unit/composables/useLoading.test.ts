/**
 * useContentLoading Hook 测试
 * 测试内容加载状态功能
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock @sa/hooks
vi.mock('@sa/hooks', () => ({
  useLoading: vi.fn(() => ({
    loading: { value: false },
    startLoading: vi.fn(),
    endLoading: vi.fn()
  }))
}));

describe('useContentLoading', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useContentLoading hook', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      expect(contentLoading).toBeDefined();
      expect(contentLoading.loading).toBeDefined();
      expect(contentLoading.description).toBeDefined();
      expect(contentLoading.startLoading).toBeDefined();
      expect(contentLoading.endLoading).toBeDefined();
    });

    it('应该使用 useLoading', async () => {
      const { useLoading } = await import('@sa/hooks');

      const { default: useContentLoading } = await import('@/hooks/common/loading');
      useContentLoading();

      expect(useLoading).toHaveBeenCalled();
    });

    it('应该设置默认描述', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      expect(contentLoading.description.value).toBe('loading...');
    });
  });

  describe('startLoading', () => {
    it('应该更新描述', async () => {
      const { useLoading } = await import('@sa/hooks');
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.startLoading('Fetching data...');

      expect(contentLoading.description.value).toBe('Fetching data...');
    });

    it('应该使用默认描述', async () => {
      const { useLoading } = await import('@sa/hooks');
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.startLoading();

      expect(contentLoading.description.value).toBe('loading...');
    });

    it('应该调用 useLoading 的 startLoading', async () => {
      const { useLoading } = await import('@sa/hooks');
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.startLoading('Custom loading');

      expect(vi.mocked(useLoading().startLoading)).toHaveBeenCalled();
    });

    it('应该更新 loading 状态', async () => {
      const { useLoading } = await import('@sa/hooks');
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.startLoading('Loading...');

      expect(contentLoading.loading.value).toBe(true);
    });
  });

  describe('endLoading', () => {
    it('应该重置描述为默认', async () => {
      const { useLoading } = await import('@sa/hooks');
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.description.value = 'Custom description';
      contentLoading.endLoading();

      expect(contentLoading.description.value).toBe('loading...');
    });

    it('应该调用 useLoading 的 endLoading', async () => {
      const { useLoading } = await import('@sa/hooks');
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.endLoading();

      expect(vi.mocked(useLoading().endLoading)).toHaveBeenCalled();
    });

    it('应该重置 loading 状态', async () => {
      const { useLoading } = await import('@sa/hooks');
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.loading.value = true;
      contentLoading.endLoading();

      expect(contentLoading.loading.value).toBe(false);
    });
  });

  describe('loading 状态', () => {
    it('应该返回 useLoading 的 loading 状态', async () => {
      const { useLoading } = await import('@sa/hooks');
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      expect(contentLoading.loading).toBe(vi.mocked(useLoading().loading));
    });

    it('startLoading 后应该为 true', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.startLoading('Loading...');

      expect(contentLoading.loading.value).toBe(true);
    });

    it('endLoading 后应该为 false', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.loading.value = true;
      contentLoading.endLoading();

      expect(contentLoading.loading.value).toBe(false);
    });
  });

  describe('完整流程', () => {
    it('应该正确处理加载流程', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      expect(contentLoading.loading.value).toBe(false);
      expect(contentLoading.description.value).toBe('loading...');

      contentLoading.startLoading('Loading user data...');
      expect(contentLoading.loading.value).toBe(true);
      expect(contentLoading.description.value).toBe('Loading user data...');

      contentLoading.endLoading();
      expect(contentLoading.loading.value).toBe(false);
      expect(contentLoading.description.value).toBe('loading...');
    });

    it('应该支持多次加载切换', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const contentLoading = useContentLoading();

      contentLoading.startLoading('First loading');
      expect(contentLoading.description.value).toBe('First loading');

      contentLoading.startLoading('Second loading');
      expect(contentLoading.description.value).toBe('Second loading');

      contentLoading.endLoading();
      expect(contentLoading.description.value).toBe('loading...');
    });
  });
});
