/**
 * useOpinion Hook 测试
 * 测试审批意见相关功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('useOpinion Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useOpinion hook', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      expect(opinion).toBeDefined();
      expect(opinion.opinions).toBeDefined();
      expect(opinion.loading).toBeDefined();
      expect(opinion.error).toBeDefined();
      expect(opinion.loadOpinions).toBeDefined();
      expect(opinion.addOpinion).toBeDefined();
      expect(opinion.updateOpinion).toBeDefined();
      expect(opinion.deleteOpinion).toBeDefined();
      expect(opinion.reset).toBeDefined();
    });

    it('初始 opinions 应该为空数组', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      expect(opinion.opinions.value).toEqual([]);
    });

    it('初始 loading 应该为 false', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      expect(opinion.loading.value).toBe(false);
    });

    it('初始 error 应该为 null', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      expect(opinion.error.value).toBeNull();
    });
  });

  describe('loadOpinions - 加载审批意见', () => {
    it('应该能调用 loadOpinions', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      expect(opinion.loadOpinions).toBeInstanceOf(Function);
    });
  });

  describe('addOpinion - 添加审批意见', () => {
    it('应该能调用 addOpinion', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      expect(opinion.addOpinion).toBeInstanceOf(Function);
    });
  });

  describe('updateOpinion - 更新审批意见', () => {
    it('应该能调用 updateOpinion', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      expect(opinion.updateOpinion).toBeInstanceOf(Function);
    });
  });

  describe('deleteOpinion - 删除审批意见', () => {
    it('应该能调用 deleteOpinion', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      expect(opinion.deleteOpinion).toBeInstanceOf(Function);
    });
  });

  describe('reset - 重置状态', () => {
    it('应该能调用 reset', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      expect(opinion.reset).toBeInstanceOf(Function);
    });

    it('reset 后应该清空状态', async () => {
      const { useOpinion } = await import('@/composables/useOpinion');
      const opinion = useOpinion();

      opinion.reset();

      expect(opinion.opinions.value).toEqual([]);
      expect(opinion.loading.value).toBe(false);
      expect(opinion.error.value).toBeNull();
    });
  });
});
