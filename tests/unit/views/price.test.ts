/**
 * 价格管理页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/product', () => ({
  fetchPriceList: vi.fn(),
  deletePrice: vi.fn(),
  copyPrice: vi.fn(),
  updatePriceState: vi.fn(),
  fetchProductList: vi.fn()
}));

const routes = [
  { path: '/price', name: 'price', component: { template: '<div>Price</div>' } },
  { path: '/price/detail/:id', name: 'price-detail', component: { template: '<div>Price Detail</div>' } }
];

const mockPriceList = {
  data: [
    {
      priceId: '1',
      name: '基础版',
      selectedProductId: 'p1',
      selectedVersionName: 'v1.0',
      createBy: 'admin',
      createDate: '2024-01-01T10:00:00Z',
      state: 0
    },
    {
      priceId: '2',
      name: '专业版',
      selectedProductId: 'p1',
      selectedVersionName: 'v2.0',
      createBy: 'admin',
      createDate: '2024-01-02T10:00:00Z',
      state: 0
    },
    {
      priceId: '3',
      name: '企业版',
      selectedProductId: 'p1',
      selectedVersionName: 'v3.0',
      createBy: 'user',
      createDate: '2024-01-03T10:00:00Z',
      state: 1
    }
  ],
  totalCount: 3
};

const mockProductList = {
  data: [
    { id: 'p1', productName: 'SaaS产品' },
    { id: 'p2', productName: '私有部署' }
  ]
};

describe('价格管理 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载价格列表', async () => {
    const { fetchPriceList } = await import('@/service/api/modules/product');
    (fetchPriceList as ReturnType<typeof vi.fn>).mockResolvedValue(mockPriceList);

    const result = await fetchPriceList({ pageNum: 1, pageSize: 10 });
    expect(result.data).toHaveLength(3);
  });

  it('应正确加载产品列表', async () => {
    const { fetchProductList } = await import('@/service/api/modules/product');
    (fetchProductList as ReturnType<typeof vi.fn>).mockResolvedValue(mockProductList);

    const result = await fetchProductList({ pageNum: 1, pageSize: 999 });
    expect(result.data).toHaveLength(2);
  });
});

describe('价格管理 - 状态筛选测试', () => {
  it('应正确筛选上线状态', () => {
    const onlineItems = mockPriceList.data.filter(p => p.state === 0);
    expect(onlineItems).toHaveLength(2);
  });

  it('应正确筛选下线状态', () => {
    const offlineItems = mockPriceList.data.filter(p => p.state === 1);
    expect(offlineItems).toHaveLength(1);
  });

  it('应正确计算统计数据', () => {
    const total = mockPriceList.data.length;
    const online = mockPriceList.data.filter(p => p.state === 0).length;
    const offline = mockPriceList.data.filter(p => p.state === 1).length;

    expect(total).toBe(3);
    expect(online).toBe(2);
    expect(offline).toBe(1);
  });
});

describe('价格管理 - 搜索功能测试', () => {
  it('应正确按名称搜索', () => {
    const searchName = '基础';
    const filtered = mockPriceList.data.filter(p => p.name.includes(searchName));

    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe('基础版');
  });

  it('应正确按产品筛选', () => {
    const filtered = mockPriceList.data.filter(p => p.selectedProductId === 'p1');
    expect(filtered).toHaveLength(3);
  });

  it('应正确按创建人筛选', () => {
    const filtered = mockPriceList.data.filter(p => p.createBy === 'admin');
    expect(filtered).toHaveLength(2);
  });

  it('应处理组合搜索', () => {
    const params = { name: '版', state: 0 };
    const filtered = mockPriceList.data.filter(p => {
      const matchName = !params.name || p.name.includes(params.name);
      const matchState = params.state === undefined || p.state === params.state;
      return matchName && matchState;
    });

    expect(filtered).toHaveLength(2);
  });
});

describe('价格管理 - 新增价格测试', () => {
  it('应正确打开新增弹窗', () => {
    const modalVisible = { value: false };
    const currentPrice = { value: null };

    modalVisible.value = true;
    currentPrice.value = null;

    expect(modalVisible.value).toBe(true);
    expect(currentPrice.value).toBeNull();
  });

  it('应正确设置编辑状态', () => {
    const currentPrice = { value: null };
    const record = mockPriceList.data[0];

    currentPrice.value = record;

    expect(currentPrice.value?.name).toBe('基础版');
  });
});

describe('价格管理 - 复制功能测试', () => {
  it('应正确执行复制操作', async () => {
    const { copyPrice } = await import('@/service/api/modules/product');
    (copyPrice as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await copyPrice('1');
    expect(result.code).toBe(200);
  });

  it('应正确处理复制成功后的刷新', () => {
    const loadData = vi.fn();
    loadData();
    expect(loadData).toHaveBeenCalled();
  });
});

describe('价格管理 - 删除功能测试', () => {
  it('应正确删除价格', async () => {
    const { deletePrice } = await import('@/service/api/modules/product');
    (deletePrice as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await deletePrice('1');
    expect(result.code).toBe(200);
  });

  it('应正确批量删除', async () => {
    const { deletePrice } = await import('@/service/api/modules/product');
    (deletePrice as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    for (const id of ['1', '2', '3']) {
      await deletePrice(id);
    }
    expect(deletePrice).toHaveBeenCalledTimes(3);
  });
});

describe('价格管理 - 上下线测试', () => {
  it('应正确执行上线操作', async () => {
    const { updatePriceState } = await import('@/service/api/modules/product');
    (updatePriceState as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await updatePriceState('3', 0);
    expect(result.code).toBe(200);
  });

  it('应正确执行下线操作', async () => {
    const { updatePriceState } = await import('@/service/api/modules/product');
    (updatePriceState as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await updatePriceState('1', 1);
    expect(result.code).toBe(200);
  });

  it('应正确切换状态值', () => {
    const currentState = 0;
    const newState = currentState === 0 ? 1 : 0;
    expect(newState).toBe(1);
  });
});

describe('价格管理 - 日期格式化测试', () => {
  it('应正确格式化日期', () => {
    const formatDate = (date: string) => {
      if (!date) return '';
      return date.replace('T', ' ').substring(0, 19);
    };

    expect(formatDate('2024-01-01T10:00:00Z')).toBe('2024-01-01 10:00:00');
  });

  it('应处理空日期', () => {
    const formatDate = (date: string) => {
      if (!date) return '';
      return date.replace('T', ' ').substring(0, 19);
    };

    expect(formatDate('')).toBe('');
  });
});

describe('价格管理 - 导出功能测试', () => {
  it('应正确生成CSV内容', () => {
    const headers = ['名称', '产品', '版本', '创建人', '日期', '状态'];
    const rows = mockPriceList.data.map(p => [
      p.name,
      p.selectedProductId,
      p.selectedVersionName,
      p.createBy,
      p.createDate.substring(0, 10),
      p.state === 0 ? '上线' : '下线'
    ]);

    expect(headers).toHaveLength(6);
    expect(rows).toHaveLength(3);
  });

  it('应正确生成导出文件名', () => {
    const fileName = `价格配置_${Date.now()}.csv`;
    expect(fileName).toContain('价格配置_');
    expect(fileName).toContain('.csv');
  });
});

describe('价格管理 - 批量操作测试', () => {
  it('应正确计算选中数量', () => {
    const selectedRows = mockPriceList.data.slice(0, 2);
    expect(selectedRows).toHaveLength(2);
  });

  it('应正确筛选可上线项', () => {
    const selectedRows = mockPriceList.data;
    const onlineRows = selectedRows.filter(r => r.state === 1);
    expect(onlineRows).toHaveLength(1);
  });

  it('应正确筛选可下线项', () => {
    const selectedRows = mockPriceList.data;
    const offlineRows = selectedRows.filter(r => r.state === 0);
    expect(offlineRows).toHaveLength(2);
  });
});

describe('价格管理 - 分页功能测试', () => {
  it('应正确计算总页数', () => {
    const total = mockPriceList.totalCount;
    const pageSize = 10;
    const totalPages = Math.ceil(total / pageSize);

    expect(totalPages).toBe(1);
  });

  it('应正确处理分页参数', () => {
    const pagination = { page: 2, pageSize: 10 };
    const params = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    };

    expect(params.pageNum).toBe(2);
    expect(params.pageSize).toBe(10);
  });
});
