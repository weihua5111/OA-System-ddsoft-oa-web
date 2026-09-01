/**
 * axios 兼容性 shim
 * 从j前端 (trunk) 迁移，用于支持旧代码导入
 * @迁移日期 2026-05-28
 */
import axios from 'axios';
import { getToken } from '@/store/modules/auth/shared';
import createIdempotentInterceptor from '@/utils/idempotent';

const baseURL = import.meta.env.VITE_BASE_URL || '/';

const instance = axios.create({
  baseURL,
  timeout: 30000,
});

// 幂等拦截器：自动去重重复写请求，避免触发后端"不允许重复提交"
const idempotent = createIdempotentInterceptor();

// 请求拦截器（幂等优先，先做去重，再注入登录态）
instance.interceptors.request.use(
  idempotent.requestInterceptor,
  (error) => Promise.reject(error)
);
instance.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 响应拦截器：处理大数字精度问题
instance.interceptors.response.use(
  (response) => {
    const text = typeof response.data === 'string'
      ? response.data
      : JSON.stringify(response.data);

    const parsed = JSON.parse(text, (_key: string, value: unknown) => {
      if (typeof value === 'number' && !Number.isSafeInteger(value)) {
        return String(value);
      }
      return value;
    });

    response.data = parsed;
    return response.data;
  },
  (error) => {
    if (error.response?.status !== 404) {
      console.error('axios error:', error);
    }
    return Promise.reject(error);
  }
);

// 幂等响应拦截器（最后注册，反序执行时最先拿到完整 response，缓存后再继续链路）
instance.interceptors.response.use(
  idempotent.responseInterceptor,
  idempotent.errorInterceptor
);

export { instance as axios };
