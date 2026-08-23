/**
 * useTask 单元测试
 * 测试任务操作功能
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useTask } from '@/composables/useTask';

// Mock workflow API
vi.mock('@/service/api/workflow', () => ({
  fetchTodoTasks: vi.fn().mockResolvedValue({ data: { list: [] } }),
  fetchDoneTasks: vi.fn().mockResolvedValue({ data: { list: [] } }),
  fetchTaskDetail: vi.fn().mockResolvedValue({ data: {} }),
  fetchCompleteTask: vi.fn().mockResolvedValue({}),
  fetchDelegateTask: vi.fn().mockResolvedValue({}),
  fetchRejectTask: vi.fn().mockResolvedValue({}),
  fetchWithdrawTask: vi.fn().mockResolvedValue({}),
}));

describe('useTask', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该有初始状态', () => {
      const {
        tasks,
        currentTask,
        loading,
        error
      } = useTask();

      expect(Array.isArray(tasks.value)).toBe(true);
      expect(tasks.value).toEqual([]);
      expect(currentTask.value).toBeNull();
      expect(loading.value).toBe(false);
      expect(error.value).toBeNull();
    });

    it('应该有正确的方法', () => {
      const {
        loadTodoTasks,
        loadDoneTasks,
        loadTaskDetail,
        completeTask,
        delegateTask,
        rejectTask,
        withdrawTask,
        reset
      } = useTask();

      expect(typeof loadTodoTasks).toBe('function');
      expect(typeof loadDoneTasks).toBe('function');
      expect(typeof loadTaskDetail).toBe('function');
      expect(typeof completeTask).toBe('function');
      expect(typeof delegateTask).toBe('function');
      expect(typeof rejectTask).toBe('function');
      expect(typeof withdrawTask).toBe('function');
      expect(typeof reset).toBe('function');
    });
  });

  describe('loadTodoTasks - 加载待办任务', () => {
    it('应该正确加载待办任务', async () => {
      const { loadTodoTasks, tasks } = useTask();

      const result = await loadTodoTasks({ page: 1, size: 10 });

      expect(Array.isArray(result)).toBe(true);
      expect(Array.isArray(tasks.value)).toBe(true);
    });

    it('应该设置 loading 状态', async () => {
      const { loadTodoTasks, loading } = useTask();

      const promise = loadTodoTasks();

      expect(loading.value).toBe(true);

      await promise;
      expect(loading.value).toBe(false);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchTodoTasks } = await import('@/service/api/workflow');
      vi.mocked(fetchTodoTasks).mockRejectedValueOnce(new Error('加载失败'));

      const { loadTodoTasks, error } = useTask();

      await loadTodoTasks().catch(() => {});

      expect(error.value).toBe('加载待办任务失败');
    });
  });

  describe('loadDoneTasks - 加载已办任务', () => {
    it('应该正确加载已办任务', async () => {
      const { loadDoneTasks, tasks } = useTask();

      const result = await loadDoneTasks({ page: 1, size: 10 });

      expect(Array.isArray(result)).toBe(true);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchDoneTasks } = await import('@/service/api/workflow');
      vi.mocked(fetchDoneTasks).mockRejectedValueOnce(new Error('加载失败'));

      const { loadDoneTasks, error } = useTask();

      await loadDoneTasks().catch(() => {});

      expect(error.value).toBe('加载已办任务失败');
    });
  });

  describe('loadTaskDetail - 加载任务详情', () => {
    it('应该正确加载任务详情', async () => {
      const { loadTaskDetail, currentTask } = useTask();

      const result = await loadTaskDetail('task-id');

      expect(result).toBeDefined();
      expect(currentTask.value).toBeDefined();
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchTaskDetail } = await import('@/service/api/workflow');
      vi.mocked(fetchTaskDetail).mockRejectedValueOnce(new Error('加载失败'));

      const { loadTaskDetail, error } = useTask();

      await loadTaskDetail('task-id').catch(() => {});

      expect(error.value).toBe('加载任务详情失败');
    });
  });

  describe('completeTask - 完成任务', () => {
    it('应该正确完成任务', async () => {
      const { completeTask } = useTask();

      const dto = {
        taskId: 'task-1',
        action: 'approve' as const,
        opinion: '同意'
      };

      const result = await completeTask(dto);

      expect(result).toBe(true);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchCompleteTask } = await import('@/service/api/workflow');
      vi.mocked(fetchCompleteTask).mockRejectedValueOnce(new Error('完成失败'));

      const { completeTask, error } = useTask();

      await completeTask({ taskId: 'task-1', action: 'approve' as const }).catch(() => {});

      expect(error.value).toBe('完成任务失败');
    });
  });

  describe('delegateTask - 委托任务', () => {
    it('应该正确委托任务', async () => {
      const { delegateTask } = useTask();

      const dto = {
        taskId: 'task-1',
        userId: 'user-1'
      };

      const result = await delegateTask(dto);

      expect(result).toBe(true);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchDelegateTask } = await import('@/service/api/workflow');
      vi.mocked(fetchDelegateTask).mockRejectedValueOnce(new Error('委托失败'));

      const { delegateTask, error } = useTask();

      await delegateTask({ taskId: 'task-1', userId: 'user-1' }).catch(() => {});

      expect(error.value).toBe('委托任务失败');
    });
  });

  describe('rejectTask - 退回任务', () => {
    it('应该正确退回任务', async () => {
      const { rejectTask } = useTask();

      const dto = {
        taskId: 'task-1',
        reason: '不符合要求'
      };

      const result = await rejectTask(dto);

      expect(result).toBe(true);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchRejectTask } = await import('@/service/api/workflow');
      vi.mocked(fetchRejectTask).mockRejectedValueOnce(new Error('退回失败'));

      const { rejectTask, error } = useTask();

      await rejectTask({ taskId: 'task-1', reason: '测试' }).catch(() => {});

      expect(error.value).toBe('退回任务失败');
    });
  });

  describe('withdrawTask - 撤回任务', () => {
    it('应该正确撤回任务', async () => {
      const { withdrawTask } = useTask();

      const dto = {
        taskId: 'task-1',
        opinion: '撤回原因'
      };

      const result = await withdrawTask(dto);

      expect(result).toBe(true);
    });

    it('API 失败时应该设置错误', async () => {
      const { fetchWithdrawTask } = await import('@/service/api/workflow');
      vi.mocked(fetchWithdrawTask).mockRejectedValueOnce(new Error('撤回失败'));

      const { withdrawTask, error } = useTask();

      await withdrawTask({ taskId: 'task-1' }).catch(() => {});

      expect(error.value).toBe('撤回任务失败');
    });
  });

  describe('reset - 重置状态', () => {
    it('应该正确重置所有状态', () => {
      const {
        tasks,
        currentTask,
        loading,
        error,
        reset
      } = useTask();

      tasks.value = [{ id: '1', name: '测试' }] as any;
      currentTask.value = { id: '1' } as any;
      loading.value = true;
      error.value = '错误信息';

      reset();

      expect(tasks.value).toEqual([]);
      expect(currentTask.value).toBeNull();
      expect(loading.value).toBe(false);
      expect(error.value).toBeNull();
    });
  });
});
