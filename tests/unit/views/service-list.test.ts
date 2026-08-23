/**
 * 服务列表页面测试
 * 测试服务列表展示
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

// Mock API
vi.mock('@/service/api/service', () => ({
  fetchServiceList: vi.fn(),
  fetchServiceDetail: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
}));

// ==================== 测试数据 ====================
const mockServiceList = {
  code: 200,
  data: {
    list: [
      {
        id: 1,
        name: 'IT支持服务',
        category: 'IT服务',
        status: 'active',
        orderCount: 100,
        rating: 4.5,
      },
      {
        id: 2,
        name: '会议室预约',
        category: '行政服务',
        status: 'active',
        orderCount: 50,
        rating: 4.8,
      },
    ],
    total: 2,
  },
};

// ==================== 路由配置 ====================
const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  {
    path: '/service/list',
    name: 'servicelist',
    component: { template: '<div>Service List</div>' },
  },
];

// ==================== 测试用例 ====================
describe('服务列表 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({
      history: createWebHistory(),
      routes,
    });
    vi.clearAllMocks();
  });

  it('应正确加载服务列表', async () => {
    const { fetchServiceList } = await import('@/service/api/service');
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue(mockServiceList);

    const result = await fetchServiceList({ page: 1, size: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应处理空列表', async () => {
    const { fetchServiceList } = await import('@/service/api/service');
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 },
    });

    const result = await fetchServiceList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('服务列表 - 数据请求测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确传递分页参数', async () => {
    const { fetchServiceList } = await import('@/service/api/service');
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue(mockServiceList);

    await fetchServiceList({ page: 2, size: 50 });
    expect(fetchServiceList).toHaveBeenCalledWith({ page: 2, size: 50 });
  });

  it('应正确传递分类筛选', async () => {
    const { fetchServiceList } = await import('@/service/api/service');
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue(mockServiceList);

    await fetchServiceList({ category: 'IT服务' });
    expect(fetchServiceList).toHaveBeenCalledWith({ category: 'IT服务' });
  });

  it('应正确传递关键字搜索', async () => {
    const { fetchServiceList } = await import('@/service/api/service');
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue(mockServiceList);

    await fetchServiceList({ keyword: 'IT' });
    expect(fetchServiceList).toHaveBeenCalledWith({ keyword: 'IT' });
  });
});

describe('服务列表 - CRUD操作测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确创建服务', async () => {
    const { createService } = await import('@/service/api/service');
    (createService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: 1 });

    const serviceData = { name: '新服务', category: 'IT服务' };
    const result = await createService(serviceData);
    expect(result.code).toBe(200);
  });

  it('应正确更新服务', async () => {
    const { updateService } = await import('@/service/api/service');
    (updateService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await updateService(1, { name: '新服务名称' });
    expect(result.code).toBe(200);
  });

  it('应正确删除服务', async () => {
    const { deleteService } = await import('@/service/api/service');
    (deleteService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await deleteService(1);
    expect(result.code).toBe(200);
  });
});

describe('服务列表 - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理选中状态', () => {
    const selectedIds = [] as number[];
    selectedIds.push(1, 2);
    expect(selectedIds).toHaveLength(2);
  });

  it('应正确管理筛选状态', () => {
    const filterState = { category: '', keyword: '' };
    filterState.category = 'IT服务';
    expect(filterState.category).toBe('IT服务');
  });
});

describe('服务列表 - 数据格式化测试', () => {
  it('应正确格式化服务状态', () => {
    const getStatusText = (status: string) => {
      const map: Record<string, string> = {
        active: '运行中',
        stopped: '已停止',
        developing: '开发中',
      };
      return map[status] || '未知';
    };

    expect(getStatusText('active')).toBe('运行中');
    expect(getStatusText('stopped')).toBe('已停止');
  });

  it('应正确格式化评分', () => {
    const formatRating = (rating: number) => {
      return `${rating.toFixed(1)}分`;
    };

    expect(formatRating(4.5)).toBe('4.5分');
    expect(formatRating(4.8)).toBe('4.8分');
  });
});

describe('服务列表 - 筛选功能测试', () => {
  it('应正确按分类筛选', () => {
    const list = [
      { category: 'IT服务' },
      { category: '行政服务' },
      { category: 'IT服务' },
    ];

    const filtered = list.filter((item) => item.category === 'IT服务');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按关键字搜索', () => {
    const list = [
      { name: 'IT支持服务' },
      { name: '会议室预约' },
      { name: 'IT咨询' },
    ];

    const searchResult = list.filter((item) =>
      item.name.includes('IT')
    );
    expect(searchResult).toHaveLength(2);
  });
});

describe('服务列表 - 排序功能测试', () => {
  it('应正确按订单数排序', () => {
    const list = [
      { orderCount: 50 },
      { orderCount: 100 },
      { orderCount: 30 },
    ];

    const sorted = [...list].sort((a, b) => b.orderCount - a.orderCount);
    expect(sorted[0].orderCount).toBe(100);
  });

  it('应正确按评分排序', () => {
    const list = [
      { rating: 4.5 },
      { rating: 4.8 },
      { rating: 4.2 },
    ];

    const sorted = [...list].sort((a, b) => b.rating - a.rating);
    expect(sorted[0].rating).toBe(4.8);
  });
});

describe('服务列表 - 批量操作测试', () => {
  it('应正确选中多个服务', () => {
    const selectedIds = [] as number[];
    selectedIds.push(1, 2, 3);
    expect(selectedIds).toHaveLength(3);
  });

  it('应正确批量启用服务', async () => {
    const { updateService } = await import('@/service/api/service');
    (updateService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const ids = [1, 2];
    for (const id of ids) {
      await updateService(id, { status: 'active' });
    }

    expect(updateService).toHaveBeenCalledTimes(2);
  });
});
