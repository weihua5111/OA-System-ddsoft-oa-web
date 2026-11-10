/**
 * OKR 页面通用取数逻辑
 *
 * 20261010-chenweihua:13 个页面都要「挂载即取数 + store.version 变化后重取 + 骨架态」，
 * 各写一遍必然出现某个页面漏 watch 的不一致，故抽成这一处。
 */
import { onMounted, ref, watch } from 'vue';
import { useOkrStore } from '@/store/modules/okr';
import { notifySuccess } from '@/views/okr/utils/notify';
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
      // 🔴 先等周期解析完再取数：cycleId 初值为空，直接发请求会打到「没有周期」的分支，
      // 页面显示空列表，看起来像「这个周期没数据」（实际是数据层没就绪）。
      // 并发去重在 store.ensureCycleLoaded 内部，多个页面同时挂载只发一次 /cycle/current。
      await store.ensureCycleLoaded();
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
  /**
   * 🔴 写操作成功文案的唯一出口。
   *
   * 20261106-chenweihua：旧写法是每个写按钮自己 `notifySuccess(msg)` + `store.bump()`，
   * 漏掉 bump 的那一处就是「提交成功但列表没变」的假成功。现在页面只调
   * `store.notifyWritten(msg)`，提示与重取数在这里成对发生，不可能只做到一半。
   * 用 watch 而非 immediate：路由切换时残留的上一条文案不该在新页面再弹一次。
   *
   * 20261110-chenweihua:必须走 `consumeWriteMessage()` 而不是直接读 `lastWriteMessage`。
   * 一个页面有 N 个区块就有 N 份这里的 watch（统计页 7 个），直接读会一次写入弹 N 条 toast；
   * 而连续两次同名操作（两次「已保存」）值没变化、watch 不触发，第二次就完全没提示。
   * 消费即清空：第一个回调取到文案并置空，其余取到空串直接跳过，两个方向都归位。
   */
  watch(
    () => store.lastWriteMessage,
    message => {
      if (!message) return;
      const text = store.consumeWriteMessage();
      if (text) notifySuccess(text);
    }
  );

  return { store, data, loading, error, reload: load };
}
