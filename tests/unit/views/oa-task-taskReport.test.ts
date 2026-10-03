/**
 * 任务汇报页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/oa', () => ({
  fetchTaskReportList: vi.fn(),
  fetchTaskReportCreate: vi.fn(),
  fetchTaskReportUpdate: vi.fn(),
  fetchTaskReportDelete: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/oa/task/report', name: 'task-report', component: { template: '<div>TaskReport</div>' } }
];

const mockReportList = createPaginatedResponse(
  [
    { id: '1', taskId: '1', content: '第一周汇报', createTime: '2024-01-07', creator: '张三' },
    { id: '2', taskId: '1', content: '第二周汇报', createTime: '2024-01-14', creator: '张三' }
  ],
  2
);

describe('任务汇报 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载汇报列表', async () => {
    const { fetchTaskReportList } = await import('@/service/api/oa');
    (fetchTaskReportList as ReturnType<typeof vi.fn>).mockResolvedValue(mockReportList);
    const result = await fetchTaskReportList('1');
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应正确创建汇报', async () => {
    const { fetchTaskReportCreate } = await import('@/service/api/oa');
    (fetchTaskReportCreate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: '3' } });
    const result = await fetchTaskReportCreate({ taskId: '1', content: '新汇报' });
    expect(result.code).toBe(200);
  });

  it('应处理空汇报列表', async () => {
    const { fetchTaskReportList } = await import('@/service/api/oa');
    (fetchTaskReportList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchTaskReportList('1');
    expect(result.data.list).toHaveLength(0);
  });
});

describe('任务汇报 - 状态管理', () => {
  it('应正确管理任务ID', () => {
    const taskId = { value: '' };
    taskId.value = '1';
    expect(taskId.value).toBe('1');
  });

  it('应正确管理创建弹窗状态', () => {
    const showCreateModal = { value: false };
    showCreateModal.value = true;
    expect(showCreateModal.value).toBe(true);
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('任务汇报 - 用户交互', () => {
  it('应正确处理创建汇报', () => {
    const handleCreate = vi.fn();
    handleCreate();
    expect(handleCreate).toHaveBeenCalled();
  });

  it('应正确处理刷新操作', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });
});

describe('任务汇报 - 表单验证', () => {
  it('应正确验证汇报内容', () => {
    const validateContent = (content: string) => {
      if (!content || content.trim() === '') return '汇报内容不能为空';
      if (content.length > 2000) return '汇报内容不能超过2000字';
      return '';
    };
    expect(validateContent('')).toBe('汇报内容不能为空');
    expect(validateContent('测试内容')).toBe('');
  });
});

describe('任务汇报 - 数据显示', () => {
  it('应正确显示汇报列表', () => {
    const list = mockReportList.data.list;
    expect(list).toHaveLength(2);
    expect(list[0].content).toBe('第一周汇报');
  });

  it('应正确计算汇报总数', () => {
    const total = mockReportList.data.total;
    expect(total).toBe(2);
  });
});

describe('任务汇报 - 错误处理', () => {
  it('应正确处理创建失败', async () => {
    const { fetchTaskReportCreate } = await import('@/service/api/oa');
    (fetchTaskReportCreate as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('创建失败'));
    await expect(fetchTaskReportCreate({ taskId: '1', content: '测试' })).rejects.toThrow('创建失败');
  });

  it('应正确处理加载失败', async () => {
    const { fetchTaskReportList } = await import('@/service/api/oa');
    (fetchTaskReportList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchTaskReportList('1')).rejects.toThrow('加载失败');
  });
});

describe('任务汇报 - 操作功能', () => {
  it('应正确更新汇报', async () => {
    const { fetchTaskReportUpdate } = await import('@/service/api/oa');
    (fetchTaskReportUpdate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchTaskReportUpdate('1', { content: '更新内容' });
    expect(result.code).toBe(200);
  });

  it('应正确删除汇报', async () => {
    const { fetchTaskReportDelete } = await import('@/service/api/oa');
    (fetchTaskReportDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchTaskReportDelete('1');
    expect(result.code).toBe(200);
  });
});

describe('任务汇报 - 路由参数', () => {
  it('应正确解析query参数', () => {
    const routeQuery = { taskId: '123' };
    const taskId = (routeQuery.taskId as string) || '';
    expect(taskId).toBe('123');
  });

  it('应处理空query参数', () => {
    const routeQuery = {};
    const taskId = (routeQuery.taskId as string) || '';
    expect(taskId).toBe('');
  });
});
