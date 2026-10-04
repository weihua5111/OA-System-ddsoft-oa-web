/**
 * 20260325-陈伟华-Axios 请求共享工具
 * 功能：提供 Authorization 请求头、Token 刷新、错误提示等请求相关工具函数
 *
 * 【统一登录】
 * - getAuthorization()：同时检查 app 本地 token 和 SSO 统一 token，
 *   保证 SSO 登录的 Token 也能正确发送到后端
 *
 * 【性能说明】
 * - localStorage.getItem() 为同步操作，< 0.1ms，零性能影响
 * - handleExpiredRequest 使用 Promise 缓存，防止并发刷新时重复请求
 * - showErrorMsg 使用防重机制（errMsgStack），避免同一错误重复弹出
 */

import { useAuthStore } from '@/store/modules/auth';
import { getSessionToken, refreshSessionToken } from '@/utils/auth/tokenStore';
import type { RequestInstanceState } from './type';

/**
 * 获取 Authorization 请求头
 * 说明：token 只保存在内存里，不再读 localStorage——避免 XSS 直接窃取会话凭据
 */
export function getAuthorization() {
  const token = getSessionToken();

  return token ? `Bearer ${token}` : null;
}

/**
 * refresh token
 * 用 HttpOnly 的 refresh cookie 换发新的 access token；换不到才认定会话失效并登出
 */
async function handleRefreshToken() {
  const { resetStore } = useAuthStore();

  const renewed = await refreshSessionToken();

  if (renewed) {
    return true;
  }

  resetStore();

  return false;
}

export async function handleExpiredRequest(state: RequestInstanceState) {
  if (!state.refreshTokenPromise) {
    state.refreshTokenPromise = handleRefreshToken();
  }

  const success = await state.refreshTokenPromise;

  setTimeout(() => {
    state.refreshTokenPromise = null;
  }, 1000);

  return success;
}

export function showErrorMsg(state: RequestInstanceState, message: string) {
  if (!state.errMsgStack?.length) {
    state.errMsgStack = [];
  }

  const isExist = state.errMsgStack.includes(message);

  if (!isExist) {
    state.errMsgStack.push(message);

    window.$message?.error(message, {
      onLeave: () => {
        state.errMsgStack = state.errMsgStack.filter(msg => msg !== message);

        setTimeout(() => {
          state.errMsgStack = [];
        }, 5000);
      }
    });
  }
}
