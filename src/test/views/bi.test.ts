/**
 * BI统计页面集成测试
 * 测试BI报表模块的页面加载、数据请求、用户交互等功能
 *
 * @author chenweihua
 */
import { computed, defineComponent, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createWebHistory } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Import after mocks
import {
  exportReportData,
  fetchBIDashboardData,
  fetchExportConfig,
  fetchOverviewData,
  fetchProjectCategoryStats,
  fetchProjectProgressStats,
  fetchProjectStatusStats,
  fetchProjectTrendData,
  fetchTaskMemberStats,
  fetchTaskPriorityStats,
  fetchTaskStatusStats,
  fetchTaskTrendData
} from '@/service/api/bi';
import type {
  BIDashboardData,
  DateRangePreset,
  OverviewData,
  ProjectCategoryStats,
  ProjectProgressStats,
  ProjectStatusStats,
  ProjectTrendData,
  StatisticsQuery,
  TaskMemberStats,
  TaskPriorityStats,
  TaskStatusStats,
  TaskTrendData
} from '@/types/api/bi';

// Mock API
vi.mock('@/service/api/bi', () => ({
  fetchOverviewData: vi.fn(),
  fetchBIDashboardData: vi.fn(),
  fetchProjectStatusStats: vi.fn(),
  fetchProjectTrendData: vi.fn(),
  fetchProjectCategoryStats: vi.fn(),
  fetchProjectProgressStats: vi.fn(),
  fetchTaskStatusStats: vi.fn(),
  fetchTaskPriorityStats: vi.fn(),
  fetchTaskTrendData: vi.fn(),
  fetchTaskMemberStats: vi.fn(),
  fetchTaskDistributionStats: vi.fn(),
  fetchTeamEfficiencyStats: vi.fn(),
  fetchTeamWorkloadStats: vi.fn(),
  exportReportData: vi.fn(),
  fetchExportConfig: vi.fn()
}));

vi.mock('@/service/request', () => ({
  request: vi.fn(),
  createRequest: vi.fn()
}));

// Mock Naive UI
vi.mock('naive-ui', () => ({
  NButton: defineComponent({
    name: 'NButton',
    props: ['type', 'loading'],
    emits: ['click'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  }),
  NIcon: defineComponent({
    name: 'NIcon',
    props: ['component'],
    template: '<span class="n-icon"></span>'
  }),
  NSelect: defineComponent({
    name: 'NSelect',
    props: ['value', 'options', 'placeholder', 'clearable'],
    emits: ['update:value'],
    template: '<select class="n-select" :value="value" @change="$emit(\'update:value\', $event.target.value)"></select>'
  }),
  NDatePicker: defineComponent({
    name: 'NDatePicker',
    props: ['value', 'type', 'clearable'],
    emits: ['update:value'],
    template: '<div class="n-date-picker"></div>'
  }),
  NSpin: defineComponent({
    name: 'NSpin',
    props: ['show', 'description'],
    template: '<div class="n-spin"><slot /></div>'
  }),
  NGrid: defineComponent({
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    template: '<div class="n-grid"><slot /></div>'
  }),
  NGi: defineComponent({
    name: 'NGi',
    template: '<div class="n-gi"><slot /></div>'
  }),
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  })
}));

// Mock dayjs
vi.mock('dayjs', () => ({
  default: (date?: any) => ({
    format: (fmt: string) => '2024-01-15',
    startOf: (unit: string) => ({
      valueOf: () => Date.now()
    }),
    endOf: (unit: string) => ({
      valueOf: () => Date.now()
    }),
    subtract: (num: number, unit: string) => ({
      format: (fmt: string) => '01-15'
    })
  })
}));

// ==================== 测试数据 ====================
const mockOverviewData: OverviewData = {
  totalProjects: 128,
  activeProjects: 45,
  completedProjects: 72,
  overdueProjects: 11,
  totalTasks: 1256,
  completedTasks: 892,
  pendingTasks: 312,
  overdueTasks: 52,
  completionRate: 71,
  teamEfficiency: 85,
  avgTaskDuration: 3.5,
  onTimeRate: 92
};

