import { ElMessage } from 'element-plus';
import type { AxiosResponse } from 'axios';
import axios from 'axios';
import { getToken } from '@/store/modules/auth/shared';
import { localStorage } from '@/views/design/utils/storage';

/**
 * 20260328-修复：兼容多源 token（token 可能只存在于 localStg / sso_token / vue-ls）
 */
function resolveDesignAuthToken(): string {
  // 优先假设器专属 key（主应用所有登录路径已统一写入此 key）
  const raw = window.localStorage.getItem('access_token');
  // 20260810-陈伟华-修复：兜底 "undefined"/"null"/空字符串/JSON 等非法值，避免被当成真实 token 发出去
  if (
    typeof raw === 'string' &&
    raw.length > 0 &&
    raw !== 'undefined' &&
    raw !== 'null' &&
    !raw.startsWith('{') &&
    !raw.startsWith('[')
  ) {
    return raw;
  }
  // 兼容：主应用 soybean 用 localStg('token') 写的是 JSON 序列化后的字符串
  const t = window.localStorage.getItem('token');
  if (t) {
    try {
      const p = JSON.parse(t);
      const raw2 = typeof p === 'string' ? p : p?.tokenValue || p?.access_token;
      if (
        typeof raw2 === 'string' &&
        raw2.length > 0 &&
        raw2 !== 'undefined' &&
        raw2 !== 'null' &&
        !raw2.startsWith('{') &&
        !raw2.startsWith('[')
      ) {
        return raw2;
      }
    } catch {
      /* ignore */
    }
  }
  // 兼容：旧会话 token 可能只写在 sso_token
  const t2 = getToken();
  if (typeof t2 === 'string' && t2.length > 0) return t2;
  // 兼容：vue-ls 编码的 pro__Access-Token
  const vueLsStr = window.localStorage.getItem('pro__Access-Token');
  if (vueLsStr) {
    try {
      const p = JSON.parse(vueLsStr) as { value?: string };
      if (typeof p?.value === 'string' && p.value.length > 0) return p.value;
    } catch {
      /* ignore */
    }
  }
  return '';
}

/** 20260913-chenweihua-并发多个 401 只跳一次登录，避免连弹 */
let designAuthRedirecting = false;

function clearDesignAuthTokens() {
  try {
    localStorage.remove('access_token');
  } catch {
    /* ignore */
  }
  try {
    window.localStorage.removeItem('access_token');
    window.localStorage.removeItem('token');
    window.localStorage.removeItem('sso_token');
  } catch {
    /* ignore */
  }
}

/**
 * 20260913-chenweihua-认证失败去登录页；redirect 带回当前设计器地址，登录后可回来
 */
function redirectDesignToLogin(tip: string, silenceError?: boolean) {
  if (designAuthRedirecting) return;
  designAuthRedirecting = true;
  clearDesignAuthTokens();
  if (!silenceError) {
    ElMessage({
      message: tip || '认证失败，请重新登录',
      type: 'warning',
      duration: 3000
    });
  }
  const path = typeof location !== 'undefined' ? `${location.pathname}${location.search}${location.hash}` : '/';
  // 已在登录页则不再跳
  if (path.startsWith('/login')) {
    designAuthRedirecting = false;
    return;
  }
  const target = `/login?redirect=${encodeURIComponent(path)}`;
  window.setTimeout(() => {
    window.location.href = target;
  }, 400);
}

// 20260810-陈伟华-修复：把 baseURL 改为 /dev-api，让 design 的所有 API 请求能正确走 Vite 代理到后端。
//
// 背景：之前 baseURL = '' 时，request.ts 拼出来的 URL 是 /menu/getDesignData 直接打到 9527 前端端口，
// 而 design-proxy.ts 第 60 行已把 /menu 代理规则移除（避免拦截 /menu-admin 前端路由），
// 所以 /menu/* 没有任何代理 → vite 返回 404 Not Found。
//
// 主应用（soybean）的 src/utils/service.ts 第 89 行就是用 VITE_APP_BASE_API（/dev-api）作为前缀，
// 复用同样的代理出口即可，不必为 design 单独再加 /menu 代理（避免再次踩 /menu-admin 拦截坑）。
const DESIGN_BASE_URL = import.meta.env.VITE_APP_BASE_API || '/dev-api';

// 创建 axios 实例
const service = axios.create({
  // 20260310-修复：确保使用相对路径触发 Vite 代理
  // 开发环境必须使用相对路径，生产环境用 nginx 代理处理
  // 20260810-陈伟华-修复：见上方 DESIGN_BASE_URL 说明
  baseURL: DESIGN_BASE_URL,
  // 20260913-性能优化：将超时从500秒降低到30秒，避免长时间阻塞
  timeout: 30000,
  headers: { 'Content-Type': 'application/json;charset=utf-8' },
  // 20260106-修复：允许跨域请求并发送 Cookie，用于 SSO 自动登录
  withCredentials: true
});

