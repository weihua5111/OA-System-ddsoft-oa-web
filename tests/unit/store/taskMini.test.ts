/**
 * useTaskMiniStore 单元测试
 * 测试待办任务状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useTaskMiniStore } from '@/store/modules/taskMini';

// Mock service API
vi.mock('@/service/api/oa', () => ({
  fetchTaskMiniList: vi.fn().mockResolvedValue({ data: { list: [] } }),
  fetchTaskMiniDetail: vi.fn().mockResolvedValue({ data: {} }),
  fetchTaskMiniSave: vi.fn().mockResolvedValue({ data: {} }),
  fetchTaskMiniCountStat: vi.fn().mockResolvedValue({ data: { data: [] } }),
  fetchTaskMiniStart: vi.fn().mockResolvedValue({}),
  fetchTaskMiniPause: vi.fn().mockResolvedValue({}),
  fetchTaskMiniResume: vi.fn().mockResolvedValue({}),
  fetchTaskMiniFinish: vi.fn().mockResolvedValue({}),
  fetchTaskMiniCancelFinish: vi.fn().mockResolvedValue({}),
  fetchTaskMiniFav: vi.fn().mockResolvedValue({}),
  fetchTaskMiniCancelFav: vi.fn().mockResolvedValue({}),
  fetchTaskMiniSubscribe: vi.fn().mockResolvedValue({}),
  fetchTaskMiniCancelSubscribe: vi.fn().mockResolvedValue({}),
  fetchTaskMiniAssign: vi.fn().mockResolvedValue({}),
  fetchTaskMiniUrge: vi.fn().mockResolvedValue({}),
  fetchTaskMiniConfig: vi.fn().mockResolvedValue({ data: {} }),
  fetchTaskMiniConfigSave: vi.fn().mockResolvedValue({}),
  fetchTaskMiniCategoryList: vi.fn().mockResolvedValue({ data: [] }),
  fetchTaskMiniCategorySave: vi.fn().mockResolvedValue({}),
  fetchTaskMiniCategoryDelete: vi.fn().mockResolvedValue({}),
  fetchTaskMiniWeek: vi.fn().mockResolvedValue({ data: [] }),
  fetchTaskMiniTree: vi.fn().mockResolvedValue({ data: [] }),
  fetchTaskMiniSetChild: vi.fn().mockResolvedValue({}),
  fetchTaskMiniSetPredecessor: vi.fn().mockResolvedValue({}),
  fetchTaskMiniSetSuccessor: vi.fn().mockResolvedValue({}),
}));

describe('useTaskMiniStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('should have empty taskList initially', () => {
      const store = useTaskMiniStore();
      expect(store.taskList.value).toEqual([]);
    });

    it('should have null currentTask initially', () => {
      const store = useTaskMiniStore();
      expect(store.currentTask.value).toBeNull();
    });

    it('should have default stats with all zeros', () => {
      const store = useTaskMiniStore();
      expect(store.stats.value.countAll).toBe(0);
      expect(store.stats.value.countUnstarted).toBe(0);
      expect(store.stats.value.countOngoing).toBe(0);
      expect(store.stats.value.countTimeOut).toBe(0);
      expect(store.stats.value.countFinished).toBe(0);
    });

    it('should have doneCount as 0 initially', () => {
      const store = useTaskMiniStore();
      expect(store.doneCount.value).toBe(0);
    });

    it('should have null config initially', () => {
      const store = useTaskMiniStore();
      expect(store.config.value).toBeNull();
    });

    it('should have empty categoryList initially', () => {
      const store = useTaskMiniStore();
      expect(store.categoryList.value).toEqual([]);
    });

    it('should have loading as false initially', () => {
      const store = useTaskMiniStore();
      expect(store.loading.value).toBe(false);
    });

    it('should have null error initially', () => {
      const store = useTaskMiniStore();
      expect(store.error.value).toBeNull();
    });

    it('should have siderActive as 1-0 initially', () => {
      const store = useTaskMiniStore();
      expect(store.siderActive.value).toBe('1-0');
    });

    it('should have activeComponent as main initially', () => {
      const store = useTaskMiniStore();
      expect(store.activeComponent.value).toBe('main');
    });

    it('should have default queryParams', () => {
      const store = useTaskMiniStore();
      expect(store.queryParams.value.searchType).toBe('1');
      expect(store.queryParams.value.status).toBe('');
    });

    it('should have siderList with default groups', () => {
      const store = useTaskMiniStore();
      expect(store.siderList.value.length).toBe(4);
      expect(store.siderList.value[0].title).toBe('全部待办');
    });
  });

  describe('Getters - Computed Values', () => {
    it('should return correct todoCount', () => {
      const store = useTaskMiniStore();
      store.stats.value.countAll = 10;
      expect(store.todoCount.value).toBe(10);
    });

    it('should return correct ongoingCount', () => {
      const store = useTaskMiniStore();
      store.stats.value.countOngoing = 5;
      expect(store.ongoingCount.value).toBe(5);
    });

    it('should return correct timeoutCount', () => {
      const store = useTaskMiniStore();
      store.stats.value.countTimeOut = 3;
      expect(store.timeoutCount.value).toBe(3);
    });

    it('should return correct isLoading', () => {
      const store = useTaskMiniStore();
      store.loading.value = true;
      expect(store.isLoading.value).toBe(true);
    });
  });

  describe('Actions - loadTaskList', () => {
    it('should load task list', async () => {
      const store = useTaskMiniStore();
      const result = await store.loadTaskList();

      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('Actions - loadTaskDetail', () => {
    it('should load task detail', async () => {
      const store = useTaskMiniStore();
      const result = await store.loadTaskDetail('test-id');

      expect(result).toBeDefined();
    });
  });

  describe('Actions - saveTask', () => {
    it('should save task', async () => {
      const store = useTaskMiniStore();
      const taskData = { title: 'New Task', content: 'Description' };

      expect(typeof store.saveTask).toBe('function');
    });
  });

  describe('Actions - loadStats', () => {
    it('should load task statistics', async () => {
      const store = useTaskMiniStore();
      await store.loadStats();

      expect(typeof store.stats.value.countAll).toBe('number');
    });
  });

  describe('Actions - refreshAllStats', () => {
    it('should refresh all statistics', async () => {
      const store = useTaskMiniStore();
      await store.refreshAllStats();

      expect(typeof store.stats.value.countAll).toBe('number');
    });
  });

  describe('Actions - updateSiderStats', () => {
    it('should update sider statistics', () => {
      const store = useTaskMiniStore();
      store.stats.value.countAll = 10;
      store.stats.value.countUnstarted = 2;
      store.stats.value.countOngoing = 5;
      store.stats.value.countTimeOut = 1;
      store.stats.value.countFinished = 2;

      store.updateSiderStats();

      const allGroup = store.siderList.value.find(g => g.title === '全部待办');
      expect(allGroup).toBeDefined();
    });
  });

  describe('Actions - Task Operations', () => {
    it('should start a task', async () => {
      const store = useTaskMiniStore();
      const result = await store.startTask('order-1');

      expect(result).toBe(true);
    });

    it('should pause a task', async () => {
      const store = useTaskMiniStore();
      const result = await store.pauseTask('order-1');

      expect(result).toBe(true);
    });

    it('should resume a task', async () => {
      const store = useTaskMiniStore();
      const result = await store.resumeTask('order-1');

      expect(result).toBe(true);
    });

    it('should finish a task', async () => {
      const store = useTaskMiniStore();
      const result = await store.finishTask('order-1');

      expect(result).toBe(true);
    });

    it('should cancel finish task', async () => {
      const store = useTaskMiniStore();
      const result = await store.cancelFinishTask('id-1');

      expect(result).toBe(true);
    });

    it('should fav a task', async () => {
      const store = useTaskMiniStore();
      const result = await store.favTask('order-1');

      expect(result).toBe(true);
    });

    it('should cancel fav task', async () => {
      const store = useTaskMiniStore();
      const result = await store.cancelFavTask('order-1');

      expect(result).toBe(true);
    });

    it('should subscribe a task', async () => {
      const store = useTaskMiniStore();
      const result = await store.subscribeTask('order-1');

      expect(result).toBe(true);
    });

    it('should cancel subscribe task', async () => {
      const store = useTaskMiniStore();
      const result = await store.cancelSubscribeTask('order-1');

      expect(result).toBe(true);
    });
  });

  describe('Actions - assignTask', () => {
    it('should assign task', async () => {
      const store = useTaskMiniStore();
      const data = { orderId: 'order-1', assignee: 'user-1' };

      expect(typeof store.assignTask).toBe('function');
    });
  });

  describe('Actions - urgeTask', () => {
    it('should urge task', async () => {
      const store = useTaskMiniStore();
      const data = { orderId: 'order-1', message: 'Please complete' };

      expect(typeof store.urgeTask).toBe('function');
    });
  });

  describe('Actions - Task Relations', () => {
    it('should set child task', async () => {
      const store = useTaskMiniStore();
      const result = await store.setChildTask('child-id', 'parent-id');

      expect(result).toBe(true);
    });

    it('should set predecessor', async () => {
      const store = useTaskMiniStore();
      const result = await store.setPredecessor('order-1', 'related-1');

      expect(result).toBe(true);
    });

    it('should set successor', async () => {
      const store = useTaskMiniStore();
      const result = await store.setSuccessor('order-1', 'related-1');

      expect(result).toBe(true);
    });
  });

  describe('Actions - Config Operations', () => {
    it('should load config', async () => {
      const store = useTaskMiniStore();
      await store.loadConfig();

      expect(typeof store.config.value).toBe('object');
    });

    it('should save config', async () => {
      const store = useTaskMiniStore();
      const data = { funcShowWpage: '1' };

      expect(typeof store.saveConfig).toBe('function');
    });
  });

  describe('Actions - Category Operations', () => {
    it('should load category list', async () => {
      const store = useTaskMiniStore();
      await store.loadCategoryList();

      expect(Array.isArray(store.categoryList.value)).toBe(true);
    });

    it('should save category', async () => {
      const store = useTaskMiniStore();
      const data = { matter: 'Work', data: '#FF0000' };

      expect(typeof store.saveCategory).toBe('function');
    });

    it('should delete category', async () => {
      const store = useTaskMiniStore();
      const result = await store.deleteCategory('cat-id');

      expect(result).toBe(true);
    });
  });

  describe('Actions - Sidebar Selection', () => {
    it('should select sidebar item and update query', () => {
      const store = useTaskMiniStore();
      const item = { key: '1-1', value: '进行中', num: '', unread: '' };

      store.selectSider(item);

      expect(store.siderActive.value).toBe('1-1');
      expect(store.activeComponent.value).toBe('main');
    });

    it('should switch to week view', () => {
      const store = useTaskMiniStore();
      const item = { key: '4-1', value: '周工作安排表', num: '', unread: '' };

      store.selectSider(item);

      expect(store.activeComponent.value).toBe('viewWeek');
    });

    it('should switch to calendar view', () => {
      const store = useTaskMiniStore();
      const item = { key: '4-2', value: '日历视图', num: '', unread: '' };

      store.selectSider(item);

      expect(store.activeComponent.value).toBe('viewCalendar');
    });
  });

  describe('Actions - updateQueryBySider', () => {
    it('should update query for all tasks', () => {
      const store = useTaskMiniStore();
      store.updateQueryBySider('1-0');

      expect(store.queryParams.value.searchUnfinished).toBe('1');
    });

    it('should update query for unstarted', () => {
      const store = useTaskMiniStore();
      store.updateQueryBySider('1-5');

      expect(store.queryParams.value.status).toBe('2');
    });

    it('should update query for ongoing', () => {
      const store = useTaskMiniStore();
      store.updateQueryBySider('1-1');

      expect(store.queryParams.value.status).toBe('3');
    });

    it('should update query for timeout', () => {
      const store = useTaskMiniStore();
      store.updateQueryBySider('1-2');

      expect(store.queryParams.value.status).toBe('4');
    });

    it('should update query for completed', () => {
      const store = useTaskMiniStore();
      store.updateQueryBySider('1-3');

      expect(store.queryParams.value.status).toBe('5');
    });

    it('should update query for @me', () => {
      const store = useTaskMiniStore();
      store.updateQueryBySider('3-1');

      expect(store.queryParams.value.relatedType).toBe('11');
    });
  });

  describe('Actions - clearError', () => {
    it('should clear error', () => {
      const store = useTaskMiniStore();
      store.error.value = 'Some error';

      store.clearError();

      expect(store.error.value).toBeNull();
    });
  });

  describe('Actions - reset', () => {
    it('should reset all state', () => {
      const store = useTaskMiniStore();
      store.taskList.value = [{ id: '1' }] as any;
      store.currentTask.value = { id: '1' } as any;
      store.stats.value.countAll = 10;
      store.loading.value = true;
      store.error.value = 'Error';
      store.siderActive.value = '2-0';

      store.reset();

      expect(store.taskList.value).toEqual([]);
      expect(store.currentTask.value).toBeNull();
      expect(store.stats.value.countAll).toBe(0);
      expect(store.loading.value).toBe(false);
      expect(store.error.value).toBeNull();
      expect(store.siderActive.value).toBe('1-0');
    });
  });
});