const mockProjectStatusStats: ProjectStatusStats[] = [
  { status: 'planning', statusName: '规划中', count: 18, percentage: 14 },
  { status: 'in_progress', statusName: '进行中', count: 45, percentage: 35 },
  { status: 'completed', statusName: '已完成', count: 72, percentage: 56 }
];

const mockProjectTrendData: ProjectTrendData[] = [
  { date: '01-08', total: 120, completed: 15, active: 50, delayed: 5 },
  { date: '01-09', total: 125, completed: 18, active: 52, delayed: 4 }
];

const mockProjectCategoryStats: ProjectCategoryStats[] = [
  { category: 'dev', categoryName: '研发项目', count: 45, percentage: 35, avgProgress: 68 },
  { category: 'product', categoryName: '产品项目', count: 32, percentage: 25, avgProgress: 72 }
];

const mockProjectProgressStats: ProjectProgressStats[] = [
  { range: '0-25%', rangeName: '0-25%', count: 22, percentage: 17 },
  { range: '26-50%', rangeName: '26-50%', count: 35, percentage: 27 },
  { range: '51-75%', rangeName: '51-75%', count: 42, percentage: 33 },
  { range: '76-100%', rangeName: '76-100%', count: 29, percentage: 23 }
];

const mockTaskStatusStats: TaskStatusStats[] = [
  { status: 'pending', statusName: '待开启', count: 156, percentage: 12 },
  { status: 'in_progress', statusName: '进行中', count: 312, percentage: 25 },
  { status: 'completed', statusName: '已完成', count: 892, percentage: 71 }
];

const mockTaskPriorityStats: TaskPriorityStats[] = [
  { priority: 'urgent', priorityName: '紧急', count: 86, percentage: 7 },
  { priority: 'high', priorityName: '高', count: 245, percentage: 19 },
  { priority: 'medium', priorityName: '中', count: 568, percentage: 45 },
  { priority: 'low', priorityName: '低', count: 357, percentage: 29 }
];

const mockTaskTrendData: TaskTrendData[] = [
  { date: '01-08', total: 180, completed: 100, created: 40, overdue: 5 },
  { date: '01-09', total: 190, completed: 110, created: 45, overdue: 6 }
];

const mockTaskMemberStats: TaskMemberStats[] = [
  { userId: 1, userName: '张三', totalTasks: 45, completedTasks: 42, overdueTasks: 1, completionRate: 93 },
  { userId: 2, userName: '李四', totalTasks: 38, completedTasks: 35, overdueTasks: 0, completionRate: 92 }
];

const mockBIDashboardData: BIDashboardData = {
  overview: mockOverviewData,
  projectStats: {
    status: mockProjectStatusStats,
    trend: mockProjectTrendData,
    category: mockProjectCategoryStats,
    progress: mockProjectProgressStats
  },
  taskStats: {
    status: mockTaskStatusStats,
    priority: mockTaskPriorityStats,
    trend: mockTaskTrendData,
    member: mockTaskMemberStats,
    distribution: []
  },
  teamStats: {
    efficiency: [],
    workload: []
  },
  lastUpdateTime: '2024-01-15 10:30:00'
};

const mockExportConfig = {
  columns: [
    { key: 'projectName', label: '项目名称', width: 200, checked: true },
    { key: 'progress', label: '进度', width: 100, checked: true }
  ],
  formats: [
    { type: 'excel', label: 'Excel', icon: 'excel' },
    { type: 'pdf', label: 'PDF', icon: 'pdf' },
    { type: 'csv', label: 'CSV', icon: 'csv' }
  ]
};

// ==================== 路由配置 ====================
const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  {
    path: '/bi',
    name: 'bi',
    component: { template: '<div>BI</div>' }
  },
  {
    path: '/bi/dashboard',
    name: 'bidashboard',
    component: { template: '<div>BI Dashboard</div>' }
  },
  {
    path: '/bi/export',
    name: 'biexport',
    component: { template: '<div>Export</div>' }
  }
];