// 请求拦截器
service.interceptors.request.use(
  (config: any) => {
    if (!config.headers) {
      throw new Error(`Expected 'config' and 'config.headers' not to be undefined`);
    }

    // 20260316-修复：调试，输出请求 URL
    // console.log('[request] 请求URL:', config.url, 'baseURL:', config.baseURL)

    // 20260310-修复：与主应用多源 token 对齐，避免 Network 中无 Authorization
    const token = resolveDesignAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      config.headers['Access-Token'] = token;
      config.headers.userAccessToken = token;
      // 写回 design 专用 key，后续读取 access_token 时也能命中
      if (!window.localStorage.getItem('access_token')) {
        window.localStorage.setItem('access_token', token);
      }
    }

    // 20260310-修复：添加 trunk 项目的标识请求头
    // 20260329-修复：统一使用全小写 clientid，与后端配置一致
    config.headers.clientid = import.meta.env.VITE_APP_CLIENT_ID || 'e5cd7e4891bf95d1d19206ce24a7b32e';
    config.headers['Accept-Language'] = 'zh-cn';
    config.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    config.headers.Pragma = 'no-cache';
    config.headers.Expires = '0';

    // 20260310-修复：文件上传特殊处理
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }

    return config;
  },
  (error: any) => {
    return Promise.reject(error);
  }
);

// 响应拦截器
service.interceptors.response.use(
  (response: AxiosResponse) => {
    // 20260316-修复：调试，输出响应状态和数据
    // console.log('[request] 响应状态:', response.status, '数据:', response.data)

    // 20260127-修复：特殊处理，如果响应数据直接是数组，直接返回 data
    if (response.data instanceof Array) {
      return response.data;
    }

    // 20260811-陈伟华-修复：禁止在 HTTP 2xx 但 body 为空时返回假成功。
    // 原因：之前 return { code: 200, success: true, msg: '操作成功' }，
    //          当后端没有 /menu/saveDesignPage 等接口时，网关兜底返回 200 空 body，
    //          前端被模拟成"保存成功"，但实际啥都没保存——刷新后页面丢失。
    // 正确做法：HTTP 200 + body 为空 = 网络/路由异常，让上层走 reject，
    //          让 ElMessage 显示真实错误，强制前端感知失败。
    const raw = response.data;
    if (raw === null || raw === undefined) {
      const errMsg = `后端返回空响应（HTTP ${response.status}）— 接口可能不存在或网关兜底`;
      console.warn('[request] 后端返回空 body，URL:', response.config?.url, '状态:', response.status);
      if (!response.config?.silenceError) {
        ElMessage({ message: errMsg, type: 'error', duration: 6000 });
      }
      return Promise.reject(new Error(errMsg));
    }
    if (typeof raw !== 'object') {
      return raw;
    }

    // 20260106-修复：处理 AjaxJson 格式的响应（后台 SSO 接口）
    // AjaxJson结构: { success: boolean, msg: string, errorCode: string, body: { code, ...data } }
    const { code, msg, success, message, data } = raw as Record<string, unknown>;

    // 20260129-修复：处理会话被踢出的情况（与 Trunk 保持一致）
    // 错误码 110105 表示会话被其他设备踢出
    // 注意：sessionCheck.ts 中已经处理了这个错误码，这里作为双重保险
    if (code === '110105') {
      console.warn('[request] 检测到会话被踢出，错误码: 110105');
      // 不显示错误消息，由 sessionCheck.ts 统一处理
      return Promise.reject(new Error('会话已失效'));
    }

    // 20260109-修复：优先检查 success 字段（支持七法和字符串）
    if (success === true || success === 'true') {
      return response.data;
    }

    // 20260106-修复：兼容原有的 code 字段检查
    // 20260326-修复：兼容字符串 '200'（部分网关序列化机），避免误判导致业务求 ElMessage.error(操作成功)
    if (code === 200 || code === '200' || code === '0' || code === 0) {
      return response.data;
    } else if (code === 401) {
      // 20260913-chenweihua-认证失败：清会话并去登录页（带 redirect），勿只 toast 留在空画布
      redirectDesignToLogin((message || msg || '认证失败，无法访问系统资源') as string, response.config?.silenceError);
      return Promise.reject(new Error((message || msg || '认证失败') as string));
    }

    // 响应数据为二进制流处理（Excel解压）
    if (response.data instanceof ArrayBuffer) {
      return response;
    }

    // 20260111-兼容只有 data 字段没有 code/success 的响应格式（如 config/findData）
    if (data !== undefined && code === undefined && success === undefined) {
      return response.data;
    }

    // 20260109-修复：只有在 success 明确为 false 时才显示错误消息
    // 20260321-Claude-添加 silenceError 选项，SSO验证等接口不应在 success=false 时弹窗
    if ((success === false || success === 'false') && !response.config.silenceError) {
      const errorMsg = message || msg || '系统错误';
      ElMessage({
        message: errorMsg,
        type: 'error'
      });
      return Promise.reject(new Error(errorMsg));
    }

    // 20260106-修复：其他情况直接返回响应数据
    return response.data;
  },
  (error: any) => {
    // 20260109-修复：处理网络错误等情况
    // 20260913-chenweihua-HTTP 401 与业务码 401 同样跳登录
    if (error.response?.status === 401) {
      const data = error.response?.data;
      const tip = data?.msg || data?.message || '认证失败，无法访问系统资源';
      redirectDesignToLogin(tip, error.config?.silenceError || error.config?.skipGlobalError);
      return Promise.reject(error);
    }
    if (error.response && error.response.data) {
      const { detail, message, msg } = error.response.data;
      const errorMsg = detail || message || msg || '系统错误';
      const skipGlobal = error.response.config?.skipGlobalError;

      if (!skipGlobal) {
        // token 过期,重新登录
        if (detail === 'Signature has expired.') {
          redirectDesignToLogin('登录已过期，请重新登录', false);
        } else {
          ElMessage({
            message: errorMsg,
            type: 'error'
          });
        }
      }
      return Promise.reject(
        Object.assign(new Error(errorMsg), {
          _responseData: error.response.data
        })
      );
    }
    return Promise.reject(error);
  }
);

// 导出 axios 实例
export default service;
