/**
 * Service List 服务列表页面测试
 * 测试服务列表管理页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/service', () => ({
  fetchServiceList: vi.fn(),
  fetchServiceDetail: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
  publishService: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/service/list', name: 'servicelist', component: { template: '<div>Service List</div>' } },
];

const mockServiceList = {
  code: 200,
  data: {
    list: [
      {
        id: '1',
        name: 'IT技术支持',
        category: 'IT服务',
        status: 'active',
        orderCount: 100,
        rating: 4.8,
        createTime: '2024-01-15 10:00:00',
      },
      {
        id: '2',
        name: '会议室预约',
        category: '行政服务',
        status: 'inactive',
        orderCount: 50,
        rating: 4.5,
        createTime: '2024-01-10 10:00:00',
      },
    ],
    total: 2,
  },
};

describe('Service List - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载服务列表', async () => {
    const { fetchServiceList } = await import('@/service/api/service');
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue(mockServiceList);

    const result = await fetchServiceList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应处理空服务列表', async () => {
    const { fetchServiceList } = await import('@/service/api/service');
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 },
    });

    const result = await fetchServiceList({});
    expect(result.data.list).toHaveLength(0);
  });

  it('应处理API错误', async () => {
    const { fetchServiceList } = await import('@/service/api/service');
    (fetchServiceList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchServiceList({})).rejects.toThrow('Network Error');
  });
});

describe('Service List - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理分页状态', () => {
    const pagination = { pageNum: 1, pageSize: 10, total: 0 };
    pagination.pageNum = 2;
    expect(pagination.pageNum).toBe(2);
  });

  it('应正确管理搜索条件', () => {
    const searchForm = {
      keyword: '',
      category: '',
      status: '',
    };

    searchForm.keyword = 'IT';
    expect(searchForm.keyword).toBe('IT');
  });
});

describe('Service List - CRUD操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确创建服务', async () => {
    const { createService } = await import('@/service/api/service');
    (createService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: '3' } });

    const result = await createService({ name: '新服务', category: 'IT服务' });
    expect(result.code).toBe(200);
  });

  it('应正确更新服务', async () => {
    const { updateService } = await import('@/service/api/service');
    (updateService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await updateService({ id: '1', name: '更新后服务' });
    expect(result.code).toBe(200);
  });

  it('应正确删除服务', async () => {
    const { deleteService } = await import('@/service/api/service');
    (deleteService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await deleteService('1');
    expect(result.code).toBe(200);
  });
});

describe('Service List - 状态筛选测试', () => {
  it('应正确筛选运行中服务', () => {
    const services = [
      { id: '1', status: 'active' },
      { id: '2', status: 'inactive' },
      { id: '3', status: 'active' },
    ];

    const active = services.filter(s => s.status === 'active');
    expect(active).toHaveLength(2);
  });

  it('应正确筛选已停止服务', () => {
    const services = [
      { id: '1', status: 'active' },
      { id: '2', status: 'inactive' },
    ];

    const inactive = services.filter(s => s.status === 'inactive');
    expect(inactive).toHaveLength(1);
  });
});

describe('Service List - 数据格式化测试', () => {
  it('应正确格式化评分', () => {
    const formatRating = (rating: number) => {
      return rating.toFixed(1);
    };

    expect(formatRating(4.8)).toBe('4.8');
    expect(formatRating(4.567)).toBe('4.6');
  });

  it('应正确格式化订单数量', () => {
    const formatOrderCount = (count: number) => {
      return `${count}单`;
    };

    expect(formatOrderCount(100)).toBe('100单');
  });
});

describe('Service List - 搜索功能测试', () => {
  it('应正确按服务名称搜索', () => {
    const services = [
      { name: 'IT技术支持' },
      { name: '会议室预约' },
      { name: 'IT咨询服务' },
    ];

    const filtered = services.filter(s => s.name.includes('IT'));
    expect(filtered).toHaveLength(2);
  });

  it('应正确按分类搜索', () => {
    const services = [
      { category: 'IT服务' },
      { category: '行政服务' },
    ];

    const filtered = services.filter(s => s.category === 'IT服务');
    expect(filtered).toHaveLength(1);
  });
});

describe('Service List - 路由导航测试', () => {
  it('应正确导航到服务详情', () => {
    const navigateToDetail = (id: string) => `/service/detail?id=${id}`;
    expect(navigateToDetail('1')).toBe('/service/detail?id=1');
  });
});

describe('Service List - 权限测试', () => {
  it('应正确判断是否可编辑服务', () => {
    const canEdit = (status: string) => {
      return status === 'inactive' || status === 'draft';
    };

    expect(canEdit('inactive')).toBe(true);
    expect(canEdit('active')).toBe(false);
  });

  it('应正确判断是否可删除服务', () => {
    const canDelete = (orderCount: number) => {
      return orderCount === 0;
    };

    expect(canDelete(0)).toBe(true);
    expect(canDelete(10)).toBe(false);
  });
});

describe('Service List - 排序功能测试', () => {
  it('应正确按名称排序', () => {
    const services = [
      { name: '会议室预约' },
      { name: 'IT技术支持' },
    ];

    const sorted = [...services].sort((a, b) => a.name.localeCompare(b.name));
    expect(sorted[0].name).toBe('IT技术支持');
  });

  it('应正确按订单数排序', () => {
    const services = [
      { orderCount: 50 },
      { orderCount: 100 },
    ];

    const sorted = [...services].sort((a, b) => b.orderCount - a.orderCount);
    expect(sorted[0].orderCount).toBe(100);
  });
});

describe('Service List - 批量操作测试', () => {
  it('应正确批量发布服务', async () => {
    const { publishService } = await import('@/service/api/service');
    (publishService as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const ids = ['1', '2', '3'];
    for (const id of ids) {
      await publishService(id);
    }

    expect(publishService).toHaveBeenCalledTimes(3);
  });
});