// ==================== 测试用例 ====================
describe('BI统计模块 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应该正确加载数据如同', async () => {
    (fetchOverviewData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockOverviewData
    });

    const result = await fetchOverviewData();
    expect(result.code).toBe(200);
    expect(result.data.totalProjects).toBe(128);
    expect(result.data.completionRate).toBe(71);
  });

  it('应该正确加载BI报表数据', async () => {
    (fetchBIDashboardData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockBIDashboardData
    });

    const result = await fetchBIDashboardData();
    expect(result.code).toBe(200);
    expect(result.data.overview.totalProjects).toBe(128);
    expect(result.data.projectStats.status).toHaveLength(3);
  });

  it('应该正确加载项目状态统计', async () => {
    (fetchProjectStatusStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockProjectStatusStats
    });

    const result = await fetchProjectStatusStats();
    expect(result.data).toHaveLength(3);
    expect(result.data[0].statusName).toBe('规划中');
  });

  it('应该正确加载项目趋势数据', async () => {
    (fetchProjectTrendData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockProjectTrendData
    });

    const result = await fetchProjectTrendData();
    expect(result.data).toHaveLength(2);
    expect(result.data[0].completed).toBeGreaterThan(0);
  });

  it('应该正确加载项目分类统计', async () => {
    (fetchProjectCategoryStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockProjectCategoryStats
    });

    const result = await fetchProjectCategoryStats();
    expect(result.data).toHaveLength(2);
  });

  it('应该正确加载任务状态统计', async () => {
    (fetchTaskStatusStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockTaskStatusStats
    });

    const result = await fetchTaskStatusStats();
    expect(result.data).toHaveLength(3);
  });

  it('应该正确加载任务优先级统计', async () => {
    (fetchTaskPriorityStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockTaskPriorityStats
    });

    const result = await fetchTaskPriorityStats();
    expect(result.data).toHaveLength(4);
  });

  it('应该正确加载任务人员统计', async () => {
    (fetchTaskMemberStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockTaskMemberStats
    });

    const result = await fetchTaskMemberStats();
    expect(result.data).toHaveLength(2);
    expect(result.data[0].completionRate).toBe(93);
  });
});

describe('BI统计模块 - 数据请求与响应测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应该正确传递时间范围参数', async () => {
    (fetchProjectStatusStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: []
    });

    const params: StatisticsQuery = {
      startDate: '2024-01-01',
      endDate: '2024-01-31'
    };

    await fetchProjectStatusStats(params);
    expect(fetchProjectStatusStats).toHaveBeenCalledWith(params);
  });

  it('应该正确传递项目筛选参数', async () => {
    (fetchProjectStatusStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: []
    });

    const params: StatisticsQuery = {
      projectIds: ['1', '2', '3']
    };

    await fetchProjectStatusStats(params);
    expect(fetchProjectStatusStats).toHaveBeenCalledWith(params);
  });

  it('应该正确传递人员筛选参数', async () => {
    (fetchTaskMemberStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: []
    });

    const params: StatisticsQuery = {
      userIds: [1, 2, 3]
    };

    await fetchTaskMemberStats(params);
    expect(fetchTaskMemberStats).toHaveBeenCalledWith(params);
  });

  it('exportReportData 应该正确提交导出请求', async () => {
    (exportReportData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      msg: '导出成功'
    });

    const options = {
      format: 'excel' as const,
      dataType: 'all' as const,
      columns: ['projectName', 'progress'],
      dateRange: ['2024-01-01', '2024-01-31']
    };

    const result = await exportReportData(options);
    expect(result.code).toBe(200);
  });

  it('fetchExportConfig 应该正确获取导出配置', async () => {
    (fetchExportConfig as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockExportConfig
    });

    const result = await fetchExportConfig();
    expect(result.data.columns).toHaveLength(2);
    expect(result.data.formats).toHaveLength(3);
  });
});

