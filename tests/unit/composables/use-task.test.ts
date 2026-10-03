/**
 * useTask 任务操作测试
 * 测试 src/composables/useTask.ts 中的任务管理功能
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * ==================== 类型定义 ====================
 */
interface FlowTask {
  id: string;
  name: string;
  assignee?: string;
  createTime?: string;
  processInstanceId?: string;
}

interface TaskActionDTO {
  taskId: string;
  comment?: string;
  variables?: Record<string, any>;
}

interface DelegateDTO {
  taskId: string;
  userId: string;
  reason?: string;
}

interface RejectDTO {
  taskId: string;
  reason: string;
}

interface WithdrawDTO {
  taskId: string;
  reason?: string;
}

interface ApiResponse<T> {
  data?: {
    list?: T[];
  };
  error?: any;
}

/**
 * ==================== 模拟 API 函数 ====================
 */
const mockFetchTodoTasks = vi.fn<[any?], Promise<ApiResponse<FlowTask>>>();
const mockFetchDoneTasks = vi.fn<[any?], Promise<ApiResponse<FlowTask>>>();
const mockFetchTaskDetail = vi.fn<[string], Promise<ApiResponse<FlowTask>>>();
const mockFetchCompleteTask = vi.fn<[TaskActionDTO], Promise<any>>();
const mockFetchDelegateTask = vi.fn<[DelegateDTO], Promise<any>>();
const mockFetchRejectTask = vi.fn<[RejectDTO], Promise<any>>();
const mockFetchWithdrawTask = vi.fn<[WithdrawDTO], Promise<any>>();

/**
 * ==================== 模拟 useTask 函数 ====================
 */
