/**
 * 任务相关 API 包装
 * 提供任务操作的组合式函数
 */
import { ref, computed } from 'vue';
import {
  fetchTodoTasks,
  fetchDoneTasks,
  fetchTaskDetail,
  fetchCompleteTask,
  fetchDelegateTask,
  fetchRejectTask,
  fetchWithdrawTask
} from '@/service/api/workflow';
import type {
  FlowTask,
  TaskActionDTO,
  DelegateDTO,
  RejectDTO,
  WithdrawDTO
} from '@/service/api/workflow/types';

/** 任务列表相关状态 */
export function useTask() {
  const tasks = ref<FlowTask[]>([]);
  const currentTask = ref<FlowTask | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  /** 加载待办任务 */
  async function loadTodoTasks(params?: { page?: number; size?: number }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchTodoTasks(params);
      tasks.value = res.data?.list || [];
      return tasks.value;
    } catch (e) {
      error.value = '加载待办任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 加载已办任务 */
  async function loadDoneTasks(params?: { page?: number; size?: number }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchDoneTasks(params);
      tasks.value = res.data?.list || [];
      return tasks.value;
    } catch (e) {
      error.value = '加载已办任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 加载任务详情 */
  async function loadTaskDetail(taskId: string) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchTaskDetail(taskId);
      currentTask.value = res.data;
      return currentTask.value;
    } catch (e) {
      error.value = '加载任务详情失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 完成任务 */
  async function completeTask(dto: TaskActionDTO) {
    loading.value = true;
    error.value = null;
    try {
      await fetchCompleteTask(dto);
      return true;
    } catch (e) {
      error.value = '完成任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 委托任务 */
  async function delegateTask(dto: DelegateDTO) {
    loading.value = true;
    error.value = null;
    try {
      await fetchDelegateTask(dto);
      return true;
    } catch (e) {
      error.value = '委托任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 退回任务 */
  async function rejectTask(dto: RejectDTO) {
    loading.value = true;
    error.value = null;
    try {
      await fetchRejectTask(dto);
      return true;
    } catch (e) {
      error.value = '退回任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 撤回任务 */
  async function withdrawTask(dto: WithdrawDTO) {
    loading.value = true;
    error.value = null;
    try {
      await fetchWithdrawTask(dto);
      return true;
    } catch (e) {
      error.value = '撤回任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 重置状态 */
  function reset() {
    tasks.value = [];
    currentTask.value = null;
    loading.value = false;
    error.value = null;
  }

  return {
    tasks: computed(() => tasks.value),
    currentTask: computed(() => currentTask.value),
    loading: computed(() => loading.value),
    error: computed(() => error.value),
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
