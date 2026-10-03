/**
 * TaskMini 待办任务状态管理
 * @author chenweihua
 * @version 1.0.0
 */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  type TaskMini,
  type TaskMiniAssignDTO,
  type TaskMiniCategory,
  type TaskMiniConfig,
  type TaskMiniQuery,
  type TaskMiniSaveDTO,
  type TaskMiniUrgeDTO,
  fetchTaskMiniAssign,
  fetchTaskMiniCancelFav,
  fetchTaskMiniCancelFinish,
  fetchTaskMiniCancelSubscribe,
  fetchTaskMiniCategoryDelete,
  fetchTaskMiniCategoryList,
  fetchTaskMiniCategorySave,
  fetchTaskMiniConfig,
  fetchTaskMiniConfigSave,
  fetchTaskMiniCountStat,
  fetchTaskMiniDetail,
  fetchTaskMiniFav,
  fetchTaskMiniFinish,
  fetchTaskMiniList,
  fetchTaskMiniPause,
  fetchTaskMiniResume,
  fetchTaskMiniSave,
  fetchTaskMiniSetChild,
  fetchTaskMiniSetPredecessor,
  fetchTaskMiniSetSuccessor,
  fetchTaskMiniStart,
  fetchTaskMiniSubscribe,
  fetchTaskMiniTree,
  fetchTaskMiniUrge,
  fetchTaskMiniWeek
} from '@/service/api/oa';

/** TaskMini侧边栏项 */
export interface TaskMiniSiderItem {
  key: string;
  value: string;
  num: string;
  unread: string;
}

/** TaskMini侧边栏分组 */
export interface TaskMiniSiderGroup {
  title: string;
  children: TaskMiniSiderItem[];
}

/** TaskMini统计信息 */
export interface TaskMiniStats {
  countAll: number;
  countUnstarted: number;
  countOngoing: number;
  countTimeOut: number;
  countFinished: number;
  countAtMe: number;
  countCopyTo: number;
  countCopyBy: number;
  countCreateBy: number;
}

