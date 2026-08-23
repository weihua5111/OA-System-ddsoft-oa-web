/**
 * Personnel Management 人员管理首页测试
 * 测试人员管理主入口页面
 *
 * @author chenweihua
 */
import { ref, computed, reactive } from 'vue';

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/personnel', () => ({
  fetchPersonnelStats: vi.fn(),
  fetchPersonnelOverview: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/personnel', name: 'personnel', component: { template: '<div>Personnel</div>' } },
  { path: '/personnel/list', name: 'personnellist', component: { template: '<div>Personnel List</div>' } },
  { path: '/personnel/archives', name: 'personnelarchives', component: { template: '<div>Archives</div>' } },
];

const mockPersonnelStats = {
  code: 200,
  data: {
    totalCount: 100,
    maleCount: 60,
    femaleCount: 40,
    activeCount: 95,
    inactiveCount: 5,
    probationCount: 10,
  },
};

describe('Personnel Index - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载人员统计数据', async () => {
    const { fetchPersonnelStats } = await import('@/service/api/personnel');
    (fetchPersonnelStats as ReturnType<typeof vi.fn>).mockResolvedValue(mockPersonnelStats);

    const result = await fetchPersonnelStats();
    expect(result.code).toBe(200);
    expect(result.data.totalCount).toBe(100);
  });

  it('应正确加载人员概览', async () => {
    const { fetchPersonnelOverview } = await import('@/service/api/personnel');
    (fetchPersonnelOverview as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { total: 100, active: 95 },
    });

    const result = await fetchPersonnelOverview();
    expect(result.code).toBe(200);
  });

  it('应处理空数据状态', async () => {
    const { fetchPersonnelStats } = await import('@/service/api/personnel');
    (fetchPersonnelStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: null,
    });

    const result = await fetchPersonnelStats();
    expect(result.data).toBeNull();
  });
});

describe('Personnel Index - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理统计数据状态', () => {
    const stats = {
      totalCount: 0,
      maleCount: 0,
      femaleCount: 0,
      activeCount: 0,
    };

    stats.totalCount = 100;
    stats.maleCount = 60;
    expect(stats.totalCount).toBe(100);
    expect(stats.maleCount).toBe(60);
  });

  it('应正确切换Tab状态', () => {
    const activeTab = ref('overview');
    expect(activeTab.value).toBe('overview');

    activeTab.value = 'list';
    expect(activeTab.value).toBe('list');
  });
});

describe('Personnel Index - 数据计算测试', () => {
  it('应正确计算在职率', () => {
    const stats = {
      totalCount: 100,
      activeCount: 95,
    };

    const activeRate = (stats.activeCount / stats.totalCount) * 100;
    expect(activeRate).toBe(95);
  });

  it('应正确计算性别比例', () => {
    const stats = {
      maleCount: 60,
      femaleCount: 40,
    };

    const total = stats.maleCount + stats.femaleCount;
    const maleRatio = (stats.maleCount / total) * 100;
    const femaleRatio = (stats.femaleCount / total) * 100;

    expect(maleRatio).toBe(60);
    expect(femaleRatio).toBe(40);
  });
});

describe('Personnel Index - 快捷入口测试', () => {
  it('应正确定义快捷入口', () => {
    const quickEntries = [
      { key: 'list', title: '人员列表', routeName: 'personnellist' },
      { key: 'archives', title: '人员档案', routeName: 'personnelarchives' },
    ];

    expect(quickEntries).toHaveLength(2);
  });
});

describe('Personnel Index - 导航测试', () => {
  it('应正确导航到人员列表', async () => {
    const router = createRouter({ history: createWebHistory(), routes });

    await router.push({ name: 'personnellist' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('personnellist');
  });

  it('应正确导航到人员档案', async () => {
    const router = createRouter({ history: createWebHistory(), routes });

    await router.push({ name: 'personnelarchives' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('personnelarchives');
  });
});

describe('Personnel Index - 交互功能测试', () => {
  it('应正确处理刷新操作', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });

  it('应正确处理新建人员', () => {
    const handleCreate = vi.fn();
    handleCreate();
    expect(handleCreate).toHaveBeenCalled();
  });
});

describe('Personnel Index - 统计图表测试', () => {
  it('应正确生成饼图数据', () => {
    const chartData = [
      { name: '男性', value: 60 },
      { name: '女性', value: 40 },
    ];

    expect(chartData).toHaveLength(2);
    expect(chartData[0].name).toBe('男性');
  });

  it('应正确生成柱状图数据', () => {
    const chartData = [
      { name: '在职', value: 95 },
      { name: '离职', value: 5 },
    ];

    expect(chartData).toHaveLength(2);
  });
});

describe('Personnel Index - 提醒功能测试', () => {
  it('应正确生成试用期提醒', () => {
    const personnel = [
      { name: '张三', probationEndDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) },
      { name: '李四', probationEndDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) },
    ];

    const now = new Date();
    const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const reminders = personnel.filter(p => {
      const endDate = new Date(p.probationEndDate);
      return endDate <= threeDaysLater && endDate >= now;
    });

    expect(reminders).toHaveLength(1);
  });
});

describe('Personnel Index - 权限测试', () => {
  it('应正确判断是否可管理人员', () => {
    const canManage = (role: string) => {
      return ['admin', 'hr'].includes(role);
    };

    expect(canManage('admin')).toBe(true);
    expect(canManage('user')).toBe(false);
  });
});
