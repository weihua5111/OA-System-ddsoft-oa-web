/**
 * 前端性能优化工具箱
 * 严格遵循 08-前端性能优化规范.md v2.0.0
 * 
 * 功能：
 * - 防抖 (debounce) / 节流 (throttle)
 * - 请求重试机制（指数退避）
 * - 防重复提交
 * - 内存格式呵护
 * - 柯里化组件 */
import { ref, onUnmounted } from 'vue';

// ========== 一、防抖(debounce) ==========

/**
 * 防抖函数
 * @param fn 要执行的函数
 * @param delay 延迟时间（毫秒）
 * @returns 防抖后的函数
 * 
 * @example
 * const debouncedFn = debounce(saveData, 300);
 * input.addEventListener('input', (e) => debouncedFn(e.target.value));
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      fn(...args);
      timer = null;
    }, delay);
  };
}

/**
 * 防抖的异步函数版本
 * @param fn 异步函数
 * @param delay 延迟时间
 * @returns 防抖后的异步函数
 */
export function debouncedAsync<T extends (...args: unknown[]) => Promise<unknown>>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => Promise<Awaited<ReturnType<T>>> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  
  return (...args: Parameters<T>): Promise<Awaited<ReturnType<T>>> => {
    return new Promise((resolve, reject) => {
      if (timer) clearTimeout(timer);
      
      timer = setTimeout(async () => {
        timer = null;
        try {
          const result = await fn(...args);
          resolve(result as Awaited<ReturnType<T>>);
        } catch (error) {
          reject(error);
        }
      }, delay);
    });
  };
}

// ========== 二、节流(throttle) ==========

/**
 * 节流函数（时间戳版本，立即执行）
 * @param fn 要执行的函数
 * @param delay 间隔时间（毫秒）
 * @returns 节流后的函数
 * 
 * @example
 * const throttledFn = throttle(onScroll, 200);
 * window.addEventListener('scroll', throttledFn);
 */
export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let last = 0;
  return (...args: Parameters<T>) => {
    const now = Date.now();
    if (now - last >= delay) {
      last = now;
      fn(...args);
    }
  };
}

/**
 * 节流函数（定时器版本，最后一次也会执行）
 * @param fn 要执行的函数
 * @param delay 间隔时间（毫秒）
 * @returns 节流后的函数
 */
export function throttleTrailing<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastArgs: Parameters<T> | null = null;
  
  return (...args: Parameters<T>) => {
    lastArgs = args;
    if (!timer) {
      timer = setTimeout(() => {
        fn(...lastArgs!);
        timer = null;
        lastArgs = null;
      }, delay);
    }
  };
}

// ========== 三、请求重试机制（指数退避）============

/**
 * 重试配置
 */
export interface RetryConfig {
  /** 最大重试次数*/
  maxRetries: number;
  /** 初始延迟（毫秒） */
  baseDelay: number;
  /** 最大延迟（毫秒）*/
  maxDelay: number;
  /** 是否使用指数退避*/
  exponentialBackoff: boolean;
  /** 触发重试的错误码列表 */
  retryCodes?: string[];
}

/** 默认重试配置 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 10000,
  exponentialBackoff: true,
  retryCodes: ['ECONNABORTED', 'ERR_NETWORK', '500', '502', '503', '429']
};

/**
 * 带回重的请求函数
 * @param requestFn 请求函数
 * @param config 重试配置
 * @returns 带回重的请求函数
 * 
 * @example
 * const fetchWithRetry = withRetry(fetchData);
 * await fetchWithRetry('/api/data');
 */
export function withRetry<T extends (...args: unknown[]) => Promise<unknown>>(
  requestFn: T,
  config: Partial<RetryConfig> = {}
): (...args: Parameters<T>) => Promise<unknown> {
  const finalConfig = { ...DEFAULT_RETRY_CONFIG, ...config };
  
  return async (...args: Parameters<T>): Promise<unknown> => {
    let lastError: any;
    
    for (let attempt = 0; attempt <= finalConfig.maxRetries; attempt++) {
      try {
        return await requestFn(...args);
      } catch (error: any) {
        lastError = error;
        
        // 判断是否应该重试
        const shouldRetry = finalConfig.retryCodes?.some(code => 
          error?.code === code || 
          String(error?.response?.status).startsWith(code) ||
          error?.message?.includes(code)
        );
        
        if (!shouldRetry || attempt === finalConfig.maxRetries) {
          throw error;
        }
        
        // 计算延迟时间
        let delay = finalConfig.exponentialBackoff
          ? Math.min(finalConfig.baseDelay * Math.pow(2, attempt), finalConfig.maxDelay)
          : finalConfig.baseDelay;
        
        // 如果有 Retry-After 头，使用服务端指定的时间
        const retryAfter = error?.response?.headers?.['retry-after'];
        if (retryAfter) {
          delay = parseInt(retryAfter, 10) * 1000;
        }
        
        console.warn(`请求失败，第 ${attempt + 1} 次重试，${delay}ms 后重试...`);
        await sleep(delay);
      }
    }
    
    throw lastError;
  };
}

