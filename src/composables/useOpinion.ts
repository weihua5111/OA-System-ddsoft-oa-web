/**
 * 审批意见相关 API 封装
 * 提供审批意见操作的组合式函数
 */
import { ref, computed } from 'vue';
import {
  fetchOpinionList,
  fetchAddOpinion,
  fetchUpdateOpinion,
  fetchDeleteOpinion
} from '@/service/api/workflow';
import type { FlowOpinion, FlowOpinionQuery } from '@/service/api/workflow/types';

/** 审批意见相关状态 */
export function useOpinion() {
  const opinions = ref<FlowOpinion[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  /** 加载审批意见列表 */
  async function loadOpinions(query: FlowOpinionQuery) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchOpinionList(query);
      opinions.value = res.data?.list || [];
      return opinions.value;
    } catch (e) {
      error.value = '加载审批意见列表失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 添加审批意见 */
  async function addOpinion(opinion: Partial<FlowOpinion>) {
    loading.value = true;
    error.value = null;
    try {
      const res = await fetchAddOpinion(opinion);
      return res.data;
    } catch (e) {
      error.value = '添加审批意见失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 更新审批意见 */
  async function updateOpinion(id: string, opinion: Partial<FlowOpinion>) {
    loading.value = true;
    error.value = null;
    try {
      await fetchUpdateOpinion({ id, ...opinion });
      return true;
    } catch (e) {
      error.value = '更新审批意见失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 删除审批意见 */
  async function deleteOpinion(id: string) {
    loading.value = true;
    error.value = null;
    try {
      await fetchDeleteOpinion({ id });
      opinions.value = opinions.value.filter(o => o.id !== id);
      return true;
    } catch (e) {
      error.value = '删除审批意见失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  /** 重置状态 */
  function reset() {
    opinions.value = [];
    loading.value = false;
    error.value = null;
  }

  return {
    opinions: computed(() => opinions.value),
    loading: computed(() => loading.value),
    error: computed(() => error.value),
    loadOpinions,
    addOpinion,
    updateOpinion,
    deleteOpinion,
    reset
  };
}
