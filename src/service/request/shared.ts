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

// 20261006-chenweihua：这里刻意不静态 import 用户 store。
// 本文件是请求封装的一部分，静态依赖它会让每个页面（含只读预览）在首屏就把
// 整站 API、路由表、IM WebSocket 一起拉进来。清会话只在刷新令牌失败时发生，
// 放到那个分支里按需引入即可，届时应用早已加载完毕。
import { getSessionToken, refreshSessionToken } from '@/utils/auth/tokenStore';
import { isLoginLandingPathname } from '@/utils/auth/customLoginEntryCore';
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
 *
 * 20261009-chenweihua：并发合并已下沉到 tokenStore 的 redeemOnce()（唯一换发入口）。
 * 这里原先还有一层 state.refreshTokenPromise 缓存，1 秒后才清空，既冗余又会在这段窗口里
 * 持续复用同一个失败结果 —— 后端 refresh token 一次性消费，重复换发必然踩空。
 */
async function handleRefreshToken() {
  // 20261014-chenweihua：登录落地页上不续期 —— 同 request/index.ts 的 ensureTokenBeforeSend。
  // 这些页面的语义就是「此刻没有会话」，换发必然失败，白打一次请求还打一串红字。
  // 放在响应侧是防御性的：即使将来某个接口漏配了后端白名单、真的回了 401，
  // 也只是这一次请求失败，不会连带把「凭据已失效」的日志和清登录态一起打出来。
  if (isLoginLandingPathname(window.location.pathname)) {
    return false;
  }

  const result = await refreshSessionToken();

  if (result === 'ok') {
    return true;
  }

  // 20261009-chenweihua：只有后端**明确**说这个 refresh 令牌失效了才清登录态。
  // 'unavailable'（网络不可达/超时/后端重启/5xx）只说明「暂时问不到」，
  // 而「问不到」不等于「没登录」—— 早先一律 resetStore()，后端每次重启
  // 都会把所有人踢出登录，正是用户反馈的「已登录却掉登录」的另一条来源。
  if (result === 'unavailable') {
    console.warn('[auth] 换发暂时不可用（网络或后端异常），保留当前登录态，稍后重试');
    return false;
  }

  // 换不到新令牌才认定会话失效，此时才需要用户 store 来清理
  const { useAuthStore } = await import('@/store/modules/auth');

  useAuthStore().resetStore();

  return false;
}

/**
 * 换发 access token 并重试原请求（供业务码过期与 HTTP 401 两条路径共用）。
 *
 * 20261009-chenweihua：去掉本地 Promise 缓存，直接透传给 tokenStore 的 redeemOnce()。
 * 合并必须只有一处实现，否则「以为合并了」的调用点会各自再打一次后端，
 * 而后端 refresh token 是一次性消费的 —— 并发换发就是「已登录却偶发掉登录」的根因。
 */
export async function handleExpiredRequest(_state: RequestInstanceState) {
  return handleRefreshToken();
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
