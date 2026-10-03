/**
 * useRequestCancellator - 请求取消管理器
 * 用于管理 AbortController 生命周期，防止请求竞态条件
 * 组件卸载时自动取消所有进行中的请求
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/AbortController}
 */
import { type Ref, type UnwrapRef, onUnmounted, readonly, ref } from 'vue';

/** 请求取消令牌 */
export type RequestCancelToken = AbortSignal;

/** 请求取消器接口 */
export interface RequestCancellator {
  /** 当前取消信号 */
  readonly signal: UnwrapRef<RequestCancelToken | null>;
  /** 是否已取消 */
  readonly isCancelled: Ref<boolean>;
  /** 创建新的取消令牌 */
  createToken: () => RequestCancelToken;
  /** 取消当前请求 */
  cancel: () => void;
  /** 重置取消状态 */
  reset: () => void;
}

/**
 * useRequestCancellator - 请求取消管理器 Hook
 *
 * 用于在组件中管理请求取消操作，防止竞态条件
 * 自动在组件卸载时取消所有进行中的请求
 * @returns 请求取消管理器
 * @example
 * ```typescript
 * const cancellator = useRequestCancellator()
 *
 * // 创建请求时使用 token
 * async function fetchData() {
 *   const token = cancellator.createToken()
 *   try {
 *     const response = await fetch('/api/data', { signal: token })
 *     return response.json()
 *   } catch (error) {
 *     if (error.name === 'AbortError') {
 *       console.log('请求已取消')
 *     }
 *   }
 * }
 *
 * // 组件卸载时自动取消
 * ```
 */
export function useRequestCancellator(): RequestCancellator {
  /** 当前 AbortController */
  const controller = ref<AbortController | null>(null);

  /** 当前取消信号 */
  const signal = ref<AbortSignal | null>(null);

  /** 是否已取消 */
  const isCancelled = ref(false);

  /**
   * 创建新的取消令牌
   * 会先取消之前的请求，再创建新的 AbortController
   */
  function createToken(): RequestCancelSignal {
    cancel();
    controller.value = new AbortController();
    signal.value = controller.value.signal;
    isCancelled.value = false;
    return signal.value;
  }

  /**
   * 取消当前请求
   */
  function cancel(): void {
    if (controller.value) {
      controller.value.abort();
    }
    isCancelled.value = true;
  }

  /**
   * 重置取消状态
   */
  function reset(): void {
    controller.value = null;
    signal.value = null;
    isCancelled.value = false;
  }

  // 组件卸载时自动取消请求
  onUnmounted(() => {
    cancel();
    reset();
  });

  return {
    signal: readonly(signal) as Ref<AbortSignal | null>,
    isCancelled: readonly(isCancelled) as Ref<boolean>,
    createToken,
    cancel,
    reset
  };
}

/** 取消信号类型别名（兼容旧写法） */
type AbortCancelSignal = AbortSignal;
