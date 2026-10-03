/**
 * usePagination Hook 测试
 * 测试分页状态管理功能
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('usePagination Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 usePagination hook', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      expect(pagination).toBeDefined();
      expect(pagination.list).toBeDefined();
      expect(pagination.total).toBeDefined();
      expect(pagination.loading).toBeDefined();
      expect(pagination.page).toBeDefined();
      expect(pagination.pageSize).toBeDefined();
      expect(pagination.totalPages).toBeDefined();
      expect(pagination.hasMore).toBeDefined();
      expect(pagination.setPage).toBeDefined();
      expect(pagination.setPageSize).toBeDefined();
      expect(pagination.reload).toBeDefined();
      expect(pagination.reset).toBeDefined();
      expect(pagination.nextPage).toBeDefined();
      expect(pagination.prevPage).toBeDefined();
      expect(pagination.isFirstPage).toBeDefined();
      expect(pagination.isLastPage).toBeDefined();
    });

    it('默认 page 应该为 1', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      expect(pagination.page.value).toBe(1);
    });

    it('默认 pageSize 应该为 10', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      expect(pagination.pageSize.value).toBe(10);
    });

    it('应该支持自定义 defaultPageSize', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ defaultPageSize: 20 });

      expect(pagination.pageSize.value).toBe(20);
    });

    it('默认 pageSizeOptions 应该包含 [10, 20, 50, 100]', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      // pageSizeOptions 是内部常量，通过 setPageSize 验证
      pagination.setPageSize(20);
      expect(pagination.pageSize.value).toBe(20);

      pagination.setPageSize(50);
      expect(pagination.pageSize.value).toBe(50);
    });

    it('初始 list 应该为空数组', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      expect(pagination.list.value).toEqual([]);
    });

    it('初始 total 应该为 0', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      expect(pagination.total.value).toBe(0);
    });

    it('初始 loading 应该为 false', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      expect(pagination.loading.value).toBe(false);
    });
  });

  describe('totalPages - 总页数计算', () => {
    it('total 为 0 时 totalPages 应该为 0', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      expect(pagination.totalPages.value).toBe(0);
    });

    it('应该正确计算总页数', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.total.value = 55;
      pagination.pageSize.value = 10;

      expect(pagination.totalPages.value).toBe(6);
    });

    it('total 恰好被 pageSize 整除时不应该多加一页', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.total.value = 50;
      pagination.pageSize.value = 10;

      expect(pagination.totalPages.value).toBe(5);
    });

    it('total 小于 pageSize 时 totalPages 应该为 1', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.total.value = 5;
      pagination.pageSize.value = 10;

      expect(pagination.totalPages.value).toBe(1);
    });
  });

  describe('hasMore - 是否有更多数据', () => {
    it('当前页小于总页数时 hasMore 应该为 true', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.page.value = 1;
      pagination.total.value = 50;
      pagination.pageSize.value = 10;

      expect(pagination.hasMore.value).toBe(true);
    });

    it('当前页等于总页数时 hasMore 应该为 false', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.page.value = 5;
      pagination.total.value = 50;
      pagination.pageSize.value = 10;

      expect(pagination.hasMore.value).toBe(false);
    });

    it('totalPages 为 0 时 hasMore 应该为 false', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.page.value = 1;
      pagination.total.value = 0;

      expect(pagination.hasMore.value).toBe(false);
    });
  });

  describe('isFirstPage - 是否为第一页', () => {
    it('page 为 1 时 isFirstPage 应该为 true', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.page.value = 1;

      expect(pagination.isFirstPage.value).toBe(true);
    });

    it('page 大于 1 时 isFirstPage 应该为 false', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.page.value = 2;

      expect(pagination.isFirstPage.value).toBe(false);
    });
  });

  describe('isLastPage - 是否为最后一页', () => {
    it('当前页等于总页数时 isLastPage 应该为 true', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.page.value = 5;
      pagination.total.value = 50;
      pagination.pageSize.value = 10;

      expect(pagination.isLastPage.value).toBe(true);
    });

    it('当前页小于总页数时 isLastPage 应该为 false', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      pagination.page.value = 1;
      pagination.total.value = 50;
      pagination.pageSize.value = 10;

      expect(pagination.isLastPage.value).toBe(false);
    });
  });

  describe('setPage - 设置页码', () => {
    it('应该更新当前页码', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.setPage(3);

      expect(pagination.page.value).toBe(3);
    });

    it('页码小于 1 时应该修正为 1', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.setPage(0);

      expect(pagination.page.value).toBe(1);
    });

    it('页码为负数时应该修正为 1', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.setPage(-5);

      expect(pagination.page.value).toBe(1);
    });

    it('相同页码不应该重新加载', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.setPage(1);
      mockFetchFn.mockClear();
      pagination.setPage(1);

      expect(mockFetchFn).not.toHaveBeenCalled();
    });

    it('应该调用 fetchFn', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.setPage(2);

      expect(mockFetchFn).toHaveBeenCalledWith(2, 10);
    });
  });

  describe('setPageSize - 设置每页大小', () => {
    it('应该更新 pageSize', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.setPageSize(20);

      expect(pagination.pageSize.value).toBe(20);
    });

    it('应该重置页码到 1', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.page.value = 3;
      pagination.setPageSize(50);

      expect(pagination.page.value).toBe(1);
    });

    it('不支持的 pageSize 应该使用第一个选项', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.setPageSize(15);

      expect(pagination.pageSize.value).toBe(10); // 默认 options[0]
    });

    it('应该调用 fetchFn', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.setPageSize(20);

      expect(mockFetchFn).toHaveBeenCalledWith(1, 20);
    });
  });

  describe('reload - 重新加载当前页', () => {
    it('应该调用 fetchFn', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.page.value = 2;
      await pagination.reload();

      expect(mockFetchFn).toHaveBeenCalledWith(2, 10);
    });
  });

  describe('reset - 重置分页状态', () => {
    it('应该重置所有状态', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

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
    it('有更多数据时应该跳到下一页', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.page.value = 1;
      pagination.total.value = 50;
      pagination.pageSize.value = 10;

      pagination.nextPage();

      expect(pagination.page.value).toBe(2);
    });

    it('没有更多数据时不应该跳转', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.page.value = 5;
      pagination.total.value = 50;
      pagination.pageSize.value = 10;

      pagination.nextPage();

      expect(pagination.page.value).toBe(5);
    });
  });

  describe('prevPage - 上一页', () => {
    it('不是第一页时应该跳到上一页', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.page.value = 3;

      pagination.prevPage();

      expect(pagination.page.value).toBe(2);
    });

    it('第一页时不应该跳转', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      pagination.page.value = 1;

      pagination.prevPage();

      expect(pagination.page.value).toBe(1);
    });
  });

  describe('fetchFn - 数据加载', () => {
    it('fetchFn 返回的数据应该更新 list 和 total', async () => {
      const mockData = { list: [{ id: 1 }, { id: 2 }], total: 100 };
      const mockFetchFn = vi.fn().mockResolvedValue(mockData);
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      await pagination.reload();

      expect(pagination.list.value).toEqual(mockData.list);
      expect(pagination.total.value).toBe(100);
    });

    it('fetchFn 执行时 loading 应该为 true', async () => {
      vi.useRealTimers();

      let resolveFn: any;
      const mockFetchFn = vi.fn().mockImplementation(
        () =>
          new Promise(resolve => {
            resolveFn = resolve;
          })
      );

      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      const reloadPromise = pagination.reload();

      expect(pagination.loading.value).toBe(true);

      resolveFn({ list: [], total: 0 });
      await reloadPromise;

      vi.useFakeTimers();
    });

    it('fetchFn 执行完成后 loading 应该为 false', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn });

      await pagination.reload();

      expect(pagination.loading.value).toBe(false);
    });

    it('fetchFn 为 undefined 时 reload 不应该报错', async () => {
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination();

      await expect(pagination.reload()).resolves.not.toThrow();
    });
  });

  describe('onChange 回调', () => {
    it('fetchFn 执行后应该调用 onChange', async () => {
      const mockData = { list: [{ id: 1 }], total: 10 };
      const mockFetchFn = vi.fn().mockResolvedValue(mockData);
      const onChange = vi.fn();
      const { usePagination } = await import('@/composables/usePagination');
      const pagination = usePagination({ fetchFn: mockFetchFn, onChange });

      await pagination.reload();

      expect(onChange).toHaveBeenCalledWith({
        list: mockData.list,
        total: 10,
        page: 1,
        pageSize: 10
      });
    });
  });

  describe('immediate - 立即加载', () => {
    it('immediate 为 true 时应该立即加载数据', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      usePagination({ fetchFn: mockFetchFn, immediate: true });

      expect(mockFetchFn).toHaveBeenCalledWith(1, 10);
    });

    it('immediate 为 false 时不应该立即加载', async () => {
      const mockFetchFn = vi.fn().mockResolvedValue({ list: [], total: 0 });
      const { usePagination } = await import('@/composables/usePagination');
      usePagination({ fetchFn: mockFetchFn, immediate: false });

      expect(mockFetchFn).not.toHaveBeenCalled();
    });
  });
});
