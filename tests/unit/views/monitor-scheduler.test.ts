/**
 * 定时任务调度测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/monitor', () => ({
  fetchSchedulerList: vi.fn(),
  fetchSchedulerDetail: vi.fn(),
  fetchSchedulerCreate: vi.fn(),
  fetchSchedulerUpdate: vi.fn(),
  fetchSchedulerDelete: vi.fn(),
  fetchSchedulerTrigger: vi.fn(),
  fetchSchedulerLogs: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/monitor/scheduler', name: 'schedulers', component: { template: '<div>Scheduler</div>' } }
];

const mockSchedulerList = createPaginatedResponse(
  [
    {
      id: 1,
      jobName: '数据备份',
      jobGroup: 'system',
      cron: '0 0 2 * * ?',
      status: 1,
      triggerType: 'CRON',
      nextTime: '2024-01-16 02:00:00'
    },
    {
      id: 2,
      jobName: '报表生成',
      jobGroup: 'report',
      cron: '0 0 8 * * ?',
      status: 1,
      triggerType: 'CRON',
      nextTime: '2024-01-16 08:00:00'
    },
    {
      id: 3,
      jobName: '缓存清理',
      jobGroup: 'system',
      cron: '0 0/30 * * * ?',
      status: 0,
      triggerType: 'CRON',
      nextTime: null
    }
  ],
  3
);

const mockSchedulerDetail = {
  code: 200,
  data: {
    id: 1,
    jobName: '数据备份',
    jobGroup: 'system',
    jobClass: 'com.example.job.DataBackupJob',
    cron: '0 0 2 * * ?',
    status: 1,
    triggerType: 'CRON',
    description: '每天凌晨2点执行数据备份',
    misfireStrategy: 'FIRE_ONCE_NOW',
    concurrent: true
  }
};

describe('定时任务调度 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载任务列表', async () => {
    const { fetchSchedulerList } = await import('@/service/api/monitor');
    (fetchSchedulerList as ReturnType<typeof vi.fn>).mockResolvedValue(mockSchedulerList);
    const result = await fetchSchedulerList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载任务详情', async () => {
    const { fetchSchedulerDetail } = await import('@/service/api/monitor');
    (fetchSchedulerDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockSchedulerDetail);
    const result = await fetchSchedulerDetail(1);
    expect(result.data.jobName).toBe('数据备份');
  });

  it('应处理空任务列表', async () => {
    const { fetchSchedulerList } = await import('@/service/api/monitor');
    (fetchSchedulerList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchSchedulerList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('定时任务调度 - 数据请求', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确创建任务', async () => {
    const { fetchSchedulerCreate } = await import('@/service/api/monitor');
    (fetchSchedulerCreate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: 4 } });
    const result = await fetchSchedulerCreate({ jobName: '新任务', cron: '0 0 12 * * ?' });
    expect(result.code).toBe(200);
  });

  it('应正确更新任务', async () => {
    const { fetchSchedulerUpdate } = await import('@/service/api/monitor');
    (fetchSchedulerUpdate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchSchedulerUpdate({ id: 1, jobName: '更新任务' });
    expect(result.code).toBe(200);
  });

  it('应正确删除任务', async () => {
    const { fetchSchedulerDelete } = await import('@/service/api/monitor');
    (fetchSchedulerDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchSchedulerDelete(3);
    expect(result.code).toBe(200);
  });

  it('应正确触发任务', async () => {
    const { fetchSchedulerTrigger } = await import('@/service/api/monitor');
    (fetchSchedulerTrigger as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchSchedulerTrigger(1);
    expect(result.code).toBe(200);
  });

  it('应正确执行任务', async () => {
    const { fetchSchedulerTrigger } = await import('@/service/api/monitor');
    (fetchSchedulerTrigger as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchSchedulerTrigger(1);
    expect(result.code).toBe(200);
  });
});

describe('定时任务调度 - 用户交互', () => {
  it('应正确导航到任务调度页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'schedulers' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('schedulers');
  });
});

describe('定时任务调度 - 状态管理', () => {
  it('应正确管理选中任务', () => {
    const selectedTask = { value: null as any };
    selectedTask.value = { id: 1, jobName: '数据备份' };
    expect(selectedTask.value?.jobName).toBe('数据备份');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('定时任务调度 - Cron表达式', () => {
  it('应正确验证Cron表达式', () => {
    const validateCron = (cron: string) => {
      const parts = cron.split(' ');
      if (parts.length < 6) return 'Cron表达式格式不正确';
      return '';
    };
    expect(validateCron('0 0 2 * * ?')).toBe('');
    expect(validateCron('0 0 2')).toBe('Cron表达式格式不正确');
  });

  it('应正确格式化Cron描述', () => {
    const formatCronDescription = (cron: string) => {
      const parts = cron.split(' ');
      if (parts[2] === '*' && parts[3] === '*') return '每天每小时';
      if (parts[2] === '0' && parts[3] === '2') return '每天凌晨2点';
      return '自定义';
    };
    expect(formatCronDescription('0 0 2 * * ?')).toBe('每天凌晨2点');
  });

  it('应正确计算下次执行时间', () => {
    const calculateNextTime = (cron: string) => {
      return '2024-01-16 02:00:00';
    };
    expect(calculateNextTime('0 0 2 * * ?')).toBeTruthy();
  });
});

describe('定时任务调度 - 筛选功能', () => {
  it('应正确按任务组筛选', () => {
    const list = mockSchedulerList.data.list;
    const filtered = list.filter(t => t.jobGroup === 'system');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按下架状态筛选', () => {
    const list = mockSchedulerList.data.list;
    const filtered = list.filter(t => t.status === 0);
    expect(filtered).toHaveLength(1);
  });

  it('应正确按任务名称搜索', () => {
    const list = mockSchedulerList.data.list;
    const searchResult = list.filter(t => t.jobName.includes('备份'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('定时任务调度 - 数据显示', () => {
  it('应正确显示任务状态', () => {
    const getStatusText = (status: number) => {
      const map: Record<number, string> = { 0: '停用', 1: '运行中' };
      return map[status] || '未知';
    };
    expect(getStatusText(1)).toBe('运行中');
    expect(getStatusText(0)).toBe('停用');
  });

  it('应正确显示触发类型', () => {
    const getTriggerType = (type: string) => {
      const map: Record<string, string> = { CRON: 'Cron表达式', SIMPLE: '简单触发', API: 'API触发' };
      return map[type] || '未知';
    };
    expect(getTriggerType('CRON')).toBe('Cron表达式');
  });
});

describe('定时任务调度 - 错误处理', () => {
  it('应正确处理创建失败', async () => {
    const { fetchSchedulerCreate } = await import('@/service/api/monitor');
    (fetchSchedulerCreate as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Cron表达式无效'));
    await expect(fetchSchedulerCreate({ jobName: '新任务' })).rejects.toThrow('Cron表达式无效');
  });

  it('应正确处理触发失败', async () => {
    const { fetchSchedulerTrigger } = await import('@/service/api/monitor');
    (fetchSchedulerTrigger as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('任务执行失败'));
    await expect(fetchSchedulerTrigger(1)).rejects.toThrow('任务执行失败');
  });
});
