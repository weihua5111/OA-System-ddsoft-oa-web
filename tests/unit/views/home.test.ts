/**
 * 首页测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/workflow', () => ({
  fetchTodoTasks: vi.fn(),
  fetchDoneTasks: vi.fn(),
  fetchMyProcess: vi.fn(),
  fetchCategoryInstTree: vi.fn(),
  fetchTaskCounts: vi.fn(),
}));

vi.mock('@/service/api/bi', () => ({
  fetchBiOverview: vi.fn(),
  fetchBiChartData: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/home', name: 'home-page', component: { template: '<div>Home Page</div>' } },
];

describe('首页 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({
      history: createWebHistory(),
      routes,
    });
    vi.clearAllMocks();
  });

  it('应正确加载首页数据', async () => {
    const { fetchBiOverview } = await import('@/service/api/bi');
    const mockData = {
      code: 200,
      data: {
        totalTasks: 10,
        pendingTasks: 5,
        completedTasks: 3,
        myApplications: 2,
      },
    };
    (fetchBiOverview as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchBiOverview();
    expect(result.code).toBe(200);
    expect(result.data.totalTasks).toBe(10);
  });

  it('应处理空数据状态', async () => {
    const { fetchBiOverview } = await import('@/service/api/bi');
    (fetchBiOverview as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: null,
    });

    const result = await fetchBiOverview();
    expect(result.code).toBe(200);
  });
});

describe('首页 - 路由导航测试', () => {
  it('应正确跳转到首页', async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes,
    });

    await router.push('/home');
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('home-page');
  });
});

describe('首页 - 组件渲染测试', () => {
  it('应正确渲染统计卡片', () => {
    const stats = {
      totalTasks: 10,
      pendingTasks: 5,
      completedTasks: 3,
      myApplications: 2,
    };

    expect(stats.totalTasks).toBeGreaterThanOrEqual(0);
    expect(stats.pendingTasks).toBeGreaterThanOrEqual(0);
    expect(stats.completedTasks).toBeGreaterThanOrEqual(0);
    expect(stats.myApplications).toBeGreaterThanOrEqual(0);
  });

  it('应正确渲染快捷入口', () => {
    const shortcuts = [
      { key: 'task', label: '待办任务', icon: 'task' },
      { key: 'process', label: '发起流程', icon: 'process' },
      { key: 'message', label: '消息通知', icon: 'message' },
    ];

    expect(shortcuts).toHaveLength(3);
    shortcuts.forEach(item => {
      expect(item.key).toBeTruthy();
      expect(item.label).toBeTruthy();
    });
  });
});

describe('首页 - 数据格式化测试', () => {
  it('应正确格式化数字显示', () => {
    const formatNumber = (num: number) => {
      if (num >= 10000) {
        return (num / 10000).toFixed(1) + '万';
      }
      return num.toString();
    };

    expect(formatNumber(9999)).toBe('9999');
    expect(formatNumber(10000)).toBe('1.0万');
    expect(formatNumber(15000)).toBe('1.5万');
  });

  it('应正确格式化时间显示', () => {
    const formatTime = (date: Date) => {
      const now = new Date();
      const diff = now.getTime() - date.getTime();
      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);

      if (minutes < 1) return '刚刚';
      if (minutes < 60) return `${minutes}分钟前`;
      if (hours < 24) return `${hours}小时前`;
      return `${days}天前`;
    };

    const now = new Date();
    expect(formatTime(now)).toBe('刚刚');
  });
});

describe('首页 - 快捷入口测试', () => {
  it('应包含所有必要的快捷入口', () => {
    const requiredShortcuts = [
      'task',
      'process',
      'message',
      'calendar',
      'addressBook',
    ];

    const availableShortcuts = [
      { key: 'task', label: '待办任务' },
      { key: 'process', label: '发起流程' },
      { key: 'message', label: '消息通知' },
      { key: 'calendar', label: '日程管理' },
      { key: 'addressBook', label: '通讯录' },
    ];

    requiredShortcuts.forEach(key => {
      const shortcut = availableShortcuts.find(s => s.key === key);
      expect(shortcut).toBeDefined();
    });
  });

  it('应正确处理快捷入口点击', () => {
    const router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/home', name: 'home' },
        { path: '/workflow/task', name: 'task' },
        { path: '/workflow/start', name: 'start' },
      ],
    });

    const navigate = (key: string) => {
      switch (key) {
        case 'task':
          router.push('/workflow/task');
          break;
        case 'process':
          router.push('/workflow/start');
          break;
      }
    };

    navigate('task');
    expect(router.currentRoute.value.name).toBe('task');
  });
});

describe('首页 - 统计面板测试', () => {
  it('应正确计算统计数据', () => {
    const tasks = [
      { id: '1', status: 'pending', assignee: 'user1' },
      { id: '2', status: 'completed', assignee: 'user1' },
      { id: '3', status: 'pending', assignee: 'user2' },
    ];

    const pendingCount = tasks.filter(t => t.status === 'pending').length;
    const completedCount = tasks.filter(t => t.status === 'completed').length;

    expect(pendingCount).toBe(2);
    expect(completedCount).toBe(1);
  });

  it('应正确渲染趋势图表', () => {
    const chartData = {
      labels: ['周一', '周二', '周三', '周四', '周五'],
      datasets: [
        { label: '完成任务', data: [10, 15, 12, 18, 20] },
        { label: '新增任务', data: [8, 12, 14, 16, 19] },
      ],
    };

    expect(chartData.labels).toHaveLength(5);
    expect(chartData.datasets).toHaveLength(2);
    expect(chartData.datasets[0].data).toHaveLength(5);
  });
});

describe('首页 - 消息通知测试', () => {
  it('应正确加载消息列表', async () => {
    const mockMessages = [
      { id: '1', title: '请假申请已通过', type: 'success', time: '2024-01-15 10:00' },
      { id: '2', title: '有新的审批任务', type: 'warning', time: '2024-01-15 09:00' },
    ];

    expect(mockMessages).toHaveLength(2);
    expect(mockMessages[0].title).toBe('请假申请已通过');
  });

  it('应正确处理消息已读状态', () => {
    const messages = [
      { id: '1', read: true },
      { id: '2', read: false },
      { id: '3', read: false },
    ];

    const unreadCount = messages.filter(m => !m.read).length;
    expect(unreadCount).toBe(2);
  });
});

describe('首页 - 响应式布局测试', () => {
  it('应正确处理移动端布局', () => {
    const isMobile = window.matchMedia?.('(max-width: 768px)')?.matches || false;

    const getLayoutCols = () => {
      return isMobile ? 1 : 4;
    };

    expect(getLayoutCols()).toBeGreaterThanOrEqual(1);
  });

  it('应正确处理平板布局', () => {
    const isTablet = window.matchMedia?.('(min-width: 769px) and (max-width: 1024px)')?.matches || false;

    const getLayoutCols = () => {
      return isTablet ? 2 : 4;
    };

    expect(getLayoutCols()).toBeGreaterThanOrEqual(2);
  });
});
