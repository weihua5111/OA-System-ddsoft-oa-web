import axios from 'axios';
import { getSessionToken } from '@/utils/auth/tokenStore';
import type { SSOResult, SSOUser } from './sso';

// 20260324-陈伟华-SSO 认证 API
// 功能：封装所有与后端的认证交互
// 20260326-陈伟华-修改：baseURL 改为空字符串，让请求路径保持原始
// SSO API 路径（前端 src/api/sso.ts）：/sso/api/login、/sso/api/verify
// Vite 代理 /api/sso -> /sso/api rewrite，前端代码保持不变。
const request = axios.create({
  baseURL: '',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// 请求拦截器
request.interceptors.request.use(
  config => {
    // 20260324-陈伟华-添加应用 ID 和 Token
    config.headers['X-App-Id'] = import.meta.env.VITE_APP_ID;
    const token = getSessionToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  error => {
    return Promise.reject(error);
  }
);

// 响应拦截器
request.interceptors.response.use(
  response => {
    return response.data;
  },
  error => {
    console.error('[SSO API] 请求失败:', error);
    return Promise.reject(error);
  }
);

/**
 * 20260324-陈伟华-SSO 登录接口
 * @param username 用户名
 * @param password 密码
 * @param appId 应用 ID
 */
export async function ssoLogin(username: string, password: string, appId?: string): Promise<SSOResult> {
  try {
    const response = await request.post<SSOResult>('/sso/api/login', {
      username,
      password,
      appId: appId || import.meta.env.VITE_APP_ID
    });

    if (response.success) {
      return {
        success: true,
        token: response.token,
        user: response.user
      };
    }

    return {
      success: false,
      error: response.error || '登录失败'
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.response?.data?.message || error.message || '网络错误'
    };
  }
}

/**
 * 20260324-陈伟华-验证 Token 接口
 * @param token JWT Token
 * @param appId 应用 ID
 */
export async function verifyToken(token: string, appId?: string): Promise<SSOResult> {
  try {
    const response = await request.post<SSOResult>('/sso/api/verify', {
      token,
      appId: appId || import.meta.env.VITE_APP_ID
    });

    return response;
  } catch (error: any) {
    return {
      success: false,
      error: error.response?.data?.message || error.message || '验证失败'
    };
  }
}

/**
 * 20260324-陈伟华-登出接口
 * @param token JWT Token
 */
export async function ssoLogout(token: string): Promise<void> {
  try {
    await request.post('/sso/api/logout', { token });
  } catch (error) {
    console.error('[SSO API] 登出失败:', error);
  }
}
