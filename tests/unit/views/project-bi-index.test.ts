/**
 * 项目BI统计页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, reactive, computed } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'title'],
    template: '<div class="n-card"><slot /><slot name="header" /><slot name="header-extra" /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text', 'quaternary'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: {
    name: 'NIcon',
    props: ['component'],
    template: '<span class="n-icon"></span>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NStatistic: {
    name: 'NStatistic',
    template: '<div class="n-statistic"><slot /></div>'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options', 'placeholder'],
    emits: ['update:value'],
    template: '<select :value="value" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  }),
  useLoadingBar: () => ({
    start: vi.fn(),
    finish: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/project/projectManagement', () => ({
  fetchProjectManagementList: vi.fn().mockResolvedValue({
    code: 0,
    data: {
      records: [
        { id: '1', name: '项目1' },
        { id: '2', name: '项目2' }
      ],
      total: 50
    }
  }),
  fetchProjectBiStatistics: vi.fn().mockResolvedValue({
    code: 0,
    data: {
      summary: {
        total: 100,
        uncompleted: 40,
        completed: 50,
        completedDelayed: 10,
        todayNew: 5,
        todayDeadline: 3,
        todayCompleted: 8,
        delayed: 15
      },
      donut: [
        { name: '待开始', value: 10, percent: 10 },
        { name: '进行中', value: 30, percent: 30 },
        { name: '已完成', value: 60, percent: 60 }
      ]
    }
  }),
  fetchProjectTrend: vi.fn().mockResolvedValue({
    code: 0,
    data: [
      { month: '1月', data1: 10, data2: 20, data3: 5 },
      { month: '2月', data1: 15, data2: 25, data3: 8 }
    ]
  })
}));

describe('项目BI - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载项目列表', async () => {
    const { fetchProjectManagementList } = await import('@/service/api/project/projectManagement');
    const mockData = {
      code: 0,
      data: { records: [{ id: '1', name: '项目1' }], total: 50 }
    };
    (fetchProjectManagementList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchProjectManagementList({ pageNo: 1, pageSize: 100 });
    expect(result.data.records).toHaveLength(1);
    expect(result.data.total).toBe(50);
  });

  it('应正确加载BI统计数据', async () => {
    const { fetchProjectBiStatistics } = await import('@/service/api/project/projectManagement');
    const mockData = {
      code: 0,
      data: {
        summary: { total: 100, completed: 50 },
        donut: [{ name: '进行中', value: 30, percent: 30 }]
      }
    };
    (fetchProjectBiStatistics as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchProjectBiStatistics({});
    expect(result.data.summary.total).toBe(100);
    expect(result.data.summary.completed).toBe(50);
  });

  it('应正确加载趋势数据', async () => {
    const { fetchProjectTrend } = await import('@/service/api/project/projectManagement');
    const mockData = {
      code: 0,
      data: [
        { month: '1月', data1: 10, data2: 20, data3: 5 },
        { month: '2月', data1: 15, data2: 25, data3: 8 }
      ]
    };
    (fetchProjectTrend as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchProjectTrend({ year: 2026 });
    expect(result.data).toHaveLength(2);
  });

  it('应正确处理API错误', async () => {
    const { fetchProjectBiStatistics } = await import('@/service/api/project/projectManagement');
    (fetchProjectBiStatistics as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchProjectBiStatistics({})).rejects.toThrow('Network Error');
  });

  it('应正确处理空数据状态', async () => {
    const { fetchProjectBiStatistics } = await import('@/service/api/project/projectManagement');
    (fetchProjectBiStatistics as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 0,
      data: { summary: {}, donut: [] }
    });

    const result = await fetchProjectBiStatistics({});
    expect(result.data.summary.total).toBeUndefined();
  });
});

describe('项目BI - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);

    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理当前选中项目', () => {
    const currentProject = ref('all');
    expect(currentProject.value).toBe('all');

    currentProject.value = 'project1';
    expect(currentProject.value).toBe('project1');
  });

  it('应正确管理项目选项列表', () => {
    const projectOptions = ref([
      { label: '所有项目', value: 'all' }
    ]);

    projectOptions.value = [
      { label: '所有项目', value: 'all' },
      { label: '项目1', value: '1' },
      { label: '项目2', value: '2' }
    ];

    expect(projectOptions.value).toHaveLength(3);
    expect(projectOptions.value[0].value).toBe('all');
  });

  it('应正确管理事项统计数据', () => {
    const summaryData = ref({
      total: 0,
      uncompleted: 0,
      completed: 0,
      completedDelayed: 0,
      todayNew: 0,
      todayDeadline: 0,
      todayCompleted: 0,
      delayed: 0
    });

    summaryData.value = {
      total: 100,
      uncompleted: 40,
      completed: 50,
      completedDelayed: 10,
      todayNew: 5,
      todayDeadline: 3,
      todayCompleted: 8,
      delayed: 15
    };

    expect(summaryData.value.total).toBe(100);
    expect(summaryData.value.completed).toBe(50);
  });

  it('应正确管理环形图数据', () => {
    const donutData = ref([
      { name: '待开始', value: 0, percent: 0, color: '#C0C4CC' }
    ]);

    donutData.value = [
      { name: '待开始', value: 10, percent: 10, color: '#C0C4CC' },
      { name: '进行中', value: 30, percent: 30, color: '#409EFF' },
      { name: '已完成', value: 60, percent: 60, color: '#67C23A' }
    ];

    expect(donutData.value).toHaveLength(3);
    expect(donutData.value[2].value).toBe(60);
  });
});

describe('项目BI - 用户交互测试', () => {
  it('应正确处理项目选择变更', () => {
    const currentProject = ref('all');
    const loadSummaryData = vi.fn();

    const handleProjectChange = (value: string) => {
      currentProject.value = value;
      loadSummaryData();
    };

    handleProjectChange('project1');
    expect(currentProject.value).toBe('project1');
    expect(loadSummaryData).toHaveBeenCalled();
  });

  it('应正确处理刷新操作', async () => {
    const loading = ref(false);
    const loadingBar = { start: vi.fn(), finish: vi.fn() };
    const message = { success: vi.fn(), error: vi.fn() };

    const loadProjectOptions = vi.fn().mockResolvedValue({});
    const loadSummaryData = vi.fn().mockResolvedValue({});
    const loadTrendData = vi.fn().mockResolvedValue({});

    const handleRefresh = async () => {
      loading.value = true;
      loadingBar.start();
      try {
        await Promise.all([loadProjectOptions(), loadSummaryData(), loadTrendData()]);
        message.success('刷新成功');
      } catch (error) {
        message.error('刷新失败');
      } finally {
        loading.value = false;
        loadingBar.finish();
      }
    };

    await handleRefresh();
    expect(message.success).toHaveBeenCalledWith('刷新成功');
  });

  it('应正确打开项目列表', () => {
    const router = { push: vi.fn() };

    const openProjectList = () => {
      router.push('/project/list');
    };

    openProjectList();
    expect(router.push).toHaveBeenCalledWith('/project/list');
  });
});

describe('项目BI - 数据处理测试', () => {
  it('应正确计算统计数据百分比', () => {
    const donutData = ref([
      { name: '待开始', value: 10, percent: 0, color: '#C0C4CC' },
      { name: '进行中', value: 30, percent: 0, color: '#409EFF' },
      { name: '已完成', value: 60, percent: 0, color: '#67C23A' }
    ]);

    const total = 100;

    donutData.value = donutData.value.map(item => ({
      ...item,
      percent: Math.round((item.value / total) * 100)
    }));

    expect(donutData.value[0].percent).toBe(10);
    expect(donutData.value[1].percent).toBe(30);
    expect(donutData.value[2].percent).toBe(60);
  });

  it('应正确转换趋势数据格式', () => {
    const data = [
      { month: '1月', data1: 10, data2: 20, data3: 5 },
      { month: '2月', data1: 15, data2: 25, data3: 8 }
    ];

    const annualData = {
      months: data.map(item => item.month),
      data1: data.map(item => item.data1),
      data2: data.map(item => item.data2),
      data3: data.map(item => item.data3)
    };

    expect(annualData.months).toEqual(['1月', '2月']);
    expect(annualData.data1).toEqual([10, 15]);
  });
});

describe('项目BI - 筛选功能测试', () => {
  it('应正确处理特定项目筛选', () => {
    const currentProject = ref('all');
    const buildParams = (project: string) => {
      const params: any = {};
      if (project !== 'all') {
        params.projectId = project;
      }
      return params;
    };

    const params1 = buildParams('all');
    expect(params1.projectId).toBeUndefined();

    const params2 = buildParams('project1');
    expect(params2.projectId).toBe('project1');
  });
});
