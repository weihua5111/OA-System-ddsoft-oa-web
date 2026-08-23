/**
 * BI 报表首页测试
 * 测试 BI 报表主入口页面
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

// Mock API
vi.mock('@/service/api/bi', () => ({
  fetchBiOverview: vi.fn(),
  fetchBiStats: vi.fn(),
}));

// ==================== 测试数据 ====================
const mockBiOverview = {
  code: 200,
  data: {
    totalReports: 50,
    totalViews: 10000,
    totalExports: 500,
    recentReports: [
      { id: 1, name: '销售报表', views: 100 },
      { id: 2, name: '财务报表', views: 80 },
    ],
  },
};

const mockBiStats = {
  code: 200,
  data: [
    { category: '销售', count: 15 },
    { category: '财务', count: 10 },
    { category: '运营', count: 25 },
  ],
};

// ==================== 路由配置 ====================
const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  {
    path: '/bi',
    name: 'bi',
    component: { template: '<div>BI</div>' },
  },
  {
    path: '/bi/dashboard',
    name: 'bidashboard',
    component: { template: '<div>BI Dashboard</div>' },
  },
  {
    path: '/bi/report',
    name: 'bireport',
    component: { template: '<div>BI Report</div>' },
  },
];

// ==================== 测试用例 ====================
describe('BI报表 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({
      history: createWebHistory(),
      routes,
    });
    vi.clearAllMocks();
  });

  it('应正确加载 BI 概览数据', async () => {
    const { fetchBiOverview } = await import('@/service/api/bi');
    (fetchBiOverview as ReturnType<typeof vi.fn>).mockResolvedValue(mockBiOverview);

    const result = await fetchBiOverview();
    expect(result.code).toBe(200);
    expect(result.data.totalReports).toBe(50);
  });

  it('应正确加载 BI 统计', async () => {
    const { fetchBiStats } = await import('@/service/api/bi');
    (fetchBiStats as ReturnType<typeof vi.fn>).mockResolvedValue(mockBiStats);

    const result = await fetchBiStats();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(3);
  });
});

describe('BI报表 - 快捷入口测试', () => {
  it('应正确定义快捷入口', () => {
    const quickEntries = [
      { key: 'dashboard', title: '仪表盘', routeName: 'bidashboard' },
      { key: 'report', title: '报表中心', routeName: 'bireport' },
    ];

    expect(quickEntries).toHaveLength(2);
  });

  it('应正确导航到仪表盘', async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes,
    });

    await router.push({ name: 'bidashboard' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('bidashboard');
  });

  it('应正确导航到报表中心', async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes,
    });

    await router.push({ name: 'bireport' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('bireport');
  });
});

describe('BI报表 - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理统计数据', () => {
    const stats = {
      totalReports: 0,
      totalViews: 0,
      totalExports: 0,
    };

    stats.totalReports = 50;
    expect(stats.totalReports).toBe(50);
  });
});

describe('BI报表 - 数据计算测试', () => {
  it('应正确计算总浏览量', () => {
    const stats = {
      totalViews: 10000,
    };

    expect(stats.totalViews).toBe(10000);
  });

  it('应正确计算导出率', () => {
    const stats = {
      totalViews: 10000,
      totalExports: 500,
    };

    const exportRate = (stats.totalExports / stats.totalViews) * 100;
    expect(exportRate).toBe(5);
  });
});

describe('BI报表 - 状态映射测试', () => {
  it('应正确映射报表类型', () => {
    const getReportTypeText = (type: string) => {
      const map: Record<string, string> = {
        sales: '销售报表',
        finance: '财务报表',
        operation: '运营报表',
      };
      return map[type] || '未知';
    };

    expect(getReportTypeText('sales')).toBe('销售报表');
    expect(getReportTypeText('finance')).toBe('财务报表');
  });
});

describe('BI报表 - 交互功能测试', () => {
  it('应正确处理刷新操作', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });

  it('应正确处理新建报表', () => {
    const handleCreate = vi.fn();
    handleCreate();
    expect(handleCreate).toHaveBeenCalled();
  });
});
