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
import { localStg } from '@/utils/storage';
import type { RequestInstanceState } from './type';

/**
 * 20260325-陈伟华-获取 Authorization 请求头
 * 说明：优先使用 app 本地 token，fallback 到 SSO 统一 token
 *       保证 SSO 登录产生的 Token 也能正确携带在 API 请求头中
 */
export function getAuthorization() {
  const token = localStg.get('token') || localStorage.getItem('sso_token') || '';
  const Authorization = token ? `Bearer ${token}` : null;

  return Authorization;
}

/** refresh token */
async function handleRefreshToken() {
  const { resetStore } = useAuthStore();

  // const rToken = localStg.get('refreshToken') || '';
  // const { error, data } = await fetchRefreshToken(rToken);
  // if (!error) {
  //   localStg.set('token', data.token);
  //   localStg.set('refreshToken', data.refreshToken);
  //   return true;
  // }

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
