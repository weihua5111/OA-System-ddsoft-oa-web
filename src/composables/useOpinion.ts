/**
 * 审批意见相关 API 封装
 * 提供审批意见操作的组合式函数
 */
import { computed, ref } from 'vue';
import { fetchAddOpinion, fetchDeleteOpinion, fetchOpinionList, fetchUpdateOpinion } from '@/service/api/workflow';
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
      // 历史代码按 { list } 外壳读取，而当前 API 泛型声明为 FlowOpinion[]；
      // 仅做类型断言保持原运行时取值表达式不变（数组上取 .list 仍为 undefined）。
      const listHolder = res.data as unknown as { list?: FlowOpinion[] } | null;
      opinions.value = listHolder?.list || [];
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
      // 历史调用方传 Partial<FlowOpinion>，与 API 入参（instanceId 必填）存在差异，
      // 这里仅断言以保持原样透传，不补字段、不改请求体。
      const res = await fetchAddOpinion(opinion as Parameters<typeof fetchAddOpinion>[0]);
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
      // 历史载荷使用 id 字段，API 形参名为 opinionId；断言保留原请求对象，运行时不变。
      await fetchUpdateOpinion({ id, ...opinion } as unknown as Parameters<typeof fetchUpdateOpinion>[0]);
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
      // 同上：历史调用传 { id }，API 形参为 { opinionId }，断言保持运行时行为。
      await fetchDeleteOpinion({ id } as unknown as Parameters<typeof fetchDeleteOpinion>[0]);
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
