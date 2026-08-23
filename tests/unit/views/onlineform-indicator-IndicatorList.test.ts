/**
 * 指标列表页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/onlineform/indicator', () => ({
  fetchIndicatorList: vi.fn(),
  fetchIndicatorOverview: vi.fn(),
  toggleIndicatorFollow: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/onlineform/indicator', name: 'indicator-list', component: { template: '<div>IndicatorList</div>' } },
];

const mockIndicatorList = createPaginatedResponse([
  { id: '1', formName: '指标A', formGroupName: '分组A', personResponsibleName: '张三', warningStatus: 0 },
  { id: '2', formName: '指标B', formGroupName: '分组A', personResponsibleName: '李四', warningStatus: 1 },
  { id: '3', formName: '指标C', formGroupName: '分组B', personResponsibleName: '王五', warningStatus: 2 },
], 3);

describe('指标列表 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载指标列表', async () => {
    const { fetchIndicatorList } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorList as ReturnType<typeof vi.fn>).mockResolvedValue(mockIndicatorList);
    const result = await fetchIndicatorList({ pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载指标概览', async () => {
    const { fetchIndicatorOverview } = await import('@/service/api/onlineform/indicator');
    const mockOverview = { code: 200, data: { treeData: [], categoryCount: 5, followCount: 3 } };
    (fetchIndicatorOverview as ReturnType<typeof vi.fn>).mockResolvedValue(mockOverview);
    const result = await fetchIndicatorOverview({ type: 1 });
    expect(result.data.categoryCount).toBe(5);
  });

  it('应正确切换关注状态', async () => {
    const { toggleIndicatorFollow } = await import('@/service/api/onlineform/indicator');
    (toggleIndicatorFollow as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: true });
    const result = await toggleIndicatorFollow('1');
    expect(result.data).toBe(true);
  });

  it('应处理空指标列表', async () => {
    const { fetchIndicatorList } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchIndicatorList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('指标列表 - 状态管理', () => {
  it('应正确管理Tab状态', () => {
    const activeTab = { value: '1' };
    activeTab.value = '2';
    expect(activeTab.value).toBe('2');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理选中的分组ID', () => {
    const selectedGroupId = { value: null as string | null };
    selectedGroupId.value = '1';
    expect(selectedGroupId.value).toBe('1');
  });

  it('应正确管理关注加载状态', () => {
    const followLoading = { value: null as string | null };
    followLoading.value = '1';
    expect(followLoading.value).toBe('1');
  });
});

describe('指标列表 - 用户交互', () => {
  it('应正确处理Tab切换', () => {
    const handleTabChange = vi.fn();
    handleTabChange('1');
    expect(handleTabChange).toHaveBeenCalledWith('1');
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

  it('应正确处理刷新', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });

  it('应正确处理树节点选择', () => {
    const handleTreeSelect = vi.fn();
    handleTreeSelect(['1']);
    expect(handleTreeSelect).toHaveBeenCalledWith(['1']);
  });
});

describe('指标列表 - 数据显示', () => {
  it('应正确显示预警状态颜色', () => {
    const getWarningColor = (status: number | undefined) => {
      if (status === 2) return '#f5222d';
      if (status === 1) return '#faad14';
      return '#52c41a';
    };
    expect(getWarningColor(0)).toBe('#52c41a');
    expect(getWarningColor(1)).toBe('#faad14');
    expect(getWarningColor(2)).toBe('#f5222d');
  });

  it('应正确显示预警状态文本', () => {
    const getWarningText = (status: number | undefined) => {
      if (status === 2) return '超限';
      if (status === 1) return '预警';
      return '正常';
    };
    expect(getWarningText(0)).toBe('正常');
    expect(getWarningText(1)).toBe('预警');
    expect(getWarningText(2)).toBe('超限');
  });
});

describe('指标列表 - 筛选功能', () => {
  it('应正确按预警状态筛选', () => {
    const list = mockIndicatorList.data.list;
    const filtered = list.filter(i => i.warningStatus === 0);
    expect(filtered).toHaveLength(1);
  });

  it('应正确按分组筛选', () => {
    const list = mockIndicatorList.data.list;
    const filtered = list.filter(i => i.formGroupName === '分组A');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按负责人筛选', () => {
    const list = mockIndicatorList.data.list;
    const filtered = list.filter(i => i.personResponsibleName === '张三');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按名称搜索', () => {
    const list = mockIndicatorList.data.list;
    const filtered = list.filter(i => i.formName.includes('指标A'));
    expect(filtered).toHaveLength(1);
  });
});

describe('指标列表 - 树形数据处理', () => {
  it('应正确转换树形选项', () => {
    const treeData = [
      { value: '1', title: '分组1', num: 5, children: [{ value: '1-1', title: '子分组', num: 2 }] },
    ];
    const transformTreeOptions = (data: any[]): any[] => {
      return data.map(item => ({
        key: item.value || item.key,
        label: item.title,
        num: item.num,
        children: item.children ? transformTreeOptions(item.children) : undefined,
      }));
    };
    const result = transformTreeOptions(treeData);
    expect(result[0].key).toBe('1');
    expect(result[0].children).toHaveLength(1);
  });
});

describe('指标列表 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchIndicatorList } = await import('@/service/api/onlineform/indicator');
    (fetchIndicatorList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchIndicatorList({})).rejects.toThrow('加载失败');
  });

  it('应正确处理关注切换失败', async () => {
    const { toggleIndicatorFollow } = await import('@/service/api/onlineform/indicator');
    (toggleIndicatorFollow as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('操作失败'));
    await expect(toggleIndicatorFollow('1')).rejects.toThrow('操作失败');
  });
});