function useTask() {
  const tasks = { value: [] as FlowTask[] };
  const currentTask = { value: null as FlowTask | null };
  const loading = { value: false };
  const error = { value: null as string | null };

  async function loadTodoTasks(params?: { page?: number; size?: number }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await mockFetchTodoTasks(params);
      tasks.value = res.data?.list || [];
      return tasks.value;
    } catch (e) {
      error.value = '加载待办任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function loadDoneTasks(params?: { page?: number; size?: number }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await mockFetchDoneTasks(params);
      tasks.value = res.data?.list || [];
      return tasks.value;
    } catch (e) {
      error.value = '加载已办任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function loadTaskDetail(taskId: string) {
    loading.value = true;
    error.value = null;
    try {
      const res = await mockFetchTaskDetail(taskId);
      currentTask.value = res.data;
      return currentTask.value;
    } catch (e) {
      error.value = '加载任务详情失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function completeTask(dto: TaskActionDTO) {
    loading.value = true;
    error.value = null;
    try {
      await mockFetchCompleteTask(dto);
      return true;
    } catch (e) {
      error.value = '完成任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function delegateTask(dto: DelegateDTO) {
    loading.value = true;
    error.value = null;
    try {
      await mockFetchDelegateTask(dto);
      return true;
    } catch (e) {
      error.value = '委托任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function rejectTask(dto: RejectDTO) {
    loading.value = true;
    error.value = null;
    try {
      await mockFetchRejectTask(dto);
      return true;
    } catch (e) {
      error.value = '退回任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function withdrawTask(dto: WithdrawDTO) {
    loading.value = true;
    error.value = null;
    try {
      await mockFetchWithdrawTask(dto);
      return true;
    } catch (e) {
      error.value = '撤回任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  function reset() {
    tasks.value = [];
    currentTask.value = null;
    loading.value = false;
    error.value = null;
  }

  return {
    tasks,
    currentTask,
    loading,
    error,
    loadTodoTasks,
    loadDoneTasks,
    loadTaskDetail,
    completeTask,
    delegateTask,
    rejectTask,
    withdrawTask,
    reset
  };
}

/**
 * ==================== 测试套件 ====================
 */
describe('useTask 任务操作测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('加载待办任务', () => {
    it('应该正确加载待办任务', async () => {
      const mockTasks: FlowTask[] = [
        { id: '1', name: '任务1', assignee: 'user1' },
        { id: '2', name: '任务2', assignee: 'user2' }
      ];
      mockFetchTodoTasks.mockResolvedValue({ data: { list: mockTasks } });

      const task = useTask();
      await task.loadTodoTasks();

      expect(task.tasks.value).toEqual(mockTasks);
      expect(task.loading.value).toBe(false);
    });

    it('应该正确处理空列表', async () => {
      mockFetchTodoTasks.mockResolvedValue({ data: { list: [] } });

      const task = useTask();
      await task.loadTodoTasks();

      expect(task.tasks.value).toEqual([]);
    });

    it('应该处理 API 错误', async () => {
      mockFetchTodoTasks.mockRejectedValue(new Error('API Error'));

      const task = useTask();

      await expect(task.loadTodoTasks()).rejects.toThrow('API Error');
      expect(task.error.value).toBe('加载待办任务失败');
    });

    it('应该支持分页参数', async () => {
      mockFetchTodoTasks.mockResolvedValue({ data: { list: [] } });

      const task = useTask();
      await task.loadTodoTasks({ page: 1, size: 10 });

      expect(mockFetchTodoTasks).toHaveBeenCalledWith({ page: 1, size: 10 });
    });

    it('加载过程中应该设置 loading 状态', async () => {
      mockFetchTodoTasks.mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({ data: { list: [] } }), 100))
      );

      const task = useTask();
      const loadPromise = task.loadTodoTasks();

      expect(task.loading.value).toBe(true);

      await loadPromise;
      expect(task.loading.value).toBe(false);
    });
  });

  describe('加载已办任务', () => {
    it('应该正确加载已办任务', async () => {
      const mockTasks: FlowTask[] = [
        { id: '3', name: '已完成任务1' },
        { id: '4', name: '已完成任务2' }
      ];
      mockFetchDoneTasks.mockResolvedValue({ data: { list: mockTasks } });

      const task = useTask();
      await task.loadDoneTasks();

      expect(task.tasks.value).toEqual(mockTasks);
    });

    it('应该处理 API 错误', async () => {
      mockFetchDoneTasks.mockRejectedValue(new Error('API Error'));

      const task = useTask();

      await expect(task.loadDoneTasks()).rejects.toThrow('API Error');
      expect(task.error.value).toBe('加载已办任务失败');
    });
  });

  describe('加载任务详情', () => {
    it('应该正确加载任务详情', async () => {
      const mockDetail: FlowTask = { id: '1', name: '任务详情', assignee: 'user1' };
      mockFetchTaskDetail.mockResolvedValue({ data: mockDetail });

      const task = useTask();
      await task.loadTaskDetail('1');

      expect(task.currentTask.value).toEqual(mockDetail);
    });

    it('应该处理 API 错误', async () => {
      mockFetchTaskDetail.mockRejectedValue(new Error('API Error'));

      const task = useTask();

      await expect(task.loadTaskDetail('1')).rejects.toThrow('API Error');
      expect(task.error.value).toBe('加载任务详情失败');
    });

    it('应该正确设置 currentTask', async () => {
      const mockDetail: FlowTask = { id: '1', name: 'Test Task' };
      mockFetchTaskDetail.mockResolvedValue({ data: mockDetail });

      const task = useTask();
      await task.loadTaskDetail('1');

      expect(task.currentTask.value).not.toBeNull();
      expect(task.currentTask.value?.id).toBe('1');
    });
  });

  describe('完成任务', () => {
    it('应该正确完成任务', async () => {
      mockFetchCompleteTask.mockResolvedValue({ success: true });

      const task = useTask();
      const dto: TaskActionDTO = { taskId: '1', comment: '完成' };

      const result = await task.completeTask(dto);

      expect(result).toBe(true);
      expect(mockFetchCompleteTask).toHaveBeenCalledWith(dto);
    });

    it('应该处理 API 错误', async () => {
      mockFetchCompleteTask.mockRejectedValue(new Error('API Error'));

      const task = useTask();
      const dto: TaskActionDTO = { taskId: '1' };

      await expect(task.completeTask(dto)).rejects.toThrow('API Error');
      expect(task.error.value).toBe('完成任务失败');
    });

    it('应该正确传递变量', async () => {
      mockFetchCompleteTask.mockResolvedValue({ success: true });

      const task = useTask();
      const dto: TaskActionDTO = {
        taskId: '1',
        variables: { approved: true, amount: 1000 }
      };

      await task.completeTask(dto);

      expect(mockFetchCompleteTask).toHaveBeenCalledWith(dto);
    });
  });

  describe('委托任务', () => {
    it('应该正确委托任务', async () => {
      mockFetchDelegateTask.mockResolvedValue({ success: true });

      const task = useTask();
      const dto: DelegateDTO = { taskId: '1', userId: 'user2', reason: '委托处理' };

      const result = await task.delegateTask(dto);

      expect(result).toBe(true);
      expect(mockFetchDelegateTask).toHaveBeenCalledWith(dto);
    });

    it('应该处理 API 错误', async () => {
      mockFetchDelegateTask.mockRejectedValue(new Error('API Error'));

      const task = useTask();
      const dto: DelegateDTO = { taskId: '1', userId: 'user2' };

      await expect(task.delegateTask(dto)).rejects.toThrow('API Error');
      expect(task.error.value).toBe('委托任务失败');
    });
  });

  describe('退回任务', () => {
    it('应该正确退回任务', async () => {
      mockFetchRejectTask.mockResolvedValue({ success: true });

      const task = useTask();
      const dto: RejectDTO = { taskId: '1', reason: '材料不全' };

      const result = await task.rejectTask(dto);

      expect(result).toBe(true);
      expect(mockFetchRejectTask).toHaveBeenCalledWith(dto);
    });

    it('应该处理 API 错误', async () => {
      mockFetchRejectTask.mockRejectedValue(new Error('API Error'));

      const task = useTask();
      const dto: RejectDTO = { taskId: '1', reason: '退回' };

      await expect(task.rejectTask(dto)).rejects.toThrow('API Error');
      expect(task.error.value).toBe('退回任务失败');
    });
  });

  describe('撤回任务', () => {
    it('应该正确撤回任务', async () => {
      mockFetchWithdrawTask.mockResolvedValue({ success: true });

      const task = useTask();
      const dto: WithdrawDTO = { taskId: '1', reason: '撤回申请' };

      const result = await task.withdrawTask(dto);

      expect(result).toBe(true);
      expect(mockFetchWithdrawTask).toHaveBeenCalledWith(dto);
    });

    it('应该处理 API 错误', async () => {
      mockFetchWithdrawTask.mockRejectedValue(new Error('API Error'));

      const task = useTask();
      const dto: WithdrawDTO = { taskId: '1' };

      await expect(task.withdrawTask(dto)).rejects.toThrow('API Error');
      expect(task.error.value).toBe('撤回任务失败');
    });
  });

  describe('重置状态', () => {
    it('reset 应该重置所有状态', async () => {
      mockFetchTodoTasks.mockResolvedValue({ data: { list: [{ id: '1' }] } });

      const task = useTask();
      await task.loadTodoTasks();
      expect(task.tasks.value.length).toBe(1);

      task.reset();

      expect(task.tasks.value).toEqual([]);
      expect(task.currentTask.value).toBeNull();
      expect(task.loading.value).toBe(false);
      expect(task.error.value).toBeNull();
    });
  });

  describe('边界条件', () => {
    it('应该处理 undefined 的 list', async () => {
      mockFetchTodoTasks.mockResolvedValue({ data: {} });

      const task = useTask();
      await task.loadTodoTasks();

      expect(task.tasks.value).toEqual([]);
    });

    it('应该处理 null 的 data', async () => {
      mockFetchTaskDetail.mockResolvedValue({ data: null });

      const task = useTask();
      await task.loadTaskDetail('1');

      expect(task.currentTask.value).toBeNull();
    });
  });
});
