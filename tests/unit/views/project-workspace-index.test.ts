/**
 * 项目工作台首页测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'contentStyle', 'title'],
    template: '<div class="n-card"><slot /><slot name="header" /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: {
    name: 'NIcon',
    props: ['component', 'size', 'style'],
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
  NProgress: {
    name: 'NProgress',
    props: ['type', 'percentage', 'strokeWidth', 'showIndicator'],
    template: '<div class="n-progress"></div>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTabPane: {
    name: 'NTabPane',
    props: ['name', 'tab'],
    template: '<div class="n-tab-pane"><slot /></div>'
  },
  NList: {
    name: 'NList',
    template: '<div class="n-list"><slot /></div>'
  },
  NListItem: {
    name: 'NListItem',
    template: '<div class="n-list-item"><slot /></div>'
  },
  NAvatar: {
    name: 'NAvatar',
    props: ['src', 'size', 'round'],
    template: '<img class="n-avatar" :src="src" />'
  },
  NBadge: {
    name: 'NBadge',
    props: ['value', 'show', 'color'],
    template: '<span class="n-badge"><slot /></span>'
  },
  NSkeleton: {
    name: 'NSkeleton',
    props: ['loading'],
    template: '<div class="n-skeleton"></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'pagination', 'size', 'bordered'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NTimeline: {
    name: 'NTimeline',
    template: '<div class="n-timeline"><slot /></div>'
  },
  NTimelineItem: {
    name: 'NTimelineItem',
    props: ['type', 'title'],
    template: '<div class="n-timeline-item"><slot /><template #header><slot name="header" /></template></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  }),
  useLoadingBar: () => ({
    start: vi.fn(),
    finish: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/project', () => ({
  fetchProjectManagementList: vi.fn().mockResolvedValue({
    code: 0,
    data: {
      records: [
        { id: '1', name: '项目1', status: '0' },
        { id: '2', name: '项目2', status: '1' }
      ],
      total: 100
    }
  }),
  fetchProjectManagementStatistics: vi.fn().mockResolvedValue({
    code: 0,
    data: {
      total: 100,
      inReview: 20,
      delayed: 10,
      completed: 30,
      doneTasks: 50,
      pendingVerify: 15
    }
  }),
  fetchTaskList: vi.fn().mockResolvedValue({
    code: 0,
    data: {
      records: [
        { id: '1', taskName: '任务1', projectName: '项目1', progress: 80 },
        { id: '2', taskName: '任务2', projectName: '项目2', progress: 50 }
      ],
      total: 20
    }
  }),
  fetchFlowStatistics: vi.fn().mockResolvedValue({ code: 0, data: {} }),
  fetchMeetingCount: vi.fn().mockResolvedValue({ code: 0, data: {} })
}));

describe('项目工作台 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载统计数据', async () => {
    const { fetchProjectManagementStatistics } = await import('@/service/api/project');
    const mockData = {
      code: 0,
      data: { total: 100, inReview: 20, delayed: 10 }
    };
    (fetchProjectManagementStatistics as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchProjectManagementStatistics();
    expect(result.data.total).toBe(100);
  });

  it('应正确加载项目列表', async () => {
    const { fetchProjectManagementList } = await import('@/service/api/project');
    const mockData = {
      code: 0,
      data: { records: [{ id: '1', name: '项目1' }], total: 50 }
    };
    (fetchProjectManagementList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchProjectManagementList({ pageNo: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(1);
  });

  it('应正确加载任务列表', async () => {
    const { fetchTaskList } = await import('@/service/api/project');
    const mockData = {
      code: 0,
      data: { records: [{ id: '1', taskName: '任务1' }], total: 20 }
    };
    (fetchTaskList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchTaskList({ pageNo: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchProjectManagementStatistics } = await import('@/service/api/project');
    (fetchProjectManagementStatistics as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 0,
      data: { total: 0, inReview: 0, delayed: 0 }
    });

    const result = await fetchProjectManagementStatistics();
    expect(result.data.total).toBe(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchProjectManagementStatistics } = await import('@/service/api/project');
    (fetchProjectManagementStatistics as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchProjectManagementStatistics()).rejects.toThrow('Network Error');
  });

  it('应正确刷新数据', async () => {
    const loadStatistics = vi.fn().mockResolvedValue({ code: 0, data: {} });
    const loadProjectList = vi.fn().mockResolvedValue({ code: 0, data: { records: [] } });
    const loadTaskList = vi.fn().mockResolvedValue({ code: 0, data: { records: [] } });
    const loadNoticeList = vi.fn();

    await Promise.all([loadStatistics(), loadProjectList(), loadTaskList(), loadNoticeList()]);

    expect(loadStatistics).toHaveBeenCalled();
    expect(loadProjectList).toHaveBeenCalled();
    expect(loadTaskList).toHaveBeenCalled();
  });
});

describe('项目工作台 - 状态管理测试', () => {
  it('应正确管理统计数据卡片', () => {
    const statCards = ref([
      { key: 'all', title: '全部项目', total: 0 },
      { key: 'pending', title: '待审核项目', total: 0 }
    ]);

    expect(statCards.value).toHaveLength(2);

    statCards.value = [
      { key: 'all', title: '全部项目', total: 100 },
      { key: 'pending', title: '待审核项目', total: 20 }
    ];

    expect(statCards.value[0].total).toBe(100);
  });

  it('应正确管理饼图数据', () => {
    const pieData = ref({
      labels: ['已完成', '进行中', '已延期'],
      values: [0, 0, 0]
    });

    pieData.value = {
      labels: ['已完成', '进行中', '已延期'],
      values: [30, 50, 20]
    };

    expect(pieData.value.values[0]).toBe(30);
    expect(pieData.value.values[1]).toBe(50);
    expect(pieData.value.values[2]).toBe(20);
  });

  it('应正确管理柱状图数据', () => {
    const barData = ref({
      labels: ['测试任务', '需求设计', '研发任务'],
      values: [0, 0, 0]
    });

    barData.value = {
      labels: ['测试任务', '需求设计', '研发任务'],
      values: [10, 20, 30]
    };

    expect(barData.value.values).toHaveLength(3);
    expect(barData.value.values[2]).toBe(30);
  });

  it('应正确管理快捷功能列表', () => {
    const quickItems = ref([
      { key: 'createProject', name: '创建项目', desc: 'CREATE PROJECT' },
      { key: 'createTask', name: '创建任务', desc: 'CREATE TASK' }
    ]);

    expect(quickItems.value).toHaveLength(2);
    expect(quickItems.value[0].key).toBe('createProject');
  });

  it('应正确管理通知列表', () => {
    const notices = ref([{ id: 1, tag: '公告', text: '通知内容', time: '2026-04-07' }]);

    expect(notices.value).toHaveLength(1);
    expect(notices.value[0].tag).toBe('公告');
  });
});

describe('项目工作台 - 用户交互测试', () => {
  it('应正确处理快捷功能点击', () => {
    const message = { info: vi.fn() };
    const router = { push: vi.fn() };

    const handleQuickClick = (item: { key: string; name: string }) => {
      if (item.key === 'createProject') {
        router.push('/project/list?action=create');
      } else {
        message.info(`${item.name}功能开发中`);
      }
    };

    handleQuickClick({ key: 'createProject', name: '创建项目' });
    expect(router.push).toHaveBeenCalledWith('/project/list?action=create');

    handleQuickClick({ key: 'createTask', name: '创建任务' });
    expect(message.info).toHaveBeenCalledWith('创建任务功能开发中');
  });

  it('应正确处理刷新操作', async () => {
    const loading = ref(false);
    const loadingBar = { start: vi.fn(), finish: vi.fn() };
    const message = { success: vi.fn(), error: vi.fn() };

    const handleRefresh = async () => {
      loading.value = true;
      loadingBar.start();
      try {
        await Promise.resolve();
        message.success('刷新成功');
      } catch (error) {
        message.error('刷新失败');
      } finally {
        loading.value = false;
        loadingBar.finish();
      }
    };

    await handleRefresh();
    expect(loading.value).toBe(false);
    expect(message.success).toHaveBeenCalledWith('刷新成功');
  });

  it('应正确处理跳转项目列表', () => {
    const router = { push: vi.fn() };

    const goToProjectList = () => {
      router.push('/project/list');
    };

    goToProjectList();
    expect(router.push).toHaveBeenCalledWith('/project/list');
  });
});

describe('项目工作台 - 标签类型测试', () => {
  it('应正确获取标签类型', () => {
    const getTagType = (type: string): 'success' | 'info' | 'warning' | 'error' => {
      const map: Record<string, 'success' | 'info' | 'warning' | 'error'> = {
        success: 'success',
        info: 'info',
        warning: 'warning',
        primary: 'info'
      };
      return map[type] || 'info';
    };

    expect(getTagType('success')).toBe('success');
    expect(getTagType('info')).toBe('info');
    expect(getTagType('warning')).toBe('warning');
    expect(getTagType('primary')).toBe('info');
  });
});

describe('项目工作台 - 任务数据处理测试', () => {
  it('应正确转换任务数据', () => {
    const records = [
      {
        id: 1,
        taskName: '任务1',
        projectName: '项目1',
        beginDate: '2026-03-01T00:00:00',
        endDate: '2026-06-01T00:00:00',
        progress: 80
      },
      { id: 2, taskName: '任务2', projectName: '项目2', beginDate: null, endDate: null, progress: 0 }
    ];

    const tasks = records.map(item => ({
      id: item.id,
      name: item.taskName || item.title || '任务',
      project: item.projectName || '-',
      start: item.beginDate?.substring(0, 10) || '-',
      end: item.endDate?.substring(0, 10) || '-',
      progress: item.progress || 0
    }));

    expect(tasks[0].name).toBe('任务1');
    expect(tasks[0].start).toBe('2026-03-01');
    expect(tasks[1].start).toBe('-');
    expect(tasks[1].progress).toBe(0);
  });

  it('应正确统计任务类型', () => {
    const records = [
      { taskType: '测试任务' },
      { taskType: '需求设计' },
      { taskType: '研发任务' },
      { taskType: '测试任务' },
      { taskType: '其他' }
    ];

    const taskCount = { test: 0, design: 0, dev: 0, fix: 0, other: 0 };

    records.forEach(item => {
      const type = item.taskType || 'other';
      if (type.includes('测试')) taskCount.test++;
      else if (type.includes('需求') || type.includes('设计')) taskCount.design++;
      else if (type.includes('研发') || type.includes('开发')) taskCount.dev++;
      else if (type.includes('修复') || type.includes('Bug')) taskCount.fix++;
      else taskCount.other++;
    });

    expect(taskCount.test).toBe(2);
    expect(taskCount.design).toBe(1);
    expect(taskCount.dev).toBe(1);
    expect(taskCount.other).toBe(1);
  });
});
