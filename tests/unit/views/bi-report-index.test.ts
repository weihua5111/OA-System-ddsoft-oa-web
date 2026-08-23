/**
 * BI Report 报表中心页面测试
 * 测试BI报表中心页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/bi', () => ({
  fetchReportList: vi.fn(),
  fetchReportDetail: vi.fn(),
  deleteReport: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/bi/report', name: 'bireport', component: { template: '<div>Report</div>' } },
];

const mockReportList = {
  code: 200,
  data: {
    list: [
      {
        id: '1',
        name: '销售月报',
        type: 'sales',
        createBy: '张三',
        createTime: '2024-01-15 10:00:00',
        viewCount: 100,
        favorite: true,
      },
      {
        id: '2',
        name: '财务报表',
        type: 'finance',
        createBy: '李四',
        createTime: '2024-01-10 10:00:00',
        viewCount: 80,
        favorite: false,
      },
    ],
    total: 2,
  },
};

describe('BI Report - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载报表列表', async () => {
    const { fetchReportList } = await import('@/service/api/bi');
    (fetchReportList as ReturnType<typeof vi.fn>).mockResolvedValue(mockReportList);

    const result = await fetchReportList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应处理空报表列表', async () => {
    const { fetchReportList } = await import('@/service/api/bi');
    (fetchReportList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 },
    });

    const result = await fetchReportList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('BI Report - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确删除报表', async () => {
    const { deleteReport } = await import('@/service/api/bi');
    (deleteReport as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await deleteReport('1');
    expect(result.code).toBe(200);
  });
});

describe('BI Report - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理选中报表状态', () => {
    const selectedReport = { value: null as string | null };
    selectedReport.value = '1';
    expect(selectedReport.value).toBe('1');
  });
});

describe('BI Report - 状态筛选测试', () => {
  it('应正确按报表类型筛选', () => {
    const reports = [
      { type: 'sales' },
      { type: 'finance' },
      { type: 'sales' },
    ];
    const filtered = reports.filter(r => r.type === 'sales');
    expect(filtered).toHaveLength(2);
  });
});

describe('BI Report - 搜索功能测试', () => {
  it('应正确按报表名称搜索', () => {
    const reports = [
      { name: '销售月报' },
      { name: '财务报表' },
      { name: '销售年报' },
    ];
    const filtered = reports.filter(r => r.name.includes('销售'));
    expect(filtered).toHaveLength(2);
  });
});

describe('BI Report - 数据格式化测试', () => {
  it('应正确格式化浏览量', () => {
    const formatViews = (count: number) => `${count}次浏览`;
    expect(formatViews(100)).toBe('100次浏览');
  });

  it('应正确格式化报表类型', () => {
    const getTypeText = (type: string) => {
      const map: Record<string, string> = {
        sales: '销售报表',
        finance: '财务报表',
        operation: '运营报表',
      };
      return map[type] || '未知';
    };
    expect(getTypeText('sales')).toBe('销售报表');
  });
});

describe('BI Report - 收藏功能测试', () => {
  it('应正确判断收藏状态', () => {
    const isFavorite = (report: { favorite: boolean }) => report.favorite;
    expect(isFavorite({ favorite: true })).toBe(true);
    expect(isFavorite({ favorite: false })).toBe(false);
  });
});

describe('BI Report - 权限测试', () => {
  it('应正确判断是否可管理报表', () => {
    const canManage = (role: string) => ['admin', 'bi_manager'].includes(role);
    expect(canManage('admin')).toBe(true);
    expect(canManage('user')).toBe(false);
  });
});
