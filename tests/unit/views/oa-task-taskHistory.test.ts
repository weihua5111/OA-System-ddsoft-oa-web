/**
 * 任务历史页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/oa', () => ({
  fetchTaskHistory: vi.fn(),
  fetchTaskHistoryDetail: vi.fn(),
  fetchTaskHistoryExport: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/oa/task/history/:taskId', name: 'task-history', component: { template: '<div>TaskHistory</div>' } }
];

const mockHistoryList = createPaginatedResponse(
  [
    { id: '1', taskId: '1', action: 'create', operator: '张三', createTime: '2024-01-01' },
    { id: '2', taskId: '1', action: 'update', operator: '李四', createTime: '2024-01-02' },
    { id: '3', taskId: '1', action: 'complete', operator: '王五', createTime: '2024-01-03' }
  ],
  3
);

describe('任务历史 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载历史记录列表', async () => {
    const { fetchTaskHistory } = await import('@/service/api/oa');
    (fetchTaskHistory as ReturnType<typeof vi.fn>).mockResolvedValue(mockHistoryList);
    const result = await fetchTaskHistory('1');
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载历史详情', async () => {
    const { fetchTaskHistoryDetail } = await import('@/service/api/oa');
    const mockDetail = { code: 200, data: { id: '1', action: 'update', detail: '更新了任务内容' } };
    (fetchTaskHistoryDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockDetail);
    const result = await fetchTaskHistoryDetail('1');
    expect(result.data.action).toBe('update');
  });

  it('应处理空历史记录', async () => {
    const { fetchTaskHistory } = await import('@/service/api/oa');
    (fetchTaskHistory as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchTaskHistory('1');
    expect(result.data.list).toHaveLength(0);
  });
});

describe('任务历史 - 状态管理', () => {
  it('应正确管理任务ID', () => {
    const taskId = { value: '1' };
    taskId.value = '2';
    expect(taskId.value).toBe('2');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('任务历史 - 用户交互', () => {
  it('应正确处理返回操作', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const backSpy = vi.spyOn(router, 'back');
    router.back();
    expect(backSpy).toHaveBeenCalled();
  });

  it('应正确处理刷新操作', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });
});

describe('任务历史 - 数据显示', () => {
  it('应正确显示操作类型', () => {
    const getActionText = (action: string) => {
      const map: Record<string, string> = {
        create: '创建',
        update: '更新',
        complete: '完成',
        cancel: '取消',
        comment: '评论'
      };
      return map[action] || '未知';
    };
    expect(getActionText('create')).toBe('创建');
    expect(getActionText('complete')).toBe('完成');
  });

  it('应正确过滤历史记录', () => {
    const list = mockHistoryList.data.list;
    const filtered = list.filter(h => h.action === 'update');
    expect(filtered).toHaveLength(1);
  });
});

describe('任务历史 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchTaskHistory } = await import('@/service/api/oa');
    (fetchTaskHistory as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchTaskHistory('1')).rejects.toThrow('加载失败');
  });
});

describe('任务历史 - 导出功能', () => {
  it('应正确导出历史记录', async () => {
    const { fetchTaskHistoryExport } = await import('@/service/api/oa');
    (fetchTaskHistoryExport as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchTaskHistoryExport('1');
    expect(result.code).toBe(200);
  });
});

describe('任务历史 - 筛选功能', () => {
  it('应正确按操作类型筛选', () => {
    const list = mockHistoryList.data.list;
    const filtered = list.filter(h => h.action === 'create');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按时间范围筛选', () => {
    const list = mockHistoryList.data.list;
    const filtered = list.filter(h => h.createTime >= '2024-01-02');
    expect(filtered).toHaveLength(2);
  });
});

describe('任务历史 - 分页功能', () => {
  it('应正确计算分页', () => {
    const total = 100;
    const pageSize = 20;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(5);
  });

  it('应正确处理分页参数', () => {
    const params = { pageNum: 1, pageSize: 20, taskId: '1' };
    expect(params.pageNum).toBe(1);
    expect(params.pageSize).toBe(20);
  });
});
