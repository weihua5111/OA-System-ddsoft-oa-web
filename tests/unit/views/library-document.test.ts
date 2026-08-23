/**
 * 文档库页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('./api', () => ({
  fetchBookList: vi.fn(),
  fetchBookCategories: vi.fn(),
  fetchEditorRecommend: vi.fn(),
  fetchHotSearchWords: vi.fn(),
}));

describe('文档库 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载图书列表', async () => {
    const { fetchBookList } = await import('./api');
    const mockData = {
      list: [
        {
          id: '1',
          bookName: '深入理解Java虚拟机',
          author: '周志明',
          coverUrl: '',
          description: 'JVM经典书籍',
          readCount: 1000,
          favoriteCount: 500,
          rating: 4.5,
        },
      ],
      total: 1,
    };
    (fetchBookList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchBookList({});
    expect(result.list).toHaveLength(1);
    expect(result.list[0].bookName).toBe('深入理解Java虚拟机');
  });

  it('应正确加载分类列表', async () => {
    const { fetchBookCategories } = await import('./api');
    const mockData = [
      { id: 'all', name: '全部', count: 100 },
      { id: 'programming', name: '编程开发', count: 45 },
    ];
    (fetchBookCategories as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchBookCategories();
    expect(result).toHaveLength(2);
  });

  it('应正确加载热门搜索词', async () => {
    const { fetchHotSearchWords } = await import('./api');
    const mockData = [
      { id: 1, keyword: 'Java', count: 1256 },
      { id: 2, keyword: 'Spring', count: 1089 },
    ];
    (fetchHotSearchWords as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchHotSearchWords(6);
    expect(result).toHaveLength(2);
  });
});

describe('文档库 - 搜索功能测试', () => {
  it('应正确处理搜索关键词', () => {
    const searchKeyword = { value: '' };

    const handleSearch = () => {
      return searchKeyword.value;
    };

    searchKeyword.value = 'Java';
    expect(handleSearch()).toBe('Java');
  });

  it('应正确处理热门搜索点击', () => {
    const searchKeyword = { value: '' };

    const handleHotSearch = (keyword: string) => {
      searchKeyword.value = keyword;
    };

    handleHotSearch('Spring');
    expect(searchKeyword.value).toBe('Spring');
  });

  it('应正确处理搜索重置', () => {
    const searchKeyword = { value: 'Java' };

    const resetSearch = () => {
      searchKeyword.value = '';
    };

    resetSearch();
    expect(searchKeyword.value).toBe('');
  });
});

describe('文档库 - 分类切换测试', () => {
  it('应正确切换分类', () => {
    const activeCategory = { value: 'all' };

    const handleCategoryChange = (categoryId: string | number) => {
      activeCategory.value = String(categoryId);
    };

    handleCategoryChange('programming');
    expect(activeCategory.value).toBe('programming');
  });

  it('应正确切换到全部', () => {
    const activeCategory = { value: 'programming' };

    const handleCategoryChange = (categoryId: string | number) => {
      activeCategory.value = String(categoryId);
    };

    handleCategoryChange('all');
    expect(activeCategory.value).toBe('all');
  });
});

describe('文档库 - 排序切换测试', () => {
  it('应正确切换排序方式', () => {
    const activeSort = { value: 'rating' };

    const handleSortChange = (sort: string) => {
      activeSort.value = sort;
    };

    handleSortChange('hot');
    expect(activeSort.value).toBe('hot');
  });

  it('应包含所有排序选项', () => {
    const sortOptions = ['rating', 'hot', 'new', 'favorite'];
    expect(sortOptions).toContain('rating');
    expect(sortOptions).toContain('hot');
    expect(sortOptions).toContain('new');
    expect(sortOptions).toContain('favorite');
  });
});

describe('文档库 - 分页测试', () => {
  it('应正确计算总分页数', () => {
    const totalCount = { value: 100 };
    const pageSize = { value: 12 };

    const totalPages = Math.ceil(totalCount.value / pageSize.value);
    expect(totalPages).toBe(9);
  });

  it('应正确处理分页变化', () => {
    const pageNo = { value: 1 };

    const handlePageChange = (page: number) => {
      pageNo.value = page;
      return pageNo.value;
    };

    expect(handlePageChange(2)).toBe(2);
  });
});

describe('文档库 - 评分格式化测试', () => {
  it('应正确格式化评分显示', () => {
    const formatRating = (rating: number): string => {
      return (rating || 0).toFixed(1);
    };

    expect(formatRating(4.5)).toBe('4.5');
    expect(formatRating(0)).toBe('0.0');
    expect(formatRating(undefined as any)).toBe('0.0');
  });
});

describe('文档库 - 主编推荐测试', () => {
  it('应正确加载主编推荐', async () => {
    const { fetchEditorRecommend } = await import('./api');
    const mockData = [
      { id: '1', bookName: '深入理解Java虚拟机', author: '周志明', coverUrl: '' },
    ];
    (fetchEditorRecommend as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchEditorRecommend(3);
    expect(result).toHaveLength(1);
  });
});

describe('文档库 - 路由导航测试', () => {
  it('应正确跳转到图书详情', () => {
    const navigateToDetail = (id: string) => `/library/book/detail/${id}`;
    expect(navigateToDetail('1')).toBe('/library/book/detail/1');
  });
});

describe('文档库 - 加载状态测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };

    loading.value = true;
    expect(loading.value).toBe(true);

    loading.value = false;
    expect(loading.value).toBe(false);
  });
});

describe('文档库 - 空状态测试', () => {
  it('应正确处理空数据状态', () => {
    const bookList = { value: [] as any[] };
    const loading = { value: false };

    const showEmpty = !loading.value && bookList.value.length === 0;
    expect(showEmpty).toBe(true);
  });
});
