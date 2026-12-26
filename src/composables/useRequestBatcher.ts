/**
 * useRequestBatcher - 请求批量合并
 *
 * 实现请求合并功能，将多个相同 key 的请求在指定时间窗口内合并为一次批量请求
 * 适用于列表页面中多个组件同时请求相同数据的场景（如用户信息、字干数据等）
 */
import { type Ref, onUnmounted, ref } from 'vue';

/** 单个请求项 */
interface BatchItem<TKey, TResult> {
  key: TKey;
  resolve: (value: TResult) => void;
  reject: (error: Error) => void;
}

/** 请求批处理选项 */
export interface RequestBatcherOptions<TKey, TResult> {
  /** 批量请求的标识 key */
  batchKey: string;
  /** 批量大小阈值，达到此数量立异触发请求 */
  batchSize: number;
  /** 时间窗口（毫秒），到达此时间间隔触发请求 */
  batchInterval: number;
  /** 批量请求函数，接收 key 数组，返回 Promise */
  batchRequest: (keys: TKey[]) => Promise<Map<TKey, TResult>>;
}

/** useRequestBatcher 返回结果 */
export interface UseRequestBatcherReturn<TKey, TResult> {
  /** 添加请求到待处理队列 */
  add: (key: TKey) => Promise<TResult>;
  /** 手动刷新（立即执行当前队列） */
  flush: () => void;
  /** 清空队列 */
  clear: () => void;
  /** 当前队列大小 */
  queueSize: Ref<number>;
  /** 是否正在执行批量请求 */
  loading: Ref<boolean>;
}

/**
 * useRequestBatcher - 请求批量合并 Hook
 *
 * 将多个相同类型的请求在指定时间窗口内合并为一次批量请求，减少网络请求次数
 *
 * @param options 配置选项
 * @returns 处理器方法和状态
 *
 * @example
 * ```typescript
 * const batcher = useRequestBatcher<string, UserInfo>({
 *   batchKey: 'user-info',
 *   batchSize: 10,
 *   batchInterval: 100,
 *   batchRequest: async (keys) => {
 *     const res = await api.getUsers(keys);
 *     return new Map(res.data.map(u => [u.id, u]));
 *   }
 * });
 *
 * // 使用
 * const user = await batcher.add('user-123');
 * ```
 */
export function useRequestBatcher<TKey, TResult>(
  options: RequestBatcherOptions<TKey, TResult>
): UseRequestBatcherReturn<TKey, TResult> {
  const { batchKey, batchSize, batchInterval, batchRequest } = options;

  /** 待处理队列 */
  const queue = new Map<TKey, BatchItem<TKey, TResult>>();

  /** 当前队列大小 */
  const queueSize = ref(0);

  /** 是否正在执行批量请求 */
  const loading = ref(false);

  /** 定时器 ID */
  let timerId: number | null = null;

  /**
   * 触发批量请求
   */
  async function executeBatch(): Promise<void> {
    if (queue.size === 0 || loading.value) return;

    loading.value = true;
    const items = Array.from(queue.values());
    queue.clear();
    queueSize.value = 0;

    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }

    try {
      const resultMap = await batchRequest(items.map(item => item.key));

      for (const item of items) {
        const result = resultMap.get(item.key);
        if (result !== undefined) {
          // Map 中取出的 result 即 batchRequest 声明的 TResult，无需 UnwrapRef 转换
          item.resolve(result as TResult);
        } else {
          item.reject(new Error(`[${batchKey}] Key not found in batch response: ${String(item.key)}`));
        }
      }
    } catch (error) {
      for (const item of items) {
        item.reject(error instanceof Error ? error : new Error(String(error)));
      }
    } finally {
      loading.value = false;
    }
  }

  /**
   * 添加请求到队列
   */
  function add(key: TKey): Promise<TResult> {
    return new Promise<TResult>((resolve, reject) => {
      queue.set(key, { key, resolve, reject });
      queueSize.value = queue.size;

      if (queue.size >= batchSize) {
        executeBatch();
      } else if (timerId === null) {
        timerId = window.setTimeout(() => {
          timerId = null;
          executeBatch();
        }, batchInterval);
      }
    });
  }

  /**
   * 手动刷新（立异执行队列）
   */
  function flush(): void {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    executeBatch();
  }

  /**
   * 清空队列
   */
  function clear(): void {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    queue.clear();
    queueSize.value = 0;
  }

  /** 组件卸载时清空队列 */
  onUnmounted(() => {
    clear();
  });

  return {
    add,
    flush,
    clear,
    queueSize,
    loading
  };
}
