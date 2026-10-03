/**
 * usePagination 单元测试
 * 测试分页状态管理功能
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePagination } from '@/composables/usePagination';

describe('usePagination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该有默认分页参数', () => {
      const pagination = usePagination();

      expect(pagination.page.value).toBe(1);
      expect(pagination.pageSize.value).toBe(10);
      expect(pagination.total.value).toBe(0);
      expect(pagination.list.value).toEqual([]);
    });

    it('应该支持自定义默认每页大小', () => {
      const pagination = usePagination({ defaultPageSize: 20 });

      expect(pagination.pageSize.value).toBe(20);
    });

    it('应该有正确的每页大小选项', () => {
      const pagination = usePagination();

      expect(pagination.pageSize.value).toBe(10);
    });
  });

  describe('computed - totalPages', () => {
    it('应该正确计算总页数', () => {
      const pagination = usePagination();
      pagination.total.value = 100;
      pagination.pageSize.value = 10;

      expect(pagination.totalPages.value).toBe(10);
    });

    it('总数为0时应该返回0', () => {
      const pagination = usePagination();
      pagination.total.value = 0;

      expect(pagination.totalPages.value).toBe(0);
    });

    it('总数不满一页时应该返回1', () => {
      const pagination = usePagination();
      pagination.total.value = 5;
      pagination.pageSize.value = 10;

      expect(pagination.totalPages.value).toBe(1);
    });
  });

  describe('computed - hasMore', () => {
    it('当前页小于总页数时应该返回 true', () => {
      const pagination = usePagination();
      pagination.page.value = 1;
      pagination.totalPages.value = 10;

      expect(pagination.hasMore.value).toBe(true);
    });

    it('当前页等于总页数时应该返回 false', () => {
      const pagination = usePagination();
      pagination.page.value = 5;
      pagination.totalPages.value = 5;

      expect(pagination.hasMore.value).toBe(false);
    });
  });

  describe('computed - isFirstPage', () => {
    it('当前页为1时应该返回 true', () => {
      const pagination = usePagination();
      pagination.page.value = 1;

      expect(pagination.isFirstPage.value).toBe(true);
    });

    it('当前页大于1时应该返回 false', () => {
      const pagination = usePagination();
      pagination.page.value = 2;

      expect(pagination.isFirstPage.value).toBe(false);
    });
  });

  describe('computed - isLastPage', () => {
    it('当前页为最后一页时应该返回 true', () => {
      const pagination = usePagination();
      pagination.page.value = 5;
      pagination.totalPages.value = 5;

      expect(pagination.isLastPage.value).toBe(true);
    });

    it('当前页不是最后一页时应该返回 false', () => {
      const pagination = usePagination();
      pagination.page.value = 3;
      pagination.totalPages.value = 5;

      expect(pagination.isLastPage.value).toBe(false);
    });
  });

  describe('setPage - 设置页码', () => {
    it('应该正确设置页码', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });

      pagination.setPage(3);

      expect(pagination.page.value).toBe(3);
    });

    it('页码小于1时应该设置为1', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });

      pagination.setPage(-5);

      expect(pagination.page.value).toBe(1);
    });

    it('设置页码后应该触发数据加载', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [{ id: 1 }], total: 10 });
      const pagination = usePagination({ fetchFn: mockFetch });

      await pagination.setPage(2);

      expect(mockFetch).toHaveBeenCalledWith(2, 10);
    });
  });

  describe('setPageSize - 设置每页大小', () => {
    it('应该正确设置每页大小', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });

      pagination.setPageSize(20);

      expect(pagination.pageSize.value).toBe(20);
    });

    it('设置每页大小后应该重置到第一页', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });
      pagination.page.value = 5;

      pagination.setPageSize(20);

      expect(pagination.page.value).toBe(1);
    });

    it('无效的每页大小应该使用默认值', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch, pageSizeOptions: [10, 20] });

      pagination.setPageSize(15);

      expect(pagination.pageSize.value).toBe(10);
    });
  });

  describe('reload - 重新加载', () => {
    it('应该重新加载当前页数据', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });
      pagination.page.value = 2;

      await pagination.reload();

      expect(mockFetch).toHaveBeenCalledWith(2, 10);
    });
  });

  describe('reset - 重置分页', () => {
    it('应该重置所有分页状态', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });

      pagination.page.value = 5;
      pagination.total.value = 100;
      pagination.list.value = [{ id: 1 }];

      pagination.reset();

      expect(pagination.page.value).toBe(1);
      expect(pagination.total.value).toBe(0);
      expect(pagination.list.value).toEqual([]);
    });
  });

  describe('nextPage - 下一页', () => {
    it('有更多数据时应该跳转到下一页', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });
      pagination.page.value = 1;
      pagination.totalPages.value = 10;

      pagination.nextPage();

      expect(pagination.page.value).toBe(2);
    });

    it('没有更多数据时不应该翻页', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });
      pagination.page.value = 10;
      pagination.totalPages.value = 10;

      pagination.nextPage();

      expect(pagination.page.value).toBe(10);
    });
  });

  describe('prevPage - 上一页', () => {
    it('不是第一页时应该跳转到上一页', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });
      pagination.page.value = 5;

      pagination.prevPage();

      expect(pagination.page.value).toBe(4);
    });

    it('是第一页时不应该翻页', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const pagination = usePagination({ fetchFn: mockFetch });
      pagination.page.value = 1;

      pagination.prevPage();

      expect(pagination.page.value).toBe(1);
    });
  });

  describe('immediate 立即加载', () => {
    it('设置 immediate 为 true 时应该立即加载数据', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [{ id: 1 }], total: 1 });
      usePagination({ fetchFn: mockFetch, immediate: true });

      await new Promise(resolve => setTimeout(resolve, 50));

      expect(mockFetch).toHaveBeenCalled();
    });

    it('设置 immediate 为 false 时不应该立即加载', () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [], total: 0 });
      usePagination({ fetchFn: mockFetch, immediate: false });

      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('onChange 回调', () => {
    it('数据变化时应该触发回调', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ list: [{ id: 1 }], total: 1 });
      const onChange = vi.fn();
      const pagination = usePagination({ fetchFn: mockFetch, onChange });

      pagination.setPage(1);

      await new Promise(resolve => setTimeout(resolve, 50));

      expect(onChange).toHaveBeenCalled();
    });
  });
});
