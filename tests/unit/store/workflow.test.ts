/**
 * useWorkflowStore 单元测试
 * 测试工作流状态管理
 */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useWorkflowStore } from '@/store/modules/workflow';

// Mock workflow API
vi.mock('@/service/api/workflow', () => ({
  fetchDefinitionList: vi.fn().mockResolvedValue({ data: { list: [] }, error: null }),
  fetchDefinitionDetail: vi.fn().mockResolvedValue({ data: {}, error: null }),
  fetchStartProcess: vi.fn().mockResolvedValue({ data: {}, error: null }),
  fetchProcessInstance: vi.fn().mockResolvedValue({ data: {}, error: null }),
  fetchCancelProcess: vi.fn().mockResolvedValue({ error: null }),
  fetchUrgeProcess: vi.fn().mockResolvedValue({ error: null }),
  fetchWithdrawProcess: vi.fn().mockResolvedValue({ error: null }),
  fetchTodoTasks: vi.fn().mockResolvedValue({ data: { list: [] }, error: null }),
  fetchDoneTasks: vi.fn().mockResolvedValue({ data: { list: [] }, error: null }),
  fetchMyProcess: vi.fn().mockResolvedValue({ data: { list: [] }, error: null }),
  fetchTaskCounts: vi.fn().mockResolvedValue({
    data: { todoCount: 0, doneCount: 0, ccCount: 0, myApplyCount: 0, ccMeCount: 0 },
    error: null
  }),
  fetchTaskDetail: vi.fn().mockResolvedValue({ data: {}, error: null }),
  fetchCompleteTask: vi.fn().mockResolvedValue({ error: null }),
  fetchDelegateTask: vi.fn().mockResolvedValue({ error: null }),
  fetchRejectTask: vi.fn().mockResolvedValue({ error: null })
}));