export const useTaskMiniStore = defineStore('taskMini', () => {
  // ==================== 状态 =====================

  /** 任务列表 */
  const taskList = ref<TaskMini[]>([]);

  /** 当前任务详情 */
  const currentTask = ref<TaskMini | null>(null);

  /** 任务统计 */
  const stats = ref<TaskMiniStats>({
    countAll: 0,
    countUnstarted: 0,
    countOngoing: 0,
    countTimeOut: 0,
    countFinished: 0,
    countAtMe: 0,
    countCopyTo: 0,
    countCopyBy: 0,
    countCreateBy: 0
  });

  /** 已完成任务数量 */
  const doneCount = ref(0);

  /** 用户配置 */
  const config = ref<TaskMiniConfig | null>(null);

  /** 日程分类列表 */
  const categoryList = ref<TaskMiniCategory[]>([]);

  /** 加载状态 */
  const loading = ref(false);

  /** 错误信息 */
  const error = ref<string | null>(null);

  /** 侧边栏激活项 */
  const siderActive = ref('1-0');

  /** 当前显示的组件 */
  const activeComponent = ref<'main' | 'viewWeek' | 'viewCalendar'>('main');

  /** 查询参数 */
  const queryParams = ref<TaskMiniQuery>({
    searchType: '1',
    status: '',
    relatedType: '',
    pageSize: 10
  });

  // ==================== 计算属性 =====================

  /** 待办总数 */
  const todoCount = computed(() => stats.value.countAll);

  /** 进行中数量 */
  const ongoingCount = computed(() => stats.value.countOngoing);

  /** 超时数量 */
  const timeoutCount = computed(() => stats.value.countTimeOut);

  /** 是否正在加载 */
  const isLoading = computed(() => loading.value);

  // ==================== 侧边栏数据 =====================

  /** 侧边栏数据 */
  const siderList = ref<TaskMiniSiderGroup[]>([
    {
      title: '全部待办',
      children: [
        { key: '1-0', value: '全部', num: '', unread: '' },
        { key: '1-5', value: '未开始', num: '', unread: '' },
        { key: '1-1', value: '进行中', num: '', unread: '' },
        { key: '1-2', value: '已超时', num: '', unread: '' },
        { key: '1-3', value: '已完成', num: '', unread: '' },
        { key: '1-4', value: '被指派', num: '', unread: '' }
      ]
    },
    {
      title: '我管理的',
      children: [
        { key: '2-0', value: '全部', num: '', unread: '' },
        { key: '2-5', value: '未开始', num: '', unread: '' },
        { key: '2-1', value: '进行中', num: '', unread: '' },
        { key: '2-2', value: '已超时', num: '', unread: '' },
        { key: '2-3', value: '已完成', num: '', unread: '' },
        { key: '2-4', value: '我新建', num: '', unread: '' }
      ]
    },
    {
      title: '@与分享',
      children: [
        { key: '3-1', value: '@我的', num: '', unread: '' },
        { key: '3-2', value: '我指派的', num: '', unread: '' },
        { key: '3-3', value: '分给我的', num: '', unread: '' }
      ]
    },
    {
      title: '查看视图',
      children: [
        { key: '4-1', value: '周工作计划表', num: '', unread: '' },
        { key: '4-2', value: '日历视图', num: '', unread: '' }
      ]
    }
  ]);

  // ==================== 方法 ====================

  /** 加载任务列表 */
  async function loadTaskList(params?: TaskMiniQuery) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchTaskMiniList(params);
      taskList.value = res.data?.list || [];
      return taskList.value;
    } catch (e: any) {
      error.value = e.message || '加载任务列表失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 加载任务详情 */
  async function loadTaskDetail(id: string) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchTaskMiniDetail(id);
      currentTask.value = res.data;
      return currentTask.value;
    } catch (e: any) {
      error.value = e.message || '加载任务详情失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 保存任务 */
  async function saveTask(data: TaskMiniSaveDTO) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchTaskMiniSave(data);
      return res.data;
    } catch (e: any) {
      error.value = e.message || '保存任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 加载任务统计 */
  async function loadStats(params?: { searcType?: string; relatedType?: string; readFlag?: string }) {
    error.value = null;
    try {
      const res = await fetchTaskMiniCountStat(params);
      if (res.data?.data?.[0]) {
        const data = res.data.data[0];
        stats.value = {
          countAll: data.countAll || 0,
          countUnstarted: data.countUnstarted || 0,
          countOngoing: data.countOngoing || 0,
          countTimeOut: data.countTimeOut || 0,
          countFinished: data.countFinished || 0,
          countAtMe: data.countAtMe || 0,
          countCopyTo: data.countCopyTo || 0,
          countCopyBy: data.countCopyBy || 0,
          countCreateBy: data.countCreateBy || 0
        };
      }
      return stats.value;
    } catch (e: any) {
      error.value = e.message || '加载任务统计失败';
      throw e;
    }
  }

  /** 刷新所有统计 */
  async function refreshAllStats() {
    await Promise.all([
      loadStats({ searcType: '1' }),
      loadStats({ searcType: '1', readFlag: '1' }),
      loadStats({ searcType: '1', relatedType: '1' }),
      loadStats({ searcType: '1', relatedType: '1', readFlag: '1' })
    ]);
  }

  /** 更新侧边栏统计 */
  function updateSiderStats() {
    // 全部待办
    const allGroup = siderList.value.find(g => g.title === '全部待办');
    if (allGroup) {
      allGroup.children.forEach(child => {
        if (child.value === '全部') child.num = String(stats.value.countAll);
        if (child.value === '未开始') child.num = String(stats.value.countUnstarted);
        if (child.value === '进行中') child.num = String(stats.value.countOngoing);
        if (child.value === '已超时') child.num = String(stats.value.countTimeOut);
        if (child.value === '已完成') child.num = String(stats.value.countFinished);
      });
    }
    // 我管理的
    const manageGroup = siderList.value.find(g => g.title === '我管理的');
    if (manageGroup) {
      manageGroup.children.forEach(child => {
        if (child.value === '全部') child.num = String(stats.value.countAll);
        if (child.value === '未开始') child.num = String(stats.value.countUnstarted);
        if (child.value === '进行中') child.num = String(stats.value.countOngoing);
        if (child.value === '已超时') child.num = String(stats.value.countTimeOut);
        if (child.value === '已完成') child.num = String(stats.value.countFinished);
        if (child.value === '我新建') child.num = String(stats.value.countCreateBy);
      });
    }
    // @与分享
    const shareGroup = siderList.value.find(g => g.title === '@与分享');
    if (shareGroup) {
      shareGroup.children.forEach(child => {
        if (child.value === '@我的') child.num = String(stats.value.countAtMe);
        if (child.value === '分给我的') child.num = String(stats.value.countCopyTo);
        if (child.value === '我指派的') child.num = String(stats.value.countCopyBy);
      });
    }
  }

  /** 开始任务 */
  async function startTask(orderId: string) {
    try {
      await fetchTaskMiniStart(orderId);
      return true;
    } catch (e: any) {
      error.value = e.message || '开始任务失败';
      throw e;
    }
  }

  /** 暂停任务 */
  async function pauseTask(orderId: string) {
    try {
      await fetchTaskMiniPause(orderId);
      return true;
    } catch (e: any) {
      error.value = e.message || '暂停任务失败';
      throw e;
    }
  }

  /** 继续任务 */
  async function resumeTask(orderId: string) {
    try {
      await fetchTaskMiniResume(orderId);
      return true;
    } catch (e: any) {
      error.value = e.message || '继续任务失败';
      throw e;
    }
  }

  /** 完成并删除 */
  async function finishTask(orderId: string) {
    try {
      await fetchTaskMiniFinish(orderId);
      return true;
    } catch (e: any) {
      error.value = e.message || '完成任务失败';
      throw e;
    }
  }

  /** 取消完成 */
  async function cancelFinishTask(id: string) {
    try {
      await fetchTaskMiniCancelFinish(id);
      return true;
    } catch (e: any) {
      error.value = e.message || '取消完成失败';
      throw e;
    }
  }

  /** 收藏任务 */
  async function favTask(orderId: string) {
    try {
      await fetchTaskMiniFav(orderId);
      return true;
    } catch (e: any) {
      error.value = e.message || '收藏任务失败';
      throw e;
    }
  }

  /** 取消收藏 */
  async function cancelFavTask(orderId: string) {
    try {
      await fetchTaskMiniCancelFav(orderId);
      return true;
    } catch (e: any) {
      error.value = e.message || '取消收藏失败';
      throw e;
    }
  }

  /** 订阅任务 */
  async function subscribeTask(orderId: string) {
    try {
      await fetchTaskMiniSubscribe(orderId);
      return true;
    } catch (e: any) {
      error.value = e.message || '订阅任务失败';
      throw e;
    }
  }

  /** 取消订阅 */
  async function cancelSubscribeTask(orderId: string) {
    try {
      await fetchTaskMiniCancelSubscribe(orderId);
      return true;
    } catch (e: any) {
      error.value = e.message || '取消订阅失败';
      throw e;
    }
  }

  /** 指派任务 */
  async function assignTask(data: TaskMiniAssignDTO) {
    try {
      await fetchTaskMiniAssign(data);
      return true;
    } catch (e: any) {
      error.value = e.message || '指派任务失败';
      throw e;
    }
  }

  /** 催办 */
  async function urgeTask(data: TaskMiniUrgeDTO) {
    try {
      await fetchTaskMiniUrge(data);
      return true;
    } catch (e: any) {
      error.value = e.message || '催办失败';
      throw e;
    }
  }

  /** 设置子任务 */
  async function setChildTask(id: string, parentId: string) {
    try {
      await fetchTaskMiniSetChild(id, parentId);
      return true;
    } catch (e: any) {
      error.value = e.message || '设置子任务失败';
      throw e;
    }
  }

  /** 设置前置任务 */
  async function setPredecessor(orderId: string, relatedId: string) {
    try {
      await fetchTaskMiniSetPredecessor(orderId, relatedId);
      return true;
    } catch (e: any) {
      error.value = e.message || '设置前置任务失败';
      throw e;
    }
  }

  /** 设置后置任务 */
  async function setSuccessor(orderId: string, relatedId: string) {
    try {
      await fetchTaskMiniSetSuccessor(orderId, relatedId);
      return true;
    } catch (e: any) {
      error.value = e.message || '设置后置任务失败';
      throw e;
    }
  }

  /** 加载用户配置 */
  async function loadConfig() {
    try {
      const res = await fetchTaskMiniConfig();
      config.value = res.data;
      return config.value;
    } catch (e: any) {
      error.value = e.message || '加载配置失败';
      throw e;
    }
  }

  /** 保存用户配置 */
  async function saveConfig(data: Partial<TaskMiniConfig>) {
    try {
      await fetchTaskMiniConfigSave(data);
      await loadConfig();
      return true;
    } catch (e: any) {
      error.value = e.message || '保存配置失败';
      throw e;
    }
  }

  /** 加载日程分类列表 */
  async function loadCategoryList() {
    try {
      const res = await fetchTaskMiniCategoryList();
      categoryList.value = (res.data || []).map((item: any) => ({
        id: item.id,
        title: item.matter,
        color: item.data,
        check: true
      }));
      return categoryList.value;
    } catch (e: any) {
      error.value = e.message || '加载分类列表失败';
      throw e;
    }
  }

  /** 保存日程分类 */
  async function saveCategory(data: { id?: string; matter: string; data: string }) {
    try {
      await fetchTaskMiniCategorySave(data);
      await loadCategoryList();
      return true;
    } catch (e: any) {
      error.value = e.message || '保存分类失败';
      throw e;
    }
  }

  /** 删除日程分类 */
  async function deleteCategory(id: string) {
    try {
      await fetchTaskMiniCategoryDelete(id);
      await loadCategoryList();
      return true;
    } catch (e: any) {
      error.value = e.message || '删除分类失败';
      throw e;
    }
  }

  /** 根据侧边栏选中项更新查询参数 */
  function updateQueryBySider(key: string) {
    const [group, type] = key.split('-');
    queryParams.value = {
      searchType: '1',
      status: '',
      relatedType: '',
      pageSize: config.value?.funcShowWpage === '1' ? 10 : -1
    };

    if (group === '1') {
      // 全部待办
      if (type === '0') {
        queryParams.value.status = '';
        queryParams.value.searchUnfinished = '1';
      } else if (type === '5') {
        queryParams.value.status = '2';
      } else if (type === '1') {
        queryParams.value.status = '3';
      } else if (type === '2') {
        queryParams.value.status = '4';
      } else if (type === '3') {
        queryParams.value.status = '5';
      }
    } else if (group === '2') {
      // 我管理的
      queryParams.value.relatedType = '1';
      if (type === '0') {
        queryParams.value.status = '';
        queryParams.value.searchUnfinished = '1';
      } else if (type === '5') {
        queryParams.value.status = '2';
      } else if (type === '1') {
        queryParams.value.status = '3';
      } else if (type === '2') {
        queryParams.value.status = '4';
      } else if (type === '3') {
        queryParams.value.status = '5';
      } else if (type === '4') {
        queryParams.value.relatedType = '4';
        queryParams.value.searchUnfinished = '1';
      }
    } else if (group === '3') {
      // @与分享
      if (type === '1') {
        queryParams.value.relatedType = '11';
        queryParams.value.searchUnfinished = '1';
      } else if (type === '2') {
        queryParams.value.joinType = '5';
        queryParams.value.searchUnfinished = '1';
      } else if (type === '3') {
        queryParams.value.joinType = '2';
        queryParams.value.searchUnfinished = '1';
      }
    }
  }

  /** 选择侧边栏项 */
  function selectSider(item: TaskMiniSiderItem) {
    siderActive.value = item.key;
    if (item.key.startsWith('1-') || item.key.startsWith('2-') || item.key.startsWith('3-')) {
      activeComponent.value = 'main';
      updateQueryBySider(item.key);
    } else if (item.key === '4-1') {
      activeComponent.value = 'viewWeek';
    } else if (item.key === '4-2') {
      activeComponent.value = 'viewCalendar';
    }
  }

  /** 清除错误 */
  function clearError() {
    error.value = null;
  }

  /** 重置状态 */
  function reset() {
    taskList.value = [];
    currentTask.value = null;
    stats.value = {
      countAll: 0,
      countUnstarted: 0,
      countOngoing: 0,
      countTimeOut: 0,
      countFinished: 0,
      countAtMe: 0,
      countCopyTo: 0,
      countCopyBy: 0,
      countCreateBy: 0
    };
    doneCount.value = 0;
    loading.value = false;
    error.value = null;
    siderActive.value = '1-0';
    activeComponent.value = 'main';
  }

  return {
    // 状态
    taskList,
    currentTask,
    stats,
    doneCount,
    config,
    categoryList,
    loading,
    error,
    siderActive,
    activeComponent,
    queryParams,
    siderList,
    // 计算属性
    todoCount,
    ongoingCount,
    timeoutCount,
    isLoading,
    // 方法
    loadTaskList,
    loadTaskDetail,
    saveTask,
    loadStats,
    refreshAllStats,
    updateSiderStats,
    startTask,
    pauseTask,
    resumeTask,
    finishTask,
    cancelFinishTask,
    favTask,
    cancelFavTask,
    subscribeTask,
    cancelSubscribeTask,
    assignTask,
    urgeTask,
    setChildTask,
    setPredecessor,
    setSuccessor,
    loadConfig,
    saveConfig,
    loadCategoryList,
    saveCategory,
    deleteCategory,
    updateQueryBySider,
    selectSider,
    clearError,
    reset
  };
});
