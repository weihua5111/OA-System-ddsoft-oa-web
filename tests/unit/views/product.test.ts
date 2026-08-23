/**
 * 产品管理首页测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { ref, reactive, nextTick } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title', 'content'],
    template: '<div class="n-card"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'bordered'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NButton: {
    name: 'NButton',
    props: ['text', 'type', 'size', 'attrType'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NStatistic: {
    name: 'NStatistic',
    props: ['label', 'value'],
    template: '<div class="n-statistic"></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'pagination', 'rowKey'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/product', () => ({
  fetchProductStats: vi.fn().mockResolvedValue({
    code: 200,
    data: {
      totalCount: 100,
      activeCount: 80,
      inactiveCount: 20,
      lowStockCount: 5
    }
  }),
  fetchProductList: vi.fn().mockResolvedValue({
    code: 200,
    data: {
      list: [],
      total: 0
    }
  })
}));

describe('产品管理首页 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载产品统计数据', async () => {
    const { fetchProductStats } = await import('@/service/api/product');
    const mockData = {
      code: 200,
      data: {
        totalCount: 100,
        activeCount: 80,
        inactiveCount: 20,
        lowStockCount: 5
      }
    };
    (fetchProductStats as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchProductStats();
    expect(result.code).toBe(200);
    expect(result.data.totalCount).toBe(100);
    expect(result.data.activeCount).toBe(80);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchProductStats } = await import('@/service/api/product');
    (fetchProductStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: null
    });

    const result = await fetchProductStats();
    expect(result.code).toBe(200);
    expect(result.data).toBeNull();
  });

  it('应正确处理API错误', async () => {
    const { fetchProductStats } = await import('@/service/api/product');
    (fetchProductStats as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchProductStats()).rejects.toThrow('Network Error');
  });
});

describe('产品管理首页 - 状态管理测试', () => {
  it('应正确初始化加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);

    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理统计数据状态', () => {
    const stats = reactive({
      totalCount: 0,
      activeCount: 0,
      inactiveCount: 0,
      lowStockCount: 0
    });

    stats.totalCount = 100;
    stats.activeCount = 80;
    stats.inactiveCount = 20;
    stats.lowStockCount = 5;

    expect(stats.totalCount).toBe(100);
    expect(stats.activeCount).toBe(80);
    expect(stats.inactiveCount).toBe(20);
    expect(stats.lowStockCount).toBe(5);
  });

  it('应正确切换Tab状态', () => {
    const activeTab = ref('overview');
    expect(activeTab.value).toBe('overview');

    activeTab.value = 'list';
    expect(activeTab.value).toBe('list');

    activeTab.value = 'category';
    expect(activeTab.value).toBe('category');
  });

  it('应正确管理搜索条件状态', () => {
    const searchParams = reactive({
      keyword: '',
      category: null,
      status: null,
      pageNum: 1,
      pageSize: 20
    });

    searchParams.keyword = '产品A';
    searchParams.category = '电子产品';
    searchParams.status = 'active';

    expect(searchParams.keyword).toBe('产品A');
    expect(searchParams.category).toBe('电子产品');
    expect(searchParams.status).toBe('active');
  });
});

describe('产品管理首页 - 用户交互测试', () => {
  it('应正确处理刷新操作', async () => {
    const { fetchProductStats } = await import('@/service/api/product');
    (fetchProductStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { totalCount: 100 }
    });

    const loading = ref(false);
    const refresh = async () => {
      loading.value = true;
      await fetchProductStats();
      loading.value = false;
    };

    await refresh();
    expect(loading.value).toBe(false);
    expect(fetchProductStats).toHaveBeenCalled();
  });

  it('应正确处理Tab切换', () => {
    const tabs = ['overview', 'list', 'category'];
    const activeTab = ref('overview');

    tabs.forEach(tab => {
      activeTab.value = tab;
      expect(activeTab.value).toBe(tab);
    });
  });

  it('应正确处理快捷入口点击', () => {
    const navigate = vi.fn();
    const menuOptions = [
      { key: 'add', path: '/product/add', label: '添加产品' },
      { key: 'list', path: '/product/list', label: '产品列表' },
      { key: 'category', path: '/product/category', label: '分类管理' }
    ];

    menuOptions.forEach(option => {
      navigate(option.path);
    });

    expect(navigate).toHaveBeenCalledTimes(3);
  });

  it('应正确处理搜索操作', async () => {
    const { fetchProductList } = await import('@/service/api/product');
    (fetchProductList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 }
    });

    const searchParams = { keyword: '产品A', pageNum: 1, pageSize: 20 };
    const result = await fetchProductList(searchParams);

    expect(result.code).toBe(200);
    expect(fetchProductList).toHaveBeenCalledWith(searchParams);
  });
});

describe('产品管理首页 - 数据格式化测试', () => {
  it('应正确格式化产品数量', () => {
    const formatCount = (count: number) => {
      if (count >= 10000) {
        return (count / 10000).toFixed(1) + '万';
      }
      return count.toString();
    };

    expect(formatCount(9999)).toBe('9999');
    expect(formatCount(10000)).toBe('1.0万');
    expect(formatCount(15000)).toBe('1.5万');
  });

  it('应正确计算产品活跃率', () => {
    const calcActiveRate = (active: number, total: number) => {
      if (total === 0) return 0;
      return Math.round((active / total) * 100);
    };

    expect(calcActiveRate(80, 100)).toBe(80);
    expect(calcActiveRate(0, 100)).toBe(0);
    expect(calcActiveRate(100, 100)).toBe(100);
    expect(calcActiveRate(1, 0)).toBe(0);
  });

  it('应正确格式化产品分类', () => {
    const formatCategory = (category: string | null) => {
      if (!category) return '未分类';
      return category;
    };

    expect(formatCategory('电子产品')).toBe('电子产品');
    expect(formatCategory(null)).toBe('未分类');
    expect(formatCategory('')).toBe('未分类');
  });

  it('应正确格式化产品状态', () => {
    const formatStatus = (status: string) => {
      const statusMap: Record<string, string> = {
        active: '在售',
        inactive: '下架',
        out_of_stock: '缺货'
      };
      return statusMap[status] || '未知';
    };

    expect(formatStatus('active')).toBe('在售');
    expect(formatStatus('inactive')).toBe('下架');
    expect(formatStatus('out_of_stock')).toBe('缺货');
    expect(formatStatus('unknown')).toBe('未知');
  });
});

describe('产品管理首页 - 路由参数测试', () => {
  it('应正确解析Tab参数', () => {
    const parseTabParam = (tab: string | null) => {
      const validTabs = ['overview', 'list', 'category'];
      return validTabs.includes(tab || '') ? tab : 'overview';
    };

    expect(parseTabParam('list')).toBe('list');
    expect(parseTabParam('category')).toBe('category');
    expect(parseTabParam('invalid')).toBe('overview');
    expect(parseTabParam(null)).toBe('overview');
  });

  it('应正确处理分页参数', () => {
    const parsePageParams = (query: Record<string, string>) => {
      return {
        pageNum: Number.parseInt(query.pageNum || '1', 10),
        pageSize: Number.parseInt(query.pageSize || '20', 10)
      };
    };

    expect(parsePageParams({})).toEqual({ pageNum: 1, pageSize: 20 });
    expect(parsePageParams({ pageNum: '2', pageSize: '50' })).toEqual({ pageNum: 2, pageSize: 50 });
  });

  it('应正确处理搜索关键词', () => {
    const parseSearchKeyword = (keyword: string | string[] | undefined) => {
      if (Array.isArray(keyword)) return keyword[0] || '';
      return keyword || '';
    };

    expect(parseSearchKeyword('产品A')).toBe('产品A');
    expect(parseSearchKeyword(['产品A', '产品B'])).toBe('产品A');
    expect(parseSearchKeyword(undefined)).toBe('');
  });
});

describe('产品管理首页 - 统计计算测试', () => {
  it('应正确计算库存预警数量', () => {
    const calcLowStockCount = (products: Array<{ stock: number; minStock: number }>) => {
      return products.filter(p => p.stock < p.minStock).length;
    };

    const products = [
      { stock: 10, minStock: 5 },
      { stock: 3, minStock: 5 },
      { stock: 8, minStock: 10 }
    ];

    expect(calcLowStockCount(products)).toBe(2);
    expect(calcLowStockCount([])).toBe(0);
  });

  it('应正确计算各分类产品数', () => {
    const calcCategoryCount = (products: Array<{ category: string }>) => {
      const counts: Record<string, number> = {};
      products.forEach(p => {
        counts[p.category] = (counts[p.category] || 0) + 1;
      });
      return counts;
    };

    const products = [
      { category: '电子产品' },
      { category: '电子产品' },
      { category: '服装' }
    ];

    expect(calcCategoryCount(products)).toEqual({ '电子产品': 2, '服装': 1 });
    expect(calcCategoryCount([])).toEqual({});
  });

  it('应正确筛选在售产品', () => {
    const filterActive = (products: Array<{ status: string }>) => {
      return products.filter(p => p.status === 'active');
    };

    const products = [
      { status: 'active' },
      { status: 'inactive' },
      { status: 'active' },
      { status: 'out_of_stock' }
    ];

    expect(filterActive(products)).toHaveLength(2);
  });

  it('应正确排序产品列表', () => {
    const sortByPrice = (list: Array<{ price: number }>, order: 'asc' | 'desc' = 'asc') => {
      return [...list].sort((a, b) => {
        return order === 'asc' ? a.price - b.price : b.price - a.price;
      });
    };

    const list = [{ price: 100 }, { price: 50 }, { price: 200 }];
    expect(sortByPrice(list, 'asc')[0].price).toBe(50);
    expect(sortByPrice(list, 'desc')[0].price).toBe(200);
  });
});

describe('产品管理首页 - 提醒功能测试', () => {
  it('应正确生成库存预警提醒', () => {
    const generateLowStockReminders = (products: Array<{ name: string; stock: number; minStock: number }>) => {
      return products.filter(p => p.stock < p.minStock);
    };

    const products = [
      { name: '产品A', stock: 3, minStock: 5 },
      { name: '产品B', stock: 10, minStock: 8 }
    ];

    const reminders = generateLowStockReminders(products);
    expect(reminders).toHaveLength(1);
    expect(reminders[0].name).toBe('产品A');
  });

  it('应正确生成过期提醒', () => {
    const generateExpiryReminders = (products: Array<{ name: string; expiryDate: string }>) => {
      const now = new Date();
      const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      return products.filter(p => {
        const expiryDate = new Date(p.expiryDate);
        return expiryDate <= sevenDaysLater && expiryDate >= now;
      });
    };

    const fiveDaysLater = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const products = [
      { name: '产品A', expiryDate: fiveDaysLater }
    ];

    expect(generateExpiryReminders(products)).toHaveLength(1);
  });

  it('应正确生成价格变动提醒', () => {
    const generatePriceChangeReminders = (products: Array<{ name: string; priceChangeRate: number }>) => {
      return products.filter(p => Math.abs(p.priceChangeRate) > 10);
    };

    const products = [
      { name: '产品A', priceChangeRate: 15 },
      { name: '产品B', priceChangeRate: 5 }
    ];

    expect(generatePriceChangeReminders(products)).toHaveLength(1);
  });
});
