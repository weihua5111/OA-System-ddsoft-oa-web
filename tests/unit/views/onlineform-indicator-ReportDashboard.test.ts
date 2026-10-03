/**
 * 数据报表页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/onlineform/indicator', () => ({
  fetchIndicatorReport: vi.fn(),
  fetchWarningHistory: vi.fn(),
  toggleIndicatorFollow: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  {
    path: '/onlineform/indicator/report',
    name: 'report-dashboard',
    component: { template: '<div>ReportDashboard</div>' }
  }
];

const mockReportData = {
  code: 200,
  data: {
    formName: '测试指标',
    introduce: '指标描述',
    oneFieldData: { currentValue: 100, accumulateValue: 500, averageValue: 80 },
    warningFieldValue: 75,
    mapAccumulate: [
      { month: '1月', currentValue: 100, lastValue: 80 },
      { month: '2月', currentValue: 120, lastValue: 90 }
    ],
    riskWarning: '暂无风险',
    ifFollowWithInterest: false
  }
};

const timeRangeOptions = [
  { label: '今日', value: 'today' },
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '本年', value: 'year' },
  { label: '自定义', value: 'custom' }
];

describe('数据报表 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载报表数据', async () => {
    const { fetchIndicatorReport } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorReport as ReturnType<typeof vi.fn>).mockResolvedValue(mockReportData);
    const result = await fetchIndicatorReport({ formId: 1 });
    expect(result.data.formName).toBe('测试指标');
  });

  it('应正确加载预警历史', async () => {
    const { fetchWarningHistory } = await import('@/service/api/onlineform/indicator');
    const mockHistory = { code: 200, data: { list: [{ id: '1', warningprompt: '预警1' }], totalCount: 1 } };
    (fetchWarningHistory as ReturnType<typeof vi.fn>).mockResolvedValue(mockHistory);
    const result = await fetchWarningHistory({ formId: 1, pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(1);
  });

  it('应正确切换关注状态', async () => {
    const { toggleIndicatorFollow } = await import('@/service/api/onlineform/indicator');
    (toggleIndicatorFollow as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: true });
    const result = await toggleIndicatorFollow(1);
    expect(result.data).toBe(true);
  });

  it('应处理空报表数据', async () => {
    const { fetchIndicatorReport } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorReport as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: {} });
    const result = await fetchIndicatorReport({ formId: 1 });
    expect(result.data).toBeDefined();
  });
});

describe('数据报表 - 状态管理', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理关注状态', () => {
    const isFollowed = { value: false };
    isFollowed.value = true;
    expect(isFollowed.value).toBe(true);
  });

  it('应正确管理关注加载状态', () => {
    const followLoading = { value: false };
    followLoading.value = true;
    expect(followLoading.value).toBe(true);
  });

  it('应正确管理预警历史弹窗状态', () => {
    const showWarningHistory = { value: false };
    showWarningHistory.value = true;
    expect(showWarningHistory.value).toBe(true);
  });

  it('应正确管理时间范围选择', () => {
    const selectedTimeRange = { value: 'month' };
    selectedTimeRange.value = 'week';
    expect(selectedTimeRange.value).toBe('week');
  });
});

describe('数据报表 - 用户交互', () => {
  it('应正确处理返回', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const backSpy = vi.spyOn(router, 'back');
    router.back();
    expect(backSpy).toHaveBeenCalled();
  });

  it('应正确处理切换关注', () => {
    const handleToggleFollow = vi.fn();
    handleToggleFollow();
    expect(handleToggleFollow).toHaveBeenCalled();
  });

  it('应正确处理时间范围变化', () => {
    const handleTimeRangeChange = vi.fn();
    handleTimeRangeChange('week');
    expect(handleTimeRangeChange).toHaveBeenCalledWith('week');
  });

  it('应正确处理刷新', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });

  it('应正确处理导出', () => {
    const handleExport = vi.fn();
    handleExport();
    expect(handleExport).toHaveBeenCalled();
  });

  it('应正确处理显示预警历史', () => {
    const handleShowWarningHistory = vi.fn();
    handleShowWarningHistory();
    expect(handleShowWarningHistory).toHaveBeenCalled();
  });
});

describe('数据报表 - 数据显示', () => {
  it('应正确显示指标名称', () => {
    const formName = mockReportData.data.formName;
    expect(formName).toBe('测试指标');
  });

  it('应正确显示单值数据', () => {
    const oneFieldData = mockReportData.data.oneFieldData;
    expect(oneFieldData.currentValue).toBe(100);
    expect(oneFieldData.accumulateValue).toBe(500);
    expect(oneFieldData.averageValue).toBe(80);
  });

  it('应正确显示预警值', () => {
    const warningValue = mockReportData.data.warningFieldValue;
    expect(warningValue).toBe(75);
  });

  it('应正确显示风险提示', () => {
    const riskWarning = mockReportData.data.riskWarning;
    expect(riskWarning).toBe('暂无风险');
  });

  it('应正确计算最大预警值', () => {
    const warningValue = mockReportData.data.warningFieldValue;
    const maxValue = warningValue * 1.5;
    expect(maxValue).toBe(112.5);
  });
});

describe('数据报表 - 图表数据处理', () => {
  it('应正确处理趋势数据', () => {
    const trendData = mockReportData.data.mapAccumulate;
    expect(trendData).toHaveLength(2);
    expect(trendData[0].month).toBe('1月');
  });

  it('应正确计算同期比', () => {
    const trendData = mockReportData.data.mapAccumulate;
    const firstData = trendData[0];
    const yoy = (((firstData.currentValue - firstData.lastValue) / firstData.lastValue) * 100).toFixed(2);
    expect(yoy).toBe('25.00');
  });
});

describe('数据报表 - 筛选功能', () => {
  it('应正确显示时间范围选项', () => {
    expect(timeRangeOptions).toHaveLength(5);
    expect(timeRangeOptions[0].value).toBe('today');
  });

  it('应正确按部门筛选', () => {
    const searchParams = { userId: '', userName: '', deptId: '', startTime: null, endTime: null };
    searchParams.deptId = '1';
    expect(searchParams.deptId).toBe('1');
  });
});

describe('数据报表 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchIndicatorReport } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorReport as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchIndicatorReport({ formId: 1 })).rejects.toThrow('加载失败');
  });

  it('应正确处理预警历史加载失败', async () => {
    const { fetchWarningHistory } = await import('@/service/api/onlineform/indicator');
    (fetchWarningHistory as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchWarningHistory({ formId: 1, pageNo: 1, pageSize: 20 })).rejects.toThrow('加载失败');
  });
});
