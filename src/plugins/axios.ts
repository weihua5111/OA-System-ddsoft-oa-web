/**
 * axios 兼容性 shim
 * 从j前端 (trunk) 迁移，用于支持旧代码导入
 * @迁移日期 2026-05-28
 */
import axios from 'axios';
import { getToken } from '@/store/modules/auth/shared';

const baseURL = import.meta.env.VITE_BASE_URL || '/';

const instance = axios.create({
  baseURL,
  timeout: 30000,
});

// 请求拦截器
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

export { instance as axios };
