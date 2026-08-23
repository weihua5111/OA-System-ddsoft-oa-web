/**
 * useOpinion 单元测试
 * 测试审批意见操作功能
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useOpinion } from '@/composables/useOpinion';

// Mock workflow API
vi.mock('@/service/api/workflow', () => ({
  fetchOpinionList: vi.fn().mockResolvedValue({ data: { list: [] } }),
  fetchAddOpinion: vi.fn().mockResolvedValue({ data: { id: 'new-id' } }),
  fetchUpdateOpinion: vi.fn().mockResolvedValue({}),
  fetchDeleteOpinion: vi.fn().mockResolvedValue({}),
}));

describe('useOpinion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该有初始状态', () => {
      const {
        opinions,
        loading,
        error
      } = useOpinion();

      expect(opinions.value).toEqual([]);
      expect(loading.value).toBe(false);
      expect(error.value).toBeNull();
    });

    it('应该有正确的方法', () => {
      const {
        loadOpinions,
        addOpinion,
        updateOpinion,
        deleteOpinion,
        reset
      } = useOpinion();

      expect(typeof loadOpinions).toBe('function');
      expect(typeof addOpinion).toBe('function');
      expect(typeof updateOpinion).toBe('function');
      expect(typeof deleteOpinion).toBe('function');
      expect(typeof reset).toBe('function');
    });
  });

  describe('loadOpinions - 加载审批意见列表', () => {
    it('应该正确加载审批意见列表', async () => {
      const { loadOpinions, opinions } = useOpinion();

      const result = await loadOpinions({ businessId: 'test-id' });

      expect(Array.isArray(result)).toBe(true);
      expect(Array.isArray(opinions.value)).toBe(true);
    });

    it('应该设置 loading 状态', async () => {
      const { loadOpinions, loading } = useOpinion();

      const promise = loadOpinions({ businessId: 'test-id' });

      expect(loading.value).toBe(true);

      await promise;
      expect(loading.value).toBe(false);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchOpinionList } = await import('@/service/api/workflow');
      vi.mocked(fetchOpinionList).mockRejectedValueOnce(new Error('加载失败'));

      const { loadOpinions, error } = useOpinion();

      await loadOpinions({ businessId: 'test-id' }).catch(() => {});

      expect(error.value).toBe('加载审批意见失败');
    });
  });

  describe('addOpinion - 添加审批意见', () => {
    it('应该正确添加审批意见', async () => {
      const { addOpinion } = useOpinion();

      const opinion = {
        businessId: 'test-id',
        content: '审批通过'
      };

      const result = await addOpinion(opinion);

      expect(result).toBeDefined();
    });

    it('应该设置 loading 状态', async () => {
      const { addOpinion, loading } = useOpinion();

      const promise = addOpinion({ content: '测试' });

      expect(loading.value).toBe(true);

      await promise;
      expect(loading.value).toBe(false);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchAddOpinion } = await import('@/service/api/workflow');
      vi.mocked(fetchAddOpinion).mockRejectedValueOnce(new Error('添加失败'));

      const { addOpinion, error } = useOpinion();

      await addOpinion({ content: '测试' }).catch(() => {});

      expect(error.value).toBe('添加审批意见失败');
    });
  });

  describe('updateOpinion - 更新审批意见', () => {
    it('应该正确更新审批意见', async () => {
      const { updateOpinion } = useOpinion();

      const result = await updateOpinion('opinion-id', { content: '更新内容' });

      expect(result).toBe(true);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchUpdateOpinion } = await import('@/service/api/workflow');
      vi.mocked(fetchUpdateOpinion).mockRejectedValueOnce(new Error('更新失败'));

      const { updateOpinion, error } = useOpinion();

      await updateOpinion('opinion-id', { content: '测试' }).catch(() => {});

      expect(error.value).toBe('更新审批意见失败');
    });
  });

  describe('deleteOpinion - 删除审批意见', () => {
    it('应该正确删除审批意见', async () => {
      const { deleteOpinion, opinions } = useOpinion();
      opinions.value = [
        { id: 'opinion-1', content: '意见1' },
        { id: 'opinion-2', content: '意见2' }
      ] as any;

      const result = await deleteOpinion('opinion-1');

      expect(result).toBe(true);
      expect(opinions.value).toHaveLength(1);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchDeleteOpinion } = await import('@/service/api/workflow');
      vi.mocked(fetchDeleteOpinion).mockRejectedValueOnce(new Error('删除失败'));

      const { deleteOpinion, error } = useOpinion();

      await deleteOpinion('opinion-id').catch(() => {});

      expect(error.value).toBe('删除审批意见失败');
    });
  });

  describe('reset - 重置状态', () => {
    it('应该正确重置所有状态', () => {
      const {
        opinions,
        loading,
        error,
        reset
      } = useOpinion();

      opinions.value = [{ id: '1', content: '测试' }] as any;
      loading.value = true;
      error.value = '错误信息';

      reset();

      expect(opinions.value).toEqual([]);
      expect(loading.value).toBe(false);
      expect(error.value).toBeNull();
    });
  });
});
