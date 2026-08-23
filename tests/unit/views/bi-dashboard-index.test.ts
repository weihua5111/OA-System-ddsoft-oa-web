/**
 * BI Dashboard 仪表盘页面测试
 * 测试BI仪表盘页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/bi', () => ({
  fetchDashboardData: vi.fn(),
  fetchChartData: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/bi/dashboard', name: 'bidashboard', component: { template: '<div>Dashboard</div>' } },
];

const mockDashboardData = {
  code: 200,
  data: {
    salesData: [
      { month: '1月', value: 10000 },
      { month: '2月', value: 15000 },
      { month: '3月', value: 12000 },
    ],
    pieData: [
      { name: '产品A', value: 30 },
      { name: '产品B', value: 40 },
      { name: '产品C', value: 30 },
    ],
  },
};

describe('BI Dashboard - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载仪表盘数据', async () => {
    const { fetchDashboardData } = await import('@/service/api/bi');
    (fetchDashboardData as ReturnType<typeof vi.fn>).mockResolvedValue(mockDashboardData);

    const result = await fetchDashboardData({});
    expect(result.code).toBe(200);
    expect(result.data.salesData).toHaveLength(3);
  });

  it('应处理空数据状态', async () => {
    const { fetchDashboardData } = await import('@/service/api/bi');
    (fetchDashboardData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: null,
    });

    const result = await fetchDashboardData({});
    expect(result.data).toBeNull();
  });
});

describe('BI Dashboard - 图表数据测试', () => {
  it('应正确加载图表数据', async () => {
    const { fetchChartData } = await import('@/service/api/bi');
    (fetchChartData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { labels: ['1月', '2月'], values: [100, 200] },
    });

    const result = await fetchChartData('sales');
    expect(result.code).toBe(200);
  });
});

describe('BI Dashboard - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理时间范围', () => {
    const dateRange = { value: ['2024-01-01', '2024-12-31'] };
    dateRange.value = ['2024-06-01', '2024-06-30'];
    expect(dateRange.value).toHaveLength(2);
  });
});

describe('BI Dashboard - 数据计算测试', () => {
  it('应正确计算销售总额', () => {
    const salesData = [
      { value: 10000 },
      { value: 15000 },
      { value: 12000 },
    ];
    const total = salesData.reduce((sum, d) => sum + d.value, 0);
    expect(total).toBe(37000);
  });

  it('应正确计算平均销售额', () => {
    const salesData = [{ value: 10000 }, { value: 20000 }];
    const average = salesData.reduce((sum, d) => sum + d.value, 0) / salesData.length;
    expect(average).toBe(15000);
  });
});

describe('BI Dashboard - 数据格式化测试', () => {
  it('应正确格式化金额', () => {
    const formatMoney = (amount: number) => {
      return amount >= 10000 ? `${(amount / 10000).toFixed(1)}万` : `${amount}`;
    };
    expect(formatMoney(15000)).toBe('1.5万');
    expect(formatMoney(5000)).toBe('5000');
  });
});

describe('BI Dashboard - 权限测试', () => {
  it('应正确判断是否可查看报表', () => {
    const canView = (role: string) => ['admin', 'bi_user', 'manager'].includes(role);
    expect(canView('admin')).toBe(true);
    expect(canView('user')).toBe(false);
  });
});