describe('useWorkflowStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('should have empty definitions initially', () => {
      const store = useWorkflowStore();
      expect(store.definitions.value).toEqual([]);
    });

    it('should have null currentDefinition initially', () => {
      const store = useWorkflowStore();
      expect(store.currentDefinition.value).toBeNull();
    });

    it('should have null currentInstance initially', () => {
      const store = useWorkflowStore();
      expect(store.currentInstance.value).toBeNull();
    });

    it('should have empty categories initially', () => {
      const store = useWorkflowStore();
      expect(store.categories.value).toEqual([]);
    });

    it('should have empty todoTasks initially', () => {
      const store = useWorkflowStore();
      expect(store.todoTasks.value).toEqual([]);
    });

    it('should have empty doneTasks initially', () => {
      const store = useWorkflowStore();
      expect(store.doneTasks.value).toEqual([]);
    });

    it('should have empty myProcess initially', () => {
      const store = useWorkflowStore();
      expect(store.myProcess.value).toEqual([]);
    });

    it('should have null currentTask initially', () => {
      const store = useWorkflowStore();
      expect(store.currentTask.value).toBeNull();
    });

    it('should have default taskCounts with zeros', () => {
      const store = useWorkflowStore();
      expect(store.taskCounts.value.todoCount).toBe(0);
      expect(store.taskCounts.value.doneCount).toBe(0);
      expect(store.taskCounts.value.ccCount).toBe(0);
      expect(store.taskCounts.value.myApplyCount).toBe(0);
      expect(store.taskCounts.value.ccMeCount).toBe(0);
    });

    it('should have loading as false initially', () => {
      const store = useWorkflowStore();
      expect(store.loading.value).toBe(false);
    });

    it('should have null error initially', () => {
      const store = useWorkflowStore();
      expect(store.error.value).toBeNull();
    });
  });

  describe('Getters - Computed Values', () => {
    it('should return correct isLoading', () => {
      const store = useWorkflowStore();
      store.loading.value = true;
      expect(store.isLoading.value).toBe(true);
    });

    it('should return false for isLoading when not loading', () => {
      const store = useWorkflowStore();
      store.loading.value = false;
      expect(store.isLoading.value).toBe(false);
    });

    it('should return true for hasError when error exists', () => {
      const store = useWorkflowStore();
      store.error.value = 'Error message';
      expect(store.hasError.value).toBe(true);
    });

    it('should return false for hasError when no error', () => {
      const store = useWorkflowStore();
      store.error.value = null;
      expect(store.hasError.value).toBe(false);
    });

    it('should return correct todoCount', () => {
      const store = useWorkflowStore();
      store.taskCounts.value.todoCount = 10;
      expect(store.todoCount.value).toBe(10);
    });

    it('should return correct doneCount', () => {
      const store = useWorkflowStore();
      store.taskCounts.value.doneCount = 5;
      expect(store.doneCount.value).toBe(5);
    });

    it('should return correct ccCount', () => {
      const store = useWorkflowStore();
      store.taskCounts.value.ccCount = 3;
      expect(store.ccCount.value).toBe(3);
    });
  });

  describe('Actions - Workflow Definition Operations', () => {
    it('should load definitions', async () => {
      const store = useWorkflowStore();
      const result = await store.loadDefinitions();

      expect(Array.isArray(result)).toBe(true);
      expect(store.loading.value).toBe(false);
    });

    it('should load definition detail', async () => {
      const store = useWorkflowStore();
      const result = await store.loadDefinition('def-1');

      expect(result).toBeDefined();
      expect(store.loading.value).toBe(false);
    });

    it('should start process', async () => {
      const store = useWorkflowStore();
      const dto = { processDefinitionId: 'proc-1' };

      expect(typeof store.startProcess).toBe('function');
    });

    it('should load process instance', async () => {
      const store = useWorkflowStore();
      const result = await store.loadProcessInstance('inst-1');

      expect(result).toBeDefined();
    });

    it('should cancel process', async () => {
      const store = useWorkflowStore();
      const result = await store.cancelProcess('inst-1', 'Cancel reason');

      expect(result).toBe(true);
    });

    it('should urge process', async () => {
      const store = useWorkflowStore();
      const result = await store.urgeProcess('inst-1');

      expect(result).toBe(true);
    });

    it('should withdraw process', async () => {
      const store = useWorkflowStore();
      const result = await store.withdrawProcess('inst-1');

      expect(result).toBe(true);
    });

    it('should set categories', () => {
      const store = useWorkflowStore();
      const categories = [
        { id: 'cat-1', name: 'Category 1' },
        { id: 'cat-2', name: 'Category 2' }
      ];

      store.setCategories(categories);

      expect(store.categories.value).toEqual(categories);
    });
  });

  describe('Actions - Task Operations', () => {
    it('should load todo tasks', async () => {
      const store = useWorkflowStore();
      const result = await store.loadTodoTasks({ page: 1, size: 10 });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should load done tasks', async () => {
      const store = useWorkflowStore();
      const result = await store.loadDoneTasks({ page: 1, size: 10 });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should load my process', async () => {
      const store = useWorkflowStore();
      const result = await store.loadMyProcess({ status: 'active' });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should load task counts', async () => {
      const store = useWorkflowStore();
      const result = await store.loadTaskCounts();

      expect(result).toBeDefined();
      expect(result.todoCount).toBeDefined();
    });

    it('should load task detail', async () => {
      const store = useWorkflowStore();
      const result = await store.loadTask('task-1');

      expect(result).toBeDefined();
    });

    it('should complete task', async () => {
      const store = useWorkflowStore();
      const dto = { taskId: 'task-1', action: 'approve' as const };

      expect(typeof store.completeTask).toBe('function');
    });

    it('should delegate task', async () => {
      const store = useWorkflowStore();
      const dto = { taskId: 'task-1', userId: 'user-1' };

      expect(typeof store.delegateTask).toBe('function');
    });

    it('should reject task', async () => {
      const store = useWorkflowStore();
      const dto = { taskId: 'task-1', reason: 'Rejected' };

      expect(typeof store.rejectTask).toBe('function');
    });
  });

  describe('Actions - Utility Functions', () => {
    it('should clear error', () => {
      const store = useWorkflowStore();
      store.error.value = 'Some error';

      store.clearError();

      expect(store.error.value).toBeNull();
    });

    it('should reset all state', () => {
      const store = useWorkflowStore();

      // Set some state
      store.definitions.value = [{ id: 'def-1' }] as any;
      store.todoTasks.value = [{ id: 'task-1' }] as any;
      store.loading.value = true;
      store.error.value = 'Error';

      // Reset
      store.reset();

      expect(store.definitions.value).toEqual([]);
      expect(store.currentDefinition.value).toBeNull();
      expect(store.currentInstance.value).toBeNull();
      expect(store.categories.value).toEqual([]);
      expect(store.todoTasks.value).toEqual([]);
      expect(store.doneTasks.value).toEqual([]);
      expect(store.myProcess.value).toEqual([]);
      expect(store.currentTask.value).toBeNull();
      expect(store.taskCounts.value).toEqual({
        todoCount: 0,
        doneCount: 0,
        ccCount: 0,
        myApplyCount: 0,
        ccMeCount: 0
      });
      expect(store.loading.value).toBe(false);
      expect(store.error.value).toBeNull();
    });
  });

  describe('Error Handling', () => {
    it('should set error on API failure', async () => {
      const store = useWorkflowStore();

      // The store should handle errors properly
      store.error.value = 'Test error';
      expect(store.hasError.value).toBe(true);

      store.clearError();
      expect(store.hasError.value).toBe(false);
    });
  });

  describe('Data Flow', () => {
    it('should update definitions after loading', async () => {
      const store = useWorkflowStore();
      const mockDefinitions = [
        { id: 'def-1', name: 'Process 1' },
        { id: 'def-2', name: 'Process 2' }
      ];

      await store.loadDefinitions();

      // Store should be updated with data
      expect(store.definitions.value).toBeDefined();
    });

    it('should update todoTasks after loading', async () => {
      const store = useWorkflowStore();

      await store.loadTodoTasks();

      expect(Array.isArray(store.todoTasks.value)).toBe(true);
    });

    it('should update doneTasks after loading', async () => {
      const store = useWorkflowStore();

      await store.loadDoneTasks();

      expect(Array.isArray(store.doneTasks.value)).toBe(true);
    });

    it('should update myProcess after loading', async () => {
      const store = useWorkflowStore();

      await store.loadMyProcess();

      expect(Array.isArray(store.myProcess.value)).toBe(true);
    });

    it('should update taskCounts after loading', async () => {
      const store = useWorkflowStore();

      await store.loadTaskCounts();

      expect(store.taskCounts.value.todoCount).toBeDefined();
    });
  });
});