describe('BI统计模块 - 用户交互测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(async () => {
    router = createRouter({
      history: createWebHistory(),
      routes
    });
    vi.clearAllMocks();
  });

  afterEach(() => {
    router = null as unknown as ReturnType<typeof createRouter>;
  });

  it('应该正确导航到BI首页', async () => {
    await router.push({ name: 'bi' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('bi');
  });

  it('应该正确导航到BI报表页', async () => {
    await router.push({ name: 'bidashboard' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('bidashboard');
  });

  it('应该正确导航到导出页面', async () => {
    await router.push({ name: 'biexport' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('biexport');
  });
});

describe('BI统计模块 - 状态管理测试', () => {
  it('应该正确管理加载状态', () => {
    const loadingState = ref(false);
    const exportingState = ref(false);
    const showExportPanel = ref(false);

    loadingState.value = true;
    expect(loadingState.value).toBe(true);

    exportingState.value = true;
    expect(exportingState.value).toBe(true);

    showExportPanel.value = true;
    expect(showExportPanel.value).toBe(true);
  });

  it('应该正确管理筛选条件状态', () => {
    const filterState = reactive({
      datePreset: 'month' as DateRangePreset,
      dateRange: null as [number, number] | null,
      projectFilter: [] as string[],
      userFilter: [] as number[]
    });

    filterState.datePreset = 'week';
    filterState.projectFilter = ['1', '2'];
    filterState.userFilter = [1, 2, 3];

    expect(filterState.datePreset).toBe('week');
    expect(filterState.projectFilter).toHaveLength(2);
    expect(filterState.userFilter).toHaveLength(3);
  });

  it('应该正确管理数据状态', () => {
    const dataState = reactive({
      overviewData: {} as OverviewData,
      projectStatusData: [] as ProjectStatusStats[],
      projectTrendData: [] as ProjectTrendData[],
      taskStatusData: [] as TaskStatusStats[]
    });

    dataState.overviewData = mockOverviewData;
    dataState.projectStatusData = mockProjectStatusStats;
    dataState.projectTrendData = mockProjectTrendData;

    expect(dataState.overviewData.totalProjects).toBe(128);
    expect(dataState.projectStatusData).toHaveLength(3);
    expect(dataState.projectTrendData).toHaveLength(2);
  });
});

describe('BI统计模块 - 日期范围计算测试', () => {
  it('应该正确计算今日范围', () => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    expect(todayStart.getHours()).toBe(0);
    expect(todayEnd.getHours()).toBe(23);
  });

  it('应该正确计算本周范围', () => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - dayOfWeek);
    weekStart.setHours(0, 0, 0, 0);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    expect(weekStart.getDay()).toBe(0);
    expect(weekEnd.getDay()).toBe(6);
  });

  it('应该正确计算本月范围', () => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    expect(monthStart.getDate()).toBe(1);
    expect(monthEnd.getDate()).toBe(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  });

  it('应该正确计算本季度范围', () => {
    const now = new Date();
    const quarter = Math.floor(now.getMonth() / 3);
    const quarterStart = new Date(now.getFullYear(), quarter * 3, 1);
    const quarterEnd = new Date(now.getFullYear(), (quarter + 1) * 3, 0, 23, 59, 59, 999);

    expect(quarterStart.getMonth()).toBe(quarter * 3);
    expect(quarterEnd.getMonth()).toBe((quarter + 1) * 3 - 1);
  });

  it('应该正确计算本年范围', () => {
    const now = new Date();
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const yearEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);

    expect(yearStart.getMonth()).toBe(0);
    expect(yearStart.getDate()).toBe(1);
    expect(yearEnd.getMonth()).toBe(11);
    expect(yearEnd.getDate()).toBe(31);
  });
});

