/**
 * 提供工作流操作的组合式函数
 */
import { computed, ref } from 'vue';
import {
  fetchCancelProcess,
  fetchDefinitionDetail,
  fetchDefinitionList,
  fetchProcessInstance,
  fetchStartProcess,
  fetchUrgeProcess
} from '@/service/api/workflow';
import type { FlowDefinition, FlowInstance, StartProcessDTO } from '@/service/api/workflow/types';

/** 工作流定义相关状态 */
export function useWorkflow() {
  const definitions = ref<FlowDefinition[]>([]);
  const currentDefinition = ref<FlowDefinition | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  /** 加载流程定义列表 */
  async function loadDefinitions(params?: { categoryId?: string; keyword?: string }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchDefinitionList(params);
      definitions.value = res.data?.list || [];
      return definitions.value;
    } catch (e) {
      error.value = '加载流程定义列表失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 加载流程定义详情 */
  async function loadDefinition(id: string) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchDefinitionDetail(id);
      currentDefinition.value = res.data;
      return currentDefinition.value;
    } catch (e) {
      error.value = '加载流程定义详情失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 启动流程 */
  async function startProcess(dto: StartProcessDTO) {
    loading.value = true;
    error.value = null;
    try {
      // StartProcessDTO(definitionId) 与 API 形参 StartProcessParams(procId) 字段名不同，
      // 历史调用原样透传，仅做类型断言，不做字段映射以保持运行时语义。
      const res = await fetchStartProcess(dto as unknown as Parameters<typeof fetchStartProcess>[0]);
      return res.data;
    } catch (e) {
      error.value = '启动流程失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 获取流程实例 */
  async function getProcessInstance(id: string) {
    error.value = null;
    try {
      const res = await fetchProcessInstance(id);
      return res.data;
    } catch (e) {
      error.value = '获取流程实例失败';
      throw e;
    }
  }

  /** 撤销流程 */
  async function cancelProcess(instanceId: string, reason?: string) {
    error.value = null;
    try {
      // instId 是路径参数、reason 放请求体，签名是两个位置参数，不是一个对象
      await fetchCancelProcess(instanceId, reason);
      return true;
    } catch (e) {
      error.value = '撤销流程失败';
      throw e;
    }
  }

  /** 催办流程 */
  async function urgeProcess(instanceId: string) {
    error.value = null;
    try {
      // 字段名必须是 instId，后端 ProcessUrgeDTO 校验的是 instId，误传 instanceId 会 400
      await fetchUrgeProcess({ instId: instanceId });
      return true;
    } catch (e) {
      error.value = '催办流程失败';
      throw e;
    }
  }

  /** 重置状态 */
  function reset() {
    definitions.value = [];
    currentDefinition.value = null;
    loading.value = false;
    error.value = null;
  }

  return {
    definitions: computed(() => definitions.value),
    currentDefinition: computed(() => currentDefinition.value),
    loading: computed(() => loading.value),
    error: computed(() => error.value),
    loadDefinitions,
    loadDefinition,
    startProcess,
    getProcessInstance,
    cancelProcess,
    urgeProcess,
    reset
  };
}
