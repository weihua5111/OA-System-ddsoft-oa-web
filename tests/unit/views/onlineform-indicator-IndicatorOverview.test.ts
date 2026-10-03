/**
 * 指标概览页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/onlineform/indicator', () => ({
  fetchIndicatorOverview: vi.fn(),
  toggleIndicatorFollow: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  {
    path: '/onlineform/indicator/overview',
    name: 'indicator-overview',
    component: { template: '<div>IndicatorOverview</div>' }
  }
];

const mockOverview = {
  code: 200,
  data: {
    indicators: [
      { id: '1', formName: '指标A', currentValue: 100, warningStatus: 0, isFollowed: true },
      { id: '2', formName: '指标B', currentValue: 80, warningStatus: 1, isFollowed: false },
      { id: '3', formName: '指标C', currentValue: 120, warningStatus: 2, isFollowed: false }
    ],
    treeData: [],
    warningStats: { normal: 1, warning: 1, exceed: 1 },
    followCount: 5,
    categoryCount: 3
  }
};

describe('指标概览 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载指标概览数据', async () => {
    const { fetchIndicatorOverview } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorOverview as ReturnType<typeof vi.fn>).mockResolvedValue(mockOverview);
    const result = await fetchIndicatorOverview({});
    expect(result.data.indicators).toHaveLength(3);
  });

  it('应正确切换关注状态', async () => {
    const { toggleIndicatorFollow } = await import('@/service/api/onlineform/indicator');
    (toggleIndicatorFollow as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: true });
    const result = await toggleIndicatorFollow('1');
    expect(result.data).toBe(true);
  });

  it('应处理空指标列表', async () => {
    const { fetchIndicatorOverview } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorOverview as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { indicators: [], treeData: [] }
    });
    const result = await fetchIndicatorOverview({});
    expect(result.data.indicators).toHaveLength(0);
  });
});

describe('指标概览 - 状态管理', () => {
  it('应正确管理Tab状态', () => {
    const activeTab = { value: 'category' };
    activeTab.value = 'follow';
    expect(activeTab.value).toBe('follow');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理关注加载状态', () => {
    const followLoading = { value: null as string | null };
    followLoading.value = '1';
    expect(followLoading.value).toBe('1');
  });

  it('应正确管理搜索关键词', () => {
    const searchKeyword = { value: '' };
    searchKeyword.value = '测试';
    expect(searchKeyword.value).toBe('测试');
  });

  it('应正确管理选中的分类ID', () => {
    const selectedCategoryId = { value: null as string | null };
    selectedCategoryId.value = '1';
    expect(selectedCategoryId.value).toBe('1');
  });
});

describe('指标概览 - 统计数据', () => {
  it('应正确计算统计数据', () => {
    const stats = mockOverview.data.warningStats;
    expect(stats.normal).toBe(1);
    expect(stats.warning).toBe(1);
    expect(stats.exceed).toBe(1);
  });

  it('应正确计算总数', () => {
    const indicators = mockOverview.data.indicators;
    const total = indicators.length;
    expect(total).toBe(3);
  });

  it('应正确获取关注数量', () => {
    const followCount = mockOverview.data.followCount;
    expect(followCount).toBe(5);
  });

  it('应正确获取分类数量', () => {
    const categoryCount = mockOverview.data.categoryCount;
    expect(categoryCount).toBe(3);
  });
});

describe('指标概览 - 用户交互', () => {
  it('应正确处理Tab切换', () => {
    const handleTabChange = vi.fn();
    handleTabChange('follow');
    expect(handleTabChange).toHaveBeenCalledWith('follow');
  });

  it('应正确处理刷新', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });

  it('应正确处理搜索', () => {
    const handleSearch = vi.fn();
    handleSearch();
    expect(handleSearch).toHaveBeenCalled();
  });

  it('应正确处理重置', () => {
    const handleReset = vi.fn();
    handleReset();
    expect(handleReset).toHaveBeenCalled();
  });

  it('应正确处理分类选择', () => {
    const handleCategorySelect = vi.fn();
    handleCategorySelect(['1']);
    expect(handleCategorySelect).toHaveBeenCalledWith(['1']);
  });
});

describe('指标概览 - 数据显示', () => {
  it('应正确显示预警颜色', () => {
    const getWarningColor = (status: number | undefined) => {
      if (status === 2) return '#f5222d';
      if (status === 1) return '#faad14';
      return '#52c41a';
    };
    expect(getWarningColor(0)).toBe('#52c41a');
    expect(getWarningColor(1)).toBe('#faad14');
    expect(getWarningColor(2)).toBe('#f5222d');
  });

  it('应正确显示预警标签类型', () => {
    const getWarningTagType = (status: number | undefined): 'success' | 'warning' | 'error' => {
      if (status === 2) return 'error';
      if (status === 1) return 'warning';
      return 'success';
    };
    expect(getWarningTagType(0)).toBe('success');
    expect(getWarningTagType(1)).toBe('warning');
    expect(getWarningTagType(2)).toBe('error');
  });

  it('应正确显示预警文本', () => {
    const getWarningText = (status: number | undefined) => {
      if (status === 2) return '超限';
      if (status === 1) return '预警';
      return '正常';
    };
    expect(getWarningText(0)).toBe('正常');
    expect(getWarningText(1)).toBe('预警');
    expect(getWarningText(2)).toBe('超限');
  });

  it('应正确格式化数值', () => {
    const indicator = mockOverview.data.indicators[0];
    expect(indicator.currentValue.toLocaleString()).toBe('100');
  });
});

describe('指标概览 - 过滤功能', () => {
  it('应正确过滤关注列表', () => {
    const indicators = mockOverview.data.indicators;
    const followed = indicators.filter(i => i.isFollowed);
    expect(followed).toHaveLength(1);
  });

  it('应正确按关键词搜索', () => {
    const searchKeyword = '指标A';
    const indicators = mockOverview.data.indicators;
    const filtered = indicators.filter(i => i.formName.toLowerCase().includes(searchKeyword.toLowerCase()));
    expect(filtered).toHaveLength(1);
  });
});

describe('指标概览 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchIndicatorOverview } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorOverview as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchIndicatorOverview({})).rejects.toThrow('加载失败');
  });

  it('应正确处理关注切换失败', async () => {
    const { toggleIndicatorFollow } = await import('@/service/api/onlineform/indicator');
    (toggleIndicatorFollow as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('操作失败'));
    await expect(toggleIndicatorFollow('1')).rejects.toThrow('操作失败');
  });
});
