/**
 * 幂等 Token 拦截器
 * @description 自动处理 POST/PUT/PATCH 请求的幂等性，防止重复提交
 * @module utils/idempotent
 * @see docs/08-前端性能优化规范.md#4.3-接口幂等Token
 */

import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { genUUID } from '@/utils/uuid';

interface IdempotentCache {
  time: number;
  result: unknown;
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

export interface IdempotentConfig {
  /** 缓存有效期（毫秒），默认 5000ms */
  cacheTime?: number;
  /** 幂等 Token 请求头名，默认 X-Idempotent-Token */
  tokenHeader?: string;
  /** 生成 UUID 的函数，默认使用兼容非安全上下文的 genUUID */
  uuidGenerator?: () => string;
  /** 是否启用，默认 true */
  enabled?: boolean;
}

/**
 * 创建幂等 Token 拦截器
 * @description 自动为 POST/PUT/PATCH 请求注入幂等 Token，缓存 5 秒内相同请求的结果
 * @param config 幂等配置
 * @returns 包含请求拦截器和响应拦截器的对象
 */
export function createIdempotentInterceptor(config: IdempotentConfig = {}) {
  const { cacheTime = 5000, tokenHeader = 'X-Idempotent-Token', uuidGenerator = genUUID, enabled = true } = config;

  const cacheMap = new Map<string, IdempotentCache>();
  const pendingMap = new Map<string, PendingRequest[]>();

  function getCacheKey(axiosConfig: InternalAxiosRequestConfig): string {
    const method = axiosConfig.method?.toLowerCase() ?? '';
    const url = axiosConfig.url ?? '';
    const data = axiosConfig.data ? JSON.stringify(axiosConfig.data) : '';
    return `${method}:${url}:${data}`;
  }

  function cleanExpiredCache(): void {
    const now = Date.now();
    for (const [key, value] of cacheMap.entries()) {
      if (now - value.time > cacheTime) {
        cacheMap.delete(key);
      }
    }
  }

  const requestInterceptor = (
    axiosConfig: InternalAxiosRequestConfig
  ): InternalAxiosRequestConfig | Promise<InternalAxiosRequestConfig> => {
    if (!enabled) return axiosConfig;

    const method = axiosConfig.method?.toLowerCase() ?? '';
    if (!['post', 'put', 'patch'].includes(method)) {
      return axiosConfig;
    }

    const cacheKey = getCacheKey(axiosConfig);
    cleanExpiredCache();

    const cached = cacheMap.get(cacheKey);
    if (cached && Date.now() - cached.time < cacheTime) {
      const pending = pendingMap.get(cacheKey);
      if (pending) {
        return new Promise<InternalAxiosRequestConfig>((resolve, reject) => {
          // PendingRequest.resolve 形参为 unknown（响应拦截器回传 response.data），
          // Promise 的 resolve 只接受 Config，这里包一层断言适配，运行时行为不变。
          pending.push({ resolve: value => resolve(value as InternalAxiosRequestConfig), reject });
          pendingMap.set(cacheKey, pending);
        });
      }
      axiosConfig.adapter = () =>
        Promise.resolve({
          data: cached.result,
          status: 200,
          statusText: 'OK',
          headers: {},
          config: axiosConfig
        });
      return axiosConfig;
    }

    const existingPending = pendingMap.get(cacheKey);
    if (existingPending) {
      return new Promise<InternalAxiosRequestConfig>((resolve, reject) => {
        existingPending.push({ resolve: value => resolve(value as InternalAxiosRequestConfig), reject });
        pendingMap.set(cacheKey, existingPending);
      });
    }

    pendingMap.set(cacheKey, []);
    axiosConfig.headers.set(tokenHeader, uuidGenerator());
    return axiosConfig;
  };

  // 形参/返回值对齐 axios 响应拦截器契约（AxiosInterceptorFulfilled），运行时仍原样返回 response。
  const responseInterceptor = (response: AxiosResponse): AxiosResponse => {
    const method = response.config.method?.toLowerCase() ?? '';
    if (!['post', 'put', 'patch'].includes(method)) {
      return response;
    }

    const cacheKey = getCacheKey(response.config);
    cacheMap.set(cacheKey, { time: Date.now(), result: response.data });

    const pending = pendingMap.get(cacheKey) ?? [];
    for (const p of pending) {
      p.resolve(response.data);
    }
    pendingMap.delete(cacheKey);

    return response;
  };

  const errorInterceptor = (error: unknown): Promise<never> => {
    const axiosError = error as { config?: InternalAxiosRequestConfig };
    if (axiosError.config) {
      const method = axiosError.config.method?.toLowerCase() ?? '';
      if (['post', 'put', 'patch'].includes(method)) {
        const cacheKey = getCacheKey(axiosError.config);
        const pending = pendingMap.get(cacheKey) ?? [];
        for (const p of pending) {
          p.reject(error);
        }
        pendingMap.delete(cacheKey);
      }
    }
    return Promise.reject(error);
  };

  const clearCache = (): void => {
    cacheMap.clear();
    pendingMap.clear();
  };

  return {
    requestInterceptor,
    responseInterceptor,
    errorInterceptor,
    clearCache
  };
}

export default createIdempotentInterceptor;
