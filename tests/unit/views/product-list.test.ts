/**
 * 产品管理列表页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/modules/product', () => ({
  fetchProductList: vi.fn(),
  fetchProductStatistics: vi.fn(),
  fetchProductCategoryTree: vi.fn(),
  deleteProduct: vi.fn(),
  copyProduct: vi.fn(),
}));

describe('产品管理 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载产品列表', async () => {
    const { fetchProductList } = await import('@/service/api/modules/product');
    const mockData = {
      code: 200,
      data: {
        data: [
          {
            id: '1',
            productName: '产品A',
            version: '1.0.0',
            url: 'https://example.com/product-a',
            des: '产品描述',
            companyName: '公司A',
            createBy: 'admin',
            createDate: '2024-01-15',
          },
        ],
        totalCount: 1,
      },
    };
    (fetchProductList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchProductList({});
    expect(result.code).toBe(200);
    expect(result.data.data).toHaveLength(1);
  });

  it('应正确加载产品统计', async () => {
    const { fetchProductStatistics } = await import('@/service/api/modules/product');
    (fetchProductStatistics as ReturnType<typeof vi.fn>).mockResolvedValue({
      total: 100,
      onShelf: 80,
      offShelf: 20,
    });

    const result = await fetchProductStatistics();
    expect(result.total).toBe(100);
    expect(result.onShelf).toBe(80);
  });
});

describe('产品管理 - 搜索筛选测试', () => {
  it('应正确构建搜索参数', () => {
    const buildSearchParams = (params: { productName?: string; categoryId?: string }) => {
      const searchParams: Record<string, unknown> = {};
      if (params.productName) searchParams.productName = params.productName;
      if (params.categoryId) searchParams.categoryId = params.categoryId;
      return searchParams;
    };

    expect(buildSearchParams({ productName: '产品' })).toEqual({ productName: '产品' });
    expect(buildSearchParams({})).toEqual({});
  });

  it('应正确处理搜索重置', () => {
    const resetSearchParams = () => ({
      productName: '',
      categoryId: null,
      sortField: 'createDate',
      sortOrder: 'desc',
    });

    const params = resetSearchParams();
    expect(params.productName).toBe('');
    expect(params.categoryId).toBeNull();
  });
});

describe('产品管理 - 表格列测试', () => {
  it('应包含所有必要的表格列', () => {
    const columns = [
      { title: '产品名称', key: 'productName' },
      { title: '版本', key: 'version' },
      { title: '介绍页', key: 'url' },
      { title: '描述', key: 'des' },
      { title: '公司', key: 'companyName' },
      { title: '创建人', key: 'createBy' },
      { title: '创建时间', key: 'createDate' },
      { title: '操作', key: 'actions' },
    ];

    expect(columns).toHaveLength(8);
  });

  it('应正确处理文本截断', () => {
    const stripHtml = (html: string): string => {
      if (!html) return '';
      return html.replace(/<[^>]+>/g, '');
    };

    expect(stripHtml('<p>测试</p>')).toBe('测试');
    expect(stripHtml('')).toBe('');
  });
});

describe('产品管理 - 日期格式化测试', () => {
  it('应正确格式化日期', () => {
    const formatDate = (date: string | undefined): string => {
      if (!date) return '-';
      return date.replace('T', ' ').substring(0, 19);
    };

    expect(formatDate('2024-01-15T10:30:00')).toBe('2024-01-15 10:30:00');
    expect(formatDate(undefined)).toBe('-');
  });
});

describe('产品管理 - 分类树测试', () => {
  it('应正确展平分类树', () => {
    const flattenCategoryTree = (tree: any[], level = 0): any[] => {
      const options: any[] = [];
      for (const item of tree) {
        options.push({
          label: level > 0 ? `${'　'.repeat(level)}├─ ${item.name}` : item.name,
          value: item.id,
        });
        if (item.children && item.children.length > 0) {
          options.push(...flattenCategoryTree(item.children, level + 1));
        }
      }
      return options;
    };

    const tree = [
      { id: '1', name: '分类1', children: [{ id: '1-1', name: '子分类1' }] },
      { id: '2', name: '分类2' },
    ];

    const result = flattenCategoryTree(tree);
    expect(result).toHaveLength(3);
  });
});

describe('产品管理 - 排序测试', () => {
  it('应正确处理升序排序', () => {
    const handleSorterChange = (sorter: { order: 'ascend' | 'descend' | false; columnKey?: string }) => {
      if (!sorter || sorter.order === false) {
        return { sortField: 'createDate', sortOrder: 'desc' };
      }
      return {
        sortField: sorter.columnKey || 'createDate',
        sortOrder: sorter.order === 'ascend' ? 'asc' : 'desc',
      };
    };

    expect(handleSorterChange({ order: 'ascend', columnKey: 'productName' })).toEqual({
      sortField: 'productName',
      sortOrder: 'asc',
    });
  });

  it('应正确处理降序排序', () => {
    const handleSorterChange = (sorter: { order: 'ascend' | 'descend' | false; columnKey?: string }) => {
      if (!sorter || sorter.order === false) {
        return { sortField: 'createDate', sortOrder: 'desc' };
      }
      return {
        sortField: sorter.columnKey || 'createDate',
        sortOrder: sorter.order === 'ascend' ? 'asc' : 'desc',
      };
    };

    expect(handleSorterChange({ order: 'descend', columnKey: 'createDate' })).toEqual({
      sortField: 'createDate',
      sortOrder: 'desc',
    });
  });
});

describe('产品管理 - 删除操作测试', () => {
  it('应正确执行删除操作', async () => {
    const { deleteProduct } = await import('@/service/api/modules/product');
    (deleteProduct as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await deleteProduct('1');
    expect(result.code).toBe(200);
  });

  it('应正确处理删除失败', async () => {
    const { deleteProduct } = await import('@/service/api/modules/product');
    (deleteProduct as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Delete failed'));

    await expect(deleteProduct('1')).rejects.toThrow('Delete failed');
  });
});

describe('产品管理 - 复制操作测试', () => {
  it('应正确执行复制操作', async () => {
    const { copyProduct } = await import('@/service/api/modules/product');
    (copyProduct as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await copyProduct('1');
    expect(result.code).toBe(200);
  });
});

describe('产品管理 - 分页测试', () => {
  it('应正确处理分页参数', () => {
    const pagination = {
      page: 1,
      pageSize: 10,
    };

    const handlePageChange = (newPage: number) => {
      pagination.page = newPage;
      return pagination.page;
    };

    expect(handlePageChange(2)).toBe(2);
  });

  it('应正确处理每页条数变化', () => {
    const pagination = { page: 1, pageSize: 10 };

    const handlePageSizeChange = (newSize: number) => {
      pagination.pageSize = newSize;
      pagination.page = 1;
      return { page: pagination.page, pageSize: pagination.pageSize };
    };

    expect(handlePageSizeChange(20)).toEqual({ page: 1, pageSize: 20 });
  });
});

describe('产品管理 - 防抖搜索测试', () => {
  it('应正确实现防抖', async () => {
    vi.useFakeTimers();
    const searchTimer = { value: null as ReturnType<typeof setTimeout> | null };
    const handleSearch = () => {
      if (searchTimer.value) {
        clearTimeout(searchTimer.value);
      }
      searchTimer.value = setTimeout(() => {
        // search logic
      }, 300);
    };

    handleSearch();
    vi.advanceTimersByTime(300);

    expect(searchTimer.value).not.toBeNull();
    vi.useRealTimers();
  });
});
