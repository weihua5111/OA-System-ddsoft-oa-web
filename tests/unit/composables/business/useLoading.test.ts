/**
 * useContentLoading Hook 测试
 * 测试内容加载状态管理
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref } from 'vue';

// Mock 依赖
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
      const loading = useContentLoading();

      expect(loading).toBeDefined();
      expect(loading.loading).toBeDefined();
      expect(loading.description).toBeDefined();
      expect(loading.startLoading).toBeDefined();
      expect(loading.endLoading).toBeDefined();
    });

    it('应该返回 loading ref', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const loading = useContentLoading();

      expect(loading.loading.value).toBe(false);
    });

    it('应该返回 description ref', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const loading = useContentLoading();

      expect(loading.description.value).toBe('loading...');
    });
  });

  describe('startLoading', () => {
    it('应该更新 description', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const { useLoading } = await import('@sa/hooks');

      const { startLoading: mockStartLoading } = useLoading();
      const loading = useContentLoading();

      loading.startLoading('正在加载数据...');

      expect(loading.description.value).toBe('正在加载数据...');
    });

    it('应该使用默认 description', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const { useLoading } = await import('@sa/hooks');

      const { startLoading: mockStartLoading } = useLoading();
      const loading = useContentLoading();

      loading.startLoading();

      expect(loading.description.value).toBe('loading...');
    });

    it('应该调用 useLoading 的 startLoading', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const { useLoading } = await import('@sa/hooks');

      const mockUseLoading = useLoading();
      const loading = useContentLoading();

      loading.startLoading('加载中');

      expect(mockUseLoading.startLoading).toHaveBeenCalled();
    });
  });

  describe('endLoading', () => {
    it('应该重置 description', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const loading = useContentLoading();

      loading.startLoading('自定义描述');
      expect(loading.description.value).toBe('自定义描述');

      loading.endLoading();
      expect(loading.description.value).toBe('loading...');
    });

    it('应该调用 useLoading 的 endLoading', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const { useLoading } = await import('@sa/hooks');

      const mockUseLoading = useLoading();
      const loading = useContentLoading();

      loading.endLoading();

      expect(mockUseLoading.endLoading).toHaveBeenCalled();
    });
  });

  describe('loading 状态', () => {
    it('应该反映 useLoading 的状态', async () => {
      const { default: useContentLoading } = await import('@/hooks/common/loading');
      const { useLoading } = await import('@sa/hooks');

      const mockUseLoading = useLoading();
      const loading = useContentLoading();

      expect(loading.loading.value).toBe(mockUseLoading.loading.value);
    });
  });
});
