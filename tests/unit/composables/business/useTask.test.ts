/**
 * useTask Hook 测试
 * 测试任务相关功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('useTask Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useTask hook', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task).toBeDefined();
      expect(task.tasks).toBeDefined();
      expect(task.currentTask).toBeDefined();
      expect(task.loading).toBeDefined();
      expect(task.error).toBeDefined();
      expect(task.loadTodoTasks).toBeDefined();
      expect(task.loadDoneTasks).toBeDefined();
      expect(task.loadTaskDetail).toBeDefined();
      expect(task.completeTask).toBeDefined();
      expect(task.delegateTask).toBeDefined();
      expect(task.rejectTask).toBeDefined();
      expect(task.withdrawTask).toBeDefined();
      expect(task.reset).toBeDefined();
    });

    it('初始 tasks 应该为空数组', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.tasks.value).toEqual([]);
    });

    it('初始 currentTask 应该为 null', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.currentTask.value).toBeNull();
    });

    it('初始 loading 应该为 false', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.loading.value).toBe(false);
    });

    it('初始 error 应该为 null', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.error.value).toBeNull();
    });
  });

  describe('loadTodoTasks - 加载待办任务', () => {
    it('应该能调用 loadTodoTasks', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.loadTodoTasks).toBeInstanceOf(Function);
    });
  });

  describe('loadDoneTasks - 加载已办任务', () => {
    it('应该能调用 loadDoneTasks', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.loadDoneTasks).toBeInstanceOf(Function);
    });
  });

  describe('loadTaskDetail - 加载任务详情', () => {
    it('应该能调用 loadTaskDetail', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.loadTaskDetail).toBeInstanceOf(Function);
    });
  });

  describe('completeTask - 完成任务', () => {
    it('应该能调用 completeTask', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.completeTask).toBeInstanceOf(Function);
    });
  });

  describe('delegateTask - 委托任务', () => {
    it('应该能调用 delegateTask', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.delegateTask).toBeInstanceOf(Function);
    });
  });

  describe('rejectTask - 退回任务', () => {
    it('应该能调用 rejectTask', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.rejectTask).toBeInstanceOf(Function);
    });
  });

  describe('withdrawTask - 撤回任务', () => {
    it('应该能调用 withdrawTask', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.withdrawTask).toBeInstanceOf(Function);
    });
  });

  describe('reset - 重置状态', () => {
    it('应该能调用 reset', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      expect(task.reset).toBeInstanceOf(Function);
    });

    it('reset 后应该清空所有状态', async () => {
      const { useTask } = await import('@/composables/useTask');
      const task = useTask();

      task.reset();

      expect(task.tasks.value).toEqual([]);
      expect(task.currentTask.value).toBeNull();
      expect(task.loading.value).toBe(false);
      expect(task.error.value).toBeNull();
    });
  });
});
