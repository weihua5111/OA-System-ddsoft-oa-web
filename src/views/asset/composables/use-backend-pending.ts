/**
 * 依赖：vue、demo/source（backendClearedKeys）、demo/mode（demoMode）。
 * 被依赖：components/AsBackendPending.vue 与各页面。
 * 约束：只判断「本页依赖的集合在后台态下是否被清空」，不改数据源、不回退种子。
 */
// 20261220-chenweihua：页面声明自己读的演示集合，后台态下若这些集合后端未提供，
// 由调用方显式提示「尚未接入后台」，避免后台态静默显示空表/0 却无人察觉。
import { type MaybeRefOrGetter, type Ref, computed, toValue } from 'vue';
import { demoMode } from '../demo/mode';
import { backendClearedKeys } from '../demo/source';

export interface BackendPendingState {
  /** 后台态下本页依赖且后端未提供的集合名；演示态恒为空 */
  pendingKeys: Ref<string[]>;
  /** 是否需要显示「尚未接入后台」提示 */
  isPending: Ref<boolean>;
}

export function useBackendPending(keys: MaybeRefOrGetter<readonly string[]>): BackendPendingState {
  const pendingKeys = computed(() => {
    if (demoMode.value) return [];
    const cleared = backendClearedKeys.value;
    return toValue(keys).filter(key => cleared.includes(key));
  });

  return {
    pendingKeys,
    isPending: computed(() => pendingKeys.value.length > 0)
  };
}
