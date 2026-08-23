/**
 * useTaskStore 任务状态管理测试
 * 测试任务相关的状态管理和API调用
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useTaskStore } from '@/store/modules/task';

// Mock 依赖
vi.mock('@/service/api/workflow', () => ({
  fetchTodoTasks: vi.fn(),
  fetchDoneTasks: vi.fn(),
  fetchMyProcess: vi.fn(),
  fetchTaskCounts: vi.fn(),
  fetchTaskDetail: vi.fn(),
  fetchCompleteTask: vi.fn(),
  fetchDelegateTask: vi.fn(),
  fetchRejectTask: vi.fn()
}));

describe('useTaskStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化状态', () => {
    it('应该正确初始化 todoTasks', () => {
      const store = useTaskStore();
      expect(store.todoTasks.value).toEqual([]);
    });

    it('应该正确初始化 doneTasks', () => {
      const store = useTaskStore();
      expect(store.doneTasks.value).toEqual([]);
    });

    it('应该正确初始化 currentTask', () => {
      const store = useTaskStore();
      expect(store.currentTask.value).toBeNull();
    });

    it('应该正确初始化 taskCounts', () => {
      const store = useTaskStore();
      expect(store.taskCounts.value).toEqual({
        todoCount: 0,
        doneCount: 0,
        ccCount: 0,
        myApplyCount: 0,
        ccMeCount: 0
      });
    });

    it('应该正确初始化 loading', () => {
      const store = useTaskStore();
      expect(store.loading.value).toBe(false);
    });

    it('应该正确初始化 error', () => {
      const store = useTaskStore();
      expect(store.error.value).toBeNull();
    });
  });

  describe('计算属性', () => {
    it('todoCount 应该返回待办数量', () => {
      const store = useTaskStore();
      store.taskCounts.value.todoCount = 10;

      expect(store.todoCount.value).toBe(10);
    });

    it('doneCount 应该返回已办数量', () => {
      const store = useTaskStore();
      store.taskCounts.value.doneCount = 5;

      expect(store.doneCount.value).toBe(5);
    });

    it('isLoading 应该反映加载状态', () => {
      const store = useTaskStore();
      store.loading.value = true;

      expect(store.isLoading.value).toBe(true);
    });

    it('hasError 应该在有错误时返回 true', () => {
      const store = useTaskStore();
      store.error.value = 'Some error';

      expect(store.hasError.value).toBe(true);
    });
  });

  describe('loadTodoTasks 方法', () => {
    it('应该加载待办任务', async () => {
      const { fetchTodoTasks } = await import('@/service/api/workflow');
      const mockTasks = [{ taskId: '1', title: 'Task 1' }];
      (fetchTodoTasks as any).mockResolvedValue({ data: { list: mockTasks } });

      const store = useTaskStore();
      await store.loadTodoTasks();

      expect(store.todoTasks.value).toEqual(mockTasks);
    });

    it('应该设置 loading 状态', async () => {
      const { fetchTodoTasks } = await import('@/service/api/workflow');
      (fetchTodoTasks as any).mockImplementation(() => new Promise(r => setTimeout(r, 100)));

      const store = useTaskStore();
      const loadPromise = store.loadTodoTasks();

      expect(store.loading.value).toBe(true);

      await loadPromise;
      expect(store.loading.value).toBe(false);
    });
  });

  describe('loadDoneTasks 方法', () => {
    it('应该加载已办任务', async () => {
      const { fetchDoneTasks } = await import('@/service/api/workflow');
      const mockTasks = [{ taskId: '1', title: 'Done Task' }];
      (fetchDoneTasks as any).mockResolvedValue({ data: { list: mockTasks } });

      const store = useTaskStore();
      await store.loadDoneTasks();

      expect(store.doneTasks.value).toEqual(mockTasks);
    });
  });

  describe('loadTask 方法', () => {
    it('应该加载任务详情', async () => {
      const { fetchTaskDetail } = await import('@/service/api/workflow');
      const mockTask = { taskId: '1', title: 'Detail Task' };
      (fetchTaskDetail as any).mockResolvedValue({ data: mockTask });

      const store = useTaskStore();
      const result = await store.loadTask('1');

      expect(store.currentTask.value).toEqual(mockTask);
      expect(result).toEqual(mockTask);
    });
  });

  describe('loadTaskCounts 方法', () => {
    it('应该加载任务统计', async () => {
      const { fetchTaskCounts } = await import('@/service/api/workflow');
      const mockCounts = { todoCount: 10, doneCount: 5, ccCount: 3, myApplyCount: 2, ccMeCount: 1 };
      (fetchTaskCounts as any).mockResolvedValue({ data: mockCounts });

      const store = useTaskStore();
      await store.loadTaskCounts();

      expect(store.taskCounts.value).toEqual(mockCounts);
    });
  });

  describe('completeTask 方法', () => {
    it('应该完成任务', async () => {
      const { fetchCompleteTask } = await import('@/service/api/workflow');
      (fetchCompleteTask as any).mockResolvedValue({});

      const store = useTaskStore();
      const dto = { taskId: '1', action: 'approve' };

      const result = await store.completeTask(dto);

      expect(result).toBe(true);
      expect(fetchCompleteTask).toHaveBeenCalledWith(dto);
    });
  });

  describe('delegateTask 方法', () => {
    it('应该委托任务', async () => {
      const { fetchDelegateTask } = await import('@/service/api/workflow');
      (fetchDelegateTask as any).mockResolvedValue({});

      const store = useTaskStore();
      const dto = { taskId: '1', assignee: 'user2' };

      const result = await store.delegateTask(dto);

      expect(result).toBe(true);
    });
  });

  describe('rejectTask 方法', () => {
    it('应该退回任务', async () => {
      const { fetchRejectTask } = await import('@/service/api/workflow');
      (fetchRejectTask as any).mockResolvedValue({});

      const store = useTaskStore();
      const dto = { taskId: '1', reason: '不符合要求' };

      const result = await store.rejectTask(dto);

      expect(result).toBe(true);
    });
  });

  describe('clearError 方法', () => {
    it('应该清除错误信息', () => {
      const store = useTaskStore();
      store.error.value = 'Some error';

      store.clearError();

      expect(store.error.value).toBeNull();
    });
  });

  describe('reset 方法', () => {
    it('应该重置所有状态', () => {
      const store = useTaskStore();
      store.todoTasks.value = [{ taskId: '1' }];
      store.doneTasks.value = [{ taskId: '2' }];
      store.taskCounts.value.todoCount = 10;
      store.error.value = 'error';
      store.loading.value = true;

      store.reset();

      expect(store.todoTasks.value).toEqual([]);
      expect(store.doneTasks.value).toEqual([]);
      expect(store.taskCounts.value.todoCount).toBe(0);
      expect(store.error.value).toBeNull();
      expect(store.loading.value).toBe(false);
    });
  });

  describe('错误处理', () => {
    it('API 错误时应该设置 error', async () => {
      const { fetchTodoTasks } = await import('@/service/api/workflow');
      (fetchTodoTasks as any).mockRejectedValue(new Error('Network error'));

      const store = useTaskStore();

      await expect(store.loadTodoTasks()).rejects.toThrow('Network error');
      expect(store.error.value).toBe('Network error');
    });
  });
});