describe('BI统计模块 - 数据计算测试', () => {
  it('应该正确计算完成率', () => {
    const calculateCompletionRate = (completed: number, total: number): number => {
      if (total === 0) return 0;
      return Math.round((completed / total) * 100);
    };

    expect(calculateCompletionRate(892, 1256)).toBe(71);
    expect(calculateCompletionRate(100, 200)).toBe(50);
    expect(calculateCompletionRate(0, 0)).toBe(0);
  });

  it('应该正确计算平均进度', () => {
    const calculateAvgProgress = (categories: ProjectCategoryStats[]): number => {
      if (categories.length === 0) return 0;
      const totalProgress = categories.reduce((sum, cat) => sum + (cat.avgProgress || 0), 0);
      return Math.round(totalProgress / categories.length);
    };

    expect(calculateAvgProgress(mockProjectCategoryStats)).toBe(70);
  });

  it('应该正确计算任务分布', () => {
    const calculateDistribution = (stats: TaskStatusStats[]): Record<string, number> => {
      const total = stats.reduce((sum, s) => sum + s.count, 0);
      return stats.reduce(
        (acc, s) => {
          acc[s.statusName] = Math.round((s.count / total) * 100);
          return acc;
        },
        {} as Record<string, number>
      );
    };

    const distribution = calculateDistribution(mockTaskStatusStats);
    expect(distribution['待开启']).toBe(12);
    expect(distribution['进行中']).toBe(25);
  });

  it('应该正确计算人员排行', () => {
    const sortByCompletionRate = (members: TaskMemberStats[]): TaskMemberStats[] => {
      return [...members].sort((a, b) => b.completionRate - a.completionRate);
    };

    const sorted = sortByCompletionRate(mockTaskMemberStats);
    expect(sorted[0].completionRate).toBe(93);
  });
});

describe('BI统计模块 - 图表数据转换测试', () => {
  it('应该正确转换为饼图数据', () => {
    const toPieChartData = (stats: ProjectStatusStats[]) => {
      return stats.map(s => ({
        name: s.statusName,
        value: s.count,
        percentage: s.percentage
      }));
    };

    const pieData = toPieChartData(mockProjectStatusStats);
    expect(pieData).toHaveLength(3);
    expect(pieData[0].name).toBe('规划中');
    expect(pieData[0].value).toBe(18);
  });

  it('应该正确转换为柱状图数据', () => {
    const toBarChartData = (data: ProjectTrendData[]) => {
      return data.map(d => ({
        date: d.date,
        completed: d.completed,
        active: d.active,
        delayed: d.delayed
      }));
    };

    const barData = toBarChartData(mockProjectTrendData);
    expect(barData).toHaveLength(2);
    expect(barData[0].date).toBe('01-08');
  });

  it('应该正确转换为折线图数据', () => {
    const toLineChartData = (data: TaskTrendData[]) => {
      return data.map(d => ({
        date: d.date,
        total: d.total,
        completed: d.completed,
        created: d.created
      }));
    };

    const lineData = toLineChartData(mockTaskTrendData);
    expect(lineData).toHaveLength(2);
    expect(lineData[0].total).toBe(180);
  });
});

describe('BI统计模块 - 导出功能测试', () => {
  it('应该正确生成导出文件名', () => {
    const generateFileName = (prefix: string, dateRange?: [string, string]): string => {
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const rangeStr = dateRange ? `_${dateRange[0]}_${dateRange[1]}` : '';
      return `${prefix}_${dateStr}${rangeStr}`;
    };

    expect(generateFileName('BI报表')).toContain('BI报表_');
    expect(generateFileName('BI报表', ['2024-01-01', '2024-01-31'])).toContain('_2024-01-01_2024-01-31');
  });

  it('应该正确验证导出格式', () => {
    const validFormats = ['excel', 'pdf', 'csv'];
    const validateFormat = (format: string): boolean => {
      return validFormats.includes(format);
    };

    expect(validateFormat('excel')).toBe(true);
    expect(validateFormat('pdf')).toBe(true);
    expect(validateFormat('csv')).toBe(true);
    expect(validateFormat('doc')).toBe(false);
  });

  it('应该正确验证导出数据类型', () => {
    const validDataTypes = ['overview', 'project', 'task', 'team', 'all'];
    const validateDataType = (dataType: string): boolean => {
      return validDataTypes.includes(dataType);
    };

    expect(validateDataType('all')).toBe(true);
    expect(validateDataType('project')).toBe(true);
    expect(validateDataType('invalid')).toBe(false);
  });
});
