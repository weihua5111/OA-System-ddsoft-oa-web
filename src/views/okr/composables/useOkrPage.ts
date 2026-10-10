/**
 * OKR 页面通用取数逻辑
 *
 * 20261010-chenweihua:13 个页面都要「挂载即取数 + store.version 变化后重取 + 骨架态」，
 * 各写一遍必然出现某个页面漏 watch 的不一致，故抽成这一处。
 */
import { onMounted, ref, watch } from 'vue';
import { useOkrStore } from '@/store/modules/okr';
import type { ApiResult, OkrQuery } from '@/types/api/okr';

/** 页面数据源函数签名：与 service/api/okr 的函数同形 */
export type OkrFetcher<T> = (query: OkrQuery) => Promise<ApiResult<T>>;

/**
 * 绑定一个 OKR 取数函数到页面生命周期
 * @returns响应式数据、加载态、以及手动 reload
 */
export function useOkrPage<T>(fetcher: OkrFetcher<T>) {
  const store = useOkrStore();
  const data = ref<T | null>(null);
  const loading = ref(true);
  const error = ref('');

  async function load(): Promise<void> {
    loading.value = true;
    error.value = '';
    try {
      const res = await fetcher(store.query);
      data.value = res.data;
    } catch (e) {
      // v3.1 §5.4 要求显式抛错不静默兜底，页面这里也如实展示，不给假数据
      error.value = e instanceof Error ? e.message : '数据加载失败';
    } finally {
      loading.value = false;
    }
  }

  onMounted(load);
  // 切周期/团队/关键词后所有区块同步刷新
  watch(() => store.version, load);

  return { store, data, loading, error, reload: load };
}
