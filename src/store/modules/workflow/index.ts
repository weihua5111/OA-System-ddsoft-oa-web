/**
 * 工作流统一 Store
 * @description 合并 workflow + task 为统一的工作流状态管理
 * @date 2026-04-09
 *
 * 【合并说明】
 * - 来自 workflow.ts：流程定义、实例、启动、撤销、催办
 * - 来自 task.ts：待办、已办、我的申请、任务操作（审批、委托、退回）
 * - 两个模块共用 @/service/api/workflow，故合并为一个 store
 */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  fetchCancelProcess,
  fetchCompleteTask,
  fetchDefinitionDetail,
  fetchDefinitionList,
  fetchDelegateTask,
  fetchDoneTasks,
  fetchMyProcess,
  fetchProcessInstance,
  fetchRejectTask,
  fetchStartProcess,
  fetchTaskCounts,
  fetchTaskDetail,
  fetchTodoTasks,
  fetchUrgeProcess,
  fetchWithdrawProcess
} from '@/service/api/workflow';
import type {
  FlowCategory,
  FlowDefinition,
  FlowInstance,
  FlowTask,
  FlowTaskCount,
  RejectDTO,
  StartProcessDTO,
  TaskActionDTO
} from './types';

export const useWorkflowStore = defineStore('workflow', () => {
  // 工作流状态

  const definitions = ref<FlowDefinition[]>([]);
  const currentDefinition = ref<FlowDefinition | null>(null);
  const currentInstance = ref<FlowInstance | null>(null);
  const categories = ref<FlowCategory[]>([]);

  // 任务状态

  const todoTasks = ref<FlowTask[]>([]);
  const doneTasks = ref<FlowTask[]>([]);
  const myProcess = ref<FlowTask[]>([]);
  const currentTask = ref<FlowTask | null>(null);
  const taskCounts = ref<FlowTaskCount>({
    todoCount: 0,
    doneCount: 0,
    ccCount: 0,
    myApplyCount: 0,
    ccMeCount: 0
  });

  // 共享状态

  const loading = ref(false);
  const error = ref<string | null>(null);

  // 计算属性

  const isLoading = computed(() => loading.value);
  const hasError = computed(() => error.value !== null);
  const todoCount = computed(() => taskCounts.value.todoCount);
  const doneCount = computed(() => taskCounts.value.doneCount);
  const ccCount = computed(() => taskCounts.value.ccCount);

  // 工作流方法

  async function loadDefinitions(params?: { categoryId?: string; keyword?: string }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchDefinitionList(params);
      // API 元素类型与 store 本地宽松类型（索引签名）存在差异，断言保持运行时赋值不变
      definitions.value = (res.data?.list || []) as unknown as FlowDefinition[];
      return definitions.value;
    } catch (e: any) {
      error.value = e.message || '加载流程定义列表失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function loadDefinition(id: string) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchDefinitionDetail(id);
      currentDefinition.value = res.data as FlowDefinition | null;
      return currentDefinition.value;
    } catch (e: any) {
      error.value = e.message || '加载流程定义详情失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function startProcess(dto: StartProcessDTO) {
    loading.value = true;
    error.value = null;
    try {
      // store 本地 StartProcessDTO(processDefinitionId) 与 API StartProcessParams(procId) 不同，
      // 历史原样透传，仅断言，不做字段映射。
      const res = await fetchStartProcess(dto as unknown as Parameters<typeof fetchStartProcess>[0]);
      return res.data;
    } catch (e: any) {
      error.value = e.message || '启动流程失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function loadProcessInstance(id: string) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchProcessInstance(id);
      currentInstance.value = res.data as FlowInstance | null;
      return currentInstance.value;
    } catch (e: any) {
      error.value = e.message || '获取流程实例失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function cancelProcess(instanceId: string, reason?: string) {
    error.value = null;
    try {
      // instId 是路径参数、reason 放请求体，签名是两个位置参数，不是一个对象
      await fetchCancelProcess(instanceId, reason);
      return true;
    } catch (e: any) {
      error.value = e.message || '撤销流程失败';
      throw e;
    }
  }

  async function urgeProcess(instanceId: string) {
    error.value = null;
    try {
      // 字段名必须是 instId，后端 ProcessUrgeDTO 校验的是 instId，误传 instanceId 会 400
      await fetchUrgeProcess({ instId: instanceId });
      return true;
    } catch (e: any) {
      error.value = e.message || '催办流程失败';
      throw e;
    }
  }

  async function withdrawProcess(instanceId: string, opinion?: string) {
    error.value = null;
    try {
      // 后端校验的是 instId，误传 instanceId 会让请求体里没有该字段
      await fetchWithdrawProcess({ instId: instanceId, opinion });
      return true;
    } catch (e: any) {
      error.value = e.message || '撤回流程失败';
      throw e;
    }
  }

  function setCategories(cats: FlowCategory[]) {
    categories.value = cats;
  }

  // 任务方法

  async function loadTodoTasks(params?: { page?: number; size?: number }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchTodoTasks(params);
      // 联合类型（数组 | 分页外壳）统一按 .list 读取；断言仅为过类型，运行时表达式不变
      todoTasks.value = (res.data as unknown as { list?: FlowTask[] } | null | undefined)?.list || [];
      return todoTasks.value;
    } catch (e: any) {
      error.value = e.message || '加载待办任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function loadDoneTasks(params?: { page?: number; size?: number }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchDoneTasks(params);
      doneTasks.value = (res.data?.list || []) as unknown as FlowTask[];
      return doneTasks.value;
    } catch (e: any) {
      error.value = e.message || '加载已办任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function loadMyProcess(params?: { page?: number; size?: number; status?: string }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchMyProcess(params);
      myProcess.value = (res.data?.list || []) as unknown as FlowTask[];
      return myProcess.value;
    } catch (e: any) {
      error.value = e.message || '加载我的申请失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function loadTaskCounts() {
    error.value = null;
    try {
      const res = await fetchTaskCounts();
      taskCounts.value = res.data || taskCounts.value;
      return taskCounts.value;
    } catch (e: any) {
      error.value = e.message || '加载任务统计失败';
      throw e;
    }
  }

  async function loadTask(taskId: string) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchTaskDetail(taskId);
      currentTask.value = res.data as FlowTask | null;
      return currentTask.value;
    } catch (e: any) {
      error.value = e.message || '加载任务详情失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function completeTask(dto: TaskActionDTO) {
    loading.value = true;
    error.value = null;
    try {
      await fetchCompleteTask(dto);
      return true;
    } catch (e: any) {
      error.value = e.message || '完成任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function delegateTask(dto: { taskId: string; targetUserId: string }) {
    loading.value = true;
    error.value = null;
    try {
      await fetchDelegateTask(dto);
      return true;
    } catch (e: any) {
      error.value = e.message || '委托任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function rejectTask(dto: RejectDTO) {
    loading.value = true;
    error.value = null;
    try {
      await fetchRejectTask(dto);
      return true;
    } catch (e: any) {
      error.value = e.message || '退回任务失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  // 共享方法

  function clearError() {
    error.value = null;
  }

  function reset() {
    definitions.value = [];
    currentDefinition.value = null;
    currentInstance.value = null;
    categories.value = [];
    todoTasks.value = [];
    doneTasks.value = [];
    myProcess.value = [];
    currentTask.value = null;
    taskCounts.value = { todoCount: 0, doneCount: 0, ccCount: 0, myApplyCount: 0, ccMeCount: 0 };
    loading.value = false;
    error.value = null;
  }

  return {
    definitions,
    currentDefinition,
    currentInstance,
    categories,
    todoTasks,
    doneTasks,
    myProcess,
    currentTask,
    taskCounts,
    loading,
    error,
    isLoading,
    hasError,
    todoCount,
    doneCount,
    ccCount,
    loadDefinitions,
    loadDefinition,
    startProcess,
    loadProcessInstance,
    cancelProcess,
    urgeProcess,
    withdrawProcess,
    setCategories,
    loadTodoTasks,
    loadDoneTasks,
    loadMyProcess,
    loadTaskCounts,
    loadTask,
    completeTask,
    delegateTask,
    rejectTask,
    clearError,
    reset
  };
});