/**
 * 延时函数
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ========== 四、防重复提交 ==========

/**
 * 防重复提交的 Hook
 * @param timeout 防重复时间（毫秒），默认 1000ms
 * @returns { loading, execute, reset}
 * 
 * @example
 * const { loading, execute } = useSubmitGuard(2000);
 * const handleSubmit = () => execute(submitApi, data);
 */
export function useSubmitGuard(timeout: number = 1000) {
  const loading = ref(false);
  let timer: ReturnType<typeof setTimeout> | null = null;
  
  async function execute<T extends (...args: unknown[]) => Promise<unknown>>(
    fn: T,
    ...args: Parameters<T>
  ): Promise<unknown> {
    if (loading.value) return undefined;
    
    loading.value = true;
    try {
      const result = await fn(...args);
      // 成功后等 timeout 时间后才能再次提交
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        loading.value = false;
      }, timeout);
      return result;
    } catch (error) {
      loading.value = false;
      throw error;
    }
  }
  
  function reset() {
    if (timer) clearTimeout(timer);
    loading.value = false;
  }
  
  onUnmounted(() => {
    if (timer) clearTimeout(timer);
  });
  
  return { loading, execute, reset };
}

// ========== 五、内存格式呵护 ==========

/**
 * 定时器管理 */
export class TimerManager {
  private timers: Set<ReturnType<typeof setTimeout>> = new Set();
  private intervals: Set<ReturnType<typeof setInterval>> = new Set();
  
  /**
   * 设置定时器
   */
  setTimeout(fn: (...args: unknown[]) => void, delay: number): ReturnType<typeof setTimeout> {
    const timer = setTimeout(fn, delay);
    this.timers.add(timer);
    return timer;
  }
  
  /**
   * 设置间隔定时器
   */
  setInterval(fn: (...args: unknown[]) => void, delay: number): ReturnType<typeof setInterval> {
    const interval = setInterval(fn, delay);
    this.intervals.add(interval);
    return interval;
  }
  
  /**
   * 清除单个定时器
   */
  clearTimeout(timer: ReturnType<typeof setTimeout>): void {
    clearTimeout(timer);
    this.timers.delete(timer);
  }
  
  /**
   * 清除单个间隔定时器
   */
  clearInterval(interval: ReturnType<typeof setInterval>): void {
    clearInterval(interval);
    this.intervals.delete(interval);
  }
  
  /**
   * 清除所有定时器
   */
  clearAll(): void {
    this.timers.forEach(t => clearTimeout(t));
    this.intervals.forEach(i => clearInterval(i));
    this.timers.clear();
    this.intervals.clear();
  }
  
  /**
   * 获取当前定时器数量
   */
  get size(): number {
    return this.timers.size + this.intervals.size;
  }
}

/** 全局定时器管理器实例 */
export const globalTimerManager = new TimerManager();

/**
 * 自动清理的定时器 Hook
 */
export function useManagedTimer() {
  const manager = new TimerManager();
  
  onUnmounted(() => {
    manager.clearAll();
  });
  
  return manager;
}

// ========== 六、事件监听管理 ==========

/**
 * 事件监听管理器 */
export class EventListenerManager {
  private listeners: Array<[EventTarget, string, EventListener, boolean]> = [];
  
  /**
   * 添加事件监听
   */
  add<K extends keyof WindowEventMap>(
    target: Window,
    event: K,
    handler: (this: Window, ev: WindowEventMap[K]) => unknown,
    options?: boolean | AddEventListenerOptions
  ): void;
  add<K extends keyof DocumentEventMap>(
    target: Document,
    event: K,
    handler: (this: Document, ev: DocumentEventMap[K]) => unknown,
    options?: boolean | AddEventListenerOptions
  ): void;
  add(
    target: EventTarget,
    event: string,
    handler: EventListener,
    options?: boolean | AddEventListenerOptions
  ): void {
    target.addEventListener(event, handler, options);
    this.listeners.push([target, event, handler, !!options]);
  }
  
  /**
   * 移除事件监听
   */
  remove(target: EventTarget, event: string, handler: EventListener): void {
    target.removeEventListener(event, handler);
    this.listeners = this.listeners.filter(
      ([t, e, h]) => !(t === target && e === event && h === handler)
    );
  }
  
  /**
   * 清除所有事件监听
   */
  clear(): void {
    this.listeners.forEach(([target, event, handler, capture]) => {
      target.removeEventListener(event, handler, capture);
    });
    this.listeners = [];
  }
  
  /**
   * 获取监听器数量
   */
  get size(): number {
    return this.listeners.length;
  }
}

/** 全局事件监听管理器*/
export const globalEventManager = new EventListenerManager();

/**
 * 自动清理的事件监听 Hook
 */
export function useManagedEventListener() {
  const manager = new EventListenerManager();
  
  onUnmounted(() => {
    manager.clear();
  });
  
  return manager;
}

// ========== 七、Web Worker 长任务切割 ==========

