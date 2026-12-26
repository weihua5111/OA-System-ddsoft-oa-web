/**
 * 20261006-chenweihua
 * 竞态防护请求工具 useFetchGuard / useGuard
 * 源自 design/editor layoutContainer 的 menuLoadSeq 与 banShiTong 的 AbortController
 * 强范式：自增 seq + AbortController，快切参数时自动丢弃过期响应。
 *
 * 依赖：src/service/request（项目统一 axios 封装）
 * 被依赖：biz 各 Viewer 组件
 * 约束：
 *   1. 统一走项目 request，不直接用原生 fetch（编码规范 4.4）。
 *   2. 超时自动取消，避免接口挂起导致内存泄漏。
 */
import type { CustomAxiosRequestConfig, ResponseType } from '@sa/axios';
import { request } from '@/service/request';

interface GuardOptions {
  /** 请求超时(ms)，默认 30000 */
  timeout?: number;
}

interface GuardInstance {
  /**
   * 执行受竞态防护的异步任务
   * @param fn 接收 AbortSignal 的任务工厂
   * @returns [data, ok] — ok=false 表示被丢弃或异常
   */
  run<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<[T | null, boolean]>;
  /** 手动取消当前任务 */
  abort(): void;
  /** 当前 seq（调试用） */
  readonly seq: number;
}

/** 创建通用竞态防护实例 */
export function useGuard(options: GuardOptions = {}): GuardInstance {
  const { timeout = 30000 } = options;
  let currentSeq = 0;
  let ctrl: AbortController | null = null;

  return {
    get seq() {
      return currentSeq;
    },

    abort() {
      if (ctrl) {
        ctrl.abort();
        ctrl = null;
      }
    },

    async run<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<[T | null, boolean]> {
      // 取消上一个任务
      if (ctrl) ctrl.abort();

      currentSeq += 1;
      const mySeq = currentSeq;
      ctrl = new AbortController();

      // 超时自动取消
      const timer = setTimeout(() => ctrl?.abort(), timeout);

      try {
        const data = await fn(ctrl.signal);
        clearTimeout(timer);

        // 竞态：seq 已变说明新任务已发出，丢弃本响应
        if (mySeq !== currentSeq) {
          return [null, false];
        }

        return [data, true];
      } catch (err) {
        clearTimeout(timer);
        // 主动取消不算错误，静默丢弃
        if (err instanceof DOMException && err.name === 'AbortError') {
          return [null, false];
        }
        // 其他异常（网络错误等）
        if (mySeq !== currentSeq) {
          return [null, false];
        }
        throw err;
      } finally {
        if (ctrl?.signal.aborted) {
          ctrl = null;
        }
      }
    }
  };
}

/**
 * 20261006-chenweihua
 * 基于 useGuard + 项目 request 的便捷封装。
 * 适用于调用后端接口的场景（统一走 request，不直接用 fetch）。
 */
export function useRequestGuard(options: GuardOptions = {}) {
  const guard = useGuard(options);
  return {
    // R 必须随 config.responseType 一起泛型传递：Parameters 取泛型约束会把
    // responseType 宽化为整个 ResponseType 联合，导致与 request<T,R> 的默认 'json' 不兼容。
    async request<T, R extends ResponseType = 'json'>(
      config: CustomAxiosRequestConfig<R>
    ): Promise<[T | null, boolean]> {
      return guard.run<T>(async signal => {
        const res = await request<T, R>({ ...config, signal });
        return res as T;
      });
    },
    abort: guard.abort
  };
}

/**
 * 20261006-chenweihua
 * 统一打开链接工具
 * mode: newWindow = window.open / current = location.href
 */
export function openLink(url: string, mode: 'newWindow' | 'current' = 'newWindow'): void {
  if (!url) return;
  const target = url.startsWith('http') ? url : `https://${url}`;
  if (mode === 'newWindow') {
    window.open(target, '_blank', 'noopener,noreferrer');
  } else {
    window.location.href = target;
  }
}

/**
 * 20261006-chenweihua
 * 解析静态资源 URL（附件/图片等）
 * 处理相对路径自动补全
 */
export function resolveImStaticUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('data:')) return url;
  const base = (import.meta.env.VITE_STATIC_BASE as string) || '';
  return url.startsWith('/') ? `${base}${url}` : `${base}/${url}`;
}
