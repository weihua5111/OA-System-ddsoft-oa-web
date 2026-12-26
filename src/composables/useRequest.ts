/**
 * useRequest - 请求封装
 *
 * 提供统一的请求状态管理，支持防重复提交、重试验证、数据转换等功能
 */
import { type ComputedRef, type Ref, computed, readonly, ref } from 'vue';

/** 请求状态类型 */
export type RequestStatus = 'idle' | 'loading' | 'success' | 'error';

/** 请求选项配置 */
export interface UseRequestOptions<TData, TResponse = unknown> {
  /** 是否立即执行请求 */
  immediate?: boolean;
  /** 重试次数，默认为0（不重试） */
  retryCount?: number;
  /** 重试延迟时间（毫秒），默认1000ms */
  retryDelay?: number;
  /** 数据转换函数 */
  transform?: (data: TResponse) => TData;
  /** 成功回调 */
  onSuccess?: (data: TData) => void;
  /** 错误回调 */
  onError?: (error: Error) => void;
  /** 请求防重失败回调（可选） */
  onPrevented?: () => void;
}

/** 请求返回结果 */
export interface UseRequestReturn<TData, TResponse = unknown> {
  /** 响应数据 */
  data: Ref<TData | null>;
  /** 加载状态（实现经 readonly() 包装，类型为只读 Ref） */
  loading: Readonly<Ref<boolean>>;
  /** 错误信息 */
  error: Readonly<Ref<Error | null>>;
  /** 请求状态 */
  status: Readonly<Ref<RequestStatus>>;
  /** 是否成功 */
  isSuccess: ComputedRef<boolean>;
  /** 是否错误 */
  isError: ComputedRef<boolean>;
  /** 是否空闲 */
  isIdle: ComputedRef<boolean>;
  /** 执行请求函数 */
  execute: () => Promise<void>;
  /** 重置状态 */
  reset: () => void;
  /** 手动设置数据（不发起请求） */
  setData: (data: TData | null) => void;
}

/**
 * useRequest - 请求封装 Hook
 *
 * @param request 请求函数，返回 Promise
 * @param options 配置选项
 * @returns 请求状态和方法
 *
 * @example
 * ```typescript
 * const { data, loading, error, execute, reset } = useRequest(
 *   () => api.getUserInfo(),
 *   {
 *     immediate: true,
 *     retryCount: 3,
 *     retryDelay: 1000,
 *     transform: (res) => res.data,
 *     onSuccess: (data) => console.log('Success:', data),
 *     onError: (err) => console.error('Error:', err),
 *   }
 * )
 * ```
 */
export function useRequest<TData = unknown, TResponse = unknown>(
  request: () => Promise<TResponse>,
  options: UseRequestOptions<TData, TResponse> = {}
): UseRequestReturn<TData, TResponse> {
  const { immediate = false, retryCount = 0, retryDelay = 1000, transform, onSuccess, onError, onPrevented } = options;

  /** 响应数据 */
  const data = ref<TData | null>(null) as Ref<TData | null>;

  /** 加载状态（内部可变） */
  const loadingInternal = ref(false);

  /** 错误信息（内部可变） */
  const errorInternal = ref<Error | null>(null);

  /** 请求状态（内部可变） */
  const statusInternal = ref<RequestStatus>('idle');

  /** 只读加载状态 */
  const loading = computed(() => loadingInternal.value);

  /** 只读错误信息 */
  const error = computed(() => errorInternal.value);

  /** 只读请求状态 */
  const status = computed(() => statusInternal.value);

  /** 是否成功 */
  const isSuccess = computed(() => statusInternal.value === 'success');

  /** 是否错误 */
  const isError = computed(() => statusInternal.value === 'error');

  /** 是否空闲 */
  const isIdle = computed(() => statusInternal.value === 'idle');

  /**
   * 执行请求
   * 支持防重复提交和重试机制
   */
  async function execute(): Promise<void> {
    // 防重复提交：检查 loading 状态
    if (loadingInternal.value) {
      onPrevented?.();
      return;
    }

    loadingInternal.value = true;
    errorInternal.value = null;
    statusInternal.value = 'loading';

    let attempts = 0;
    const maxAttempts = retryCount + 1;

    while (attempts < maxAttempts) {
      try {
        const response = await request();

        // 数据转换
        const transformedData = transform ? transform(response) : (response as unknown as TData);
        data.value = transformedData;

        statusInternal.value = 'success';
        onSuccess?.(transformedData);

        return;
      } catch (err) {
        attempts++;

        if (attempts >= maxAttempts) {
          // 所有重试次数用完，设置错误状态
          const errorObj = err instanceof Error ? err : new Error(String(err));
          errorInternal.value = errorObj;
          statusInternal.value = 'error';
          onError?.(errorObj);
        } else {
          // 还有重试机会，等待后重试
          await sleep(retryDelay * attempts);
        }
      }
    }
  }

  /**
   * 重置所有状态
   */
  function reset(): void {
    data.value = null;
    loadingInternal.value = false;
    errorInternal.value = null;
    statusInternal.value = 'idle';
  }

  /**
   * 手动设置数据（不发起请求）
   */
  function setData(newData: TData | null): void {
    data.value = newData;
  }

  // 立即执行
  if (immediate) {
    execute();
  }

  return {
    data,
    loading: readonly(loading),
    error: readonly(error),
    status: readonly(status),
    isSuccess,
    isError,
    isIdle,
    execute,
    reset,
    setData
  };
}

/**
 * 延迟函数
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