/**
 * 长任务切割处理（防止阻塞主线程）
 * @param data 大数据数组
 * @param processFn 处理函数
 * @param chunkSize 每批处理数量，默认 100
 * @param onProgress 进度回调
 * @returns 处理结果
 * 
 * @example
 * await processInChunks(hugeDataArray, item => doSomething(item), 100, (p) => console.log(p));
 */
export async function processInChunks<T, R>(
  data: T[],
  processFn: (item: T, index: number) => R,
  chunkSize: number = 100,
  onProgress?: (progress: number) => void
): Promise<R[]> {
  const results: R[] = [];
  
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, Math.min(i + chunkSize, data.length));
    
    // 处理当前批次
    const chunkResults = chunk.map((item, idx) => processFn(item, i + idx));
    results.push(...chunkResults);
    
    // 更新进度
    if (onProgress) {
      onProgress(Math.min(100, ((i + chunkSize) / data.length) * 100));
    }
    
    // 让出主线程，允许渲染更新
    await sleep(0);
  }
  
  return results;
}

// ========== 八、骨架屏样式生成 ==========

/**
 * 骨架屏样式配置 */
export interface SkeletonStyle {
  /** 高度 */
  height?: string;
  /** 宽度 */
  width?: string;
  /** 圆角 */
  borderRadius?: string;
  /** 背景色*/
  backgroundColor?: string;
}

/**
 * 生成骨架屏样式
 */
export function getSkeletonStyle(options: Partial<SkeletonStyle> = {}): string {
  const {
    height = '20px',
    width = '100%',
    borderRadius = '4px',
    backgroundColor = '#f0f0f0'
  } = options;
  
  return `
    height: ${height};
    width: ${width};
    border-radius: ${borderRadius};
    background: linear-gradient(
      90deg,
      ${backgroundColor} 25%,
      #e0e0e0 50%,
      ${backgroundColor} 75%
    );
    background-size: 200% 100%;
    animation: skeleton-shimmer 1.5s infinite;
  `;
}

/** 骨架屏动画样式*/
export const SKELETON_KEYFRAMES = `
@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
`;

// ========== 九、LRU 本地缓存 ==========

/**
 * 本地缓存配置
 */
export interface CacheConfig<T> {
  /** 缓存 key */
  key: string;
  /** 缓存有效期（毫秒）*/
  ttl: number;
  /** 获取数据的函数*/
  fetcher: () => Promise<T>;
  /** 是否启用缓存 */
  enabled?: boolean;
}

/**
 * 带 TTL 的本地缓存 Hook
 * @example
 * const { data, refresh } = useLocalCache({
 *   key: 'user-prefs',
 *   ttl: 1000 * 60 * 30,
 *   fetcher: fetchUserPrefs
 * });
 */
export async function useLocalCache<T>(config: CacheConfig<T>): Promise<{ data: T | null; refresh: () => Promise<T | null> }> {
  const cacheKey = `__cache__${config.key}`;
  
  // 尝试从缓存获取
  if (config.enabled !== false) {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const { data, timestamp } = JSON.parse(cached);
        if (Date.now() - timestamp < config.ttl) {
          return { data, refresh: config.fetcher };
        }
      }
    } catch (e) {
      // ignore parse error
    }
  }
  
  // 获取最新数据
  try {
    const data = await config.fetcher();
    
    // 写入缓存
    if (config.enabled !== false) {
      try {
        localStorage.setItem(cacheKey, JSON.stringify({
          data,
          timestamp: Date.now()
        }));
      } catch (e) {
        // ignore storage error
      }
    }
    
    return { data, refresh: config.fetcher };
  } catch (error) {
    // 缓存获取失败时，尝试从本地缓存读取（忽略过期）
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const { data } = JSON.parse(cached);
        return { data, refresh: config.fetcher };
      }
    } catch (e) {
      // ignore
    }
    return { data: null, refresh: config.fetcher };
  }
}

/**
 * 清除指定缓存
 */
export function clearCache(key: string): void {
  try {
    localStorage.removeItem(`__cache__${key}`);
  } catch (e) {
    // ignore
  }
}

/**
 * 清除所有缓存
 */
export function clearAllCache(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('__cache__')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch (e) {
    // ignore
  }
}

// ========== 十、节流搜索 Hook ==========

/**
 * 防抖搜索 Hook
 * @param initialValue 初始值
 * @param debounceMs 防抖时间（毫秒）
 * @returns { value, debouncedValue, setValue }
 * 
 * @example
 * const { debouncedValue } = useDebounceSearch('', 300);
 */
export function useDebounceSearch(initialValue: string = '', debounceMs: number = 300) {
  const value = ref(initialValue);
  const debouncedValue = ref(initialValue);
  let timer: ReturnType<typeof setTimeout> | null = null;
  
  function setValue(newValue: string) {
    value.value = newValue;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      debouncedValue.value = newValue;
    }, debounceMs);
  }
  
  onUnmounted(() => {
    if (timer) clearTimeout(timer);
  });
  
  return { value, debouncedValue, setValue };
}
