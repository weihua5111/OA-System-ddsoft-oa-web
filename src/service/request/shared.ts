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

/**
 * 「连不上后台」的统一友好文案。
 *
 * 20261029-chenweihua：原先一次登录页加载会并发打 /auth/tenant/list、
 * /system/loginSettings、/auth/code 等多条请求，后端没起来时每条都各自弹一条
 * `网关不可用（502）：GET /auth/tenant/list — Bad Gateway`，红 toast 叠成一面墙：
 * 文字是排障用的（用户看不懂 502 与自己的关系），数量又制造了「出了很多事」的错觉。
 * 这里把这一类失败合并成一句可执行的提示；方法 / 接口 / 状态码这些排障信息
 * 早已由 describeHttpError、describeTransportFailure 打进控制台，一条都不会丢。
 */
const BACKEND_UNREACHABLE_MSG = '连不上后台服务（网络不通、后端未启动或响应超时），请确认后端服务状态后重试';

/** 提示时长：比默认略长，留出读完「后端没启动」这句话的时间 */
const UNREACHABLE_TOAST_DURATION = 8000;

/**
 * 节流窗口：同一个窗口内只提示一次。
 * 取值要大于「一轮页面加载并发失败」的总耗时（含 10s 超时），否则后到的超时请求
 * 会在第一条提示之后又补一条，等于没合并。
 */
const UNREACHABLE_TOAST_GAP = 30000;

/** 上一次弹出「连不上后台」的时间戳（0 = 从未弹过） */
let lastUnreachableToastAt = 0;

/** 弹出「连不上后台」提示（节流：30 秒内只弹一条） */
export function showBackendUnreachableOnce() {
  const now = Date.now();
  if (now - lastUnreachableToastAt < UNREACHABLE_TOAST_GAP) return;

  lastUnreachableToastAt = now;
  window.$message?.warning(BACKEND_UNREACHABLE_MSG, { duration: UNREACHABLE_TOAST_DURATION });
}

/**
 * 当前是否正处于「连不上后台」提示周期内。
 *
 * 用途：调用方自己那条「加载失败，已用本地缓存」的提示可以省掉 —— 全局那条已经
 * 说明了同一件事，叠着只会重新变成刷屏。判断依赖 lastUnreachableToastAt，
 * 而请求层的 onError 一定先于调用方拿到 error 执行，因此这里的时序是可靠的。
 */
export function isBackendUnreachableNoticeActive() {
  return Date.now() - lastUnreachableToastAt < UNREACHABLE_TOAST_GAP;
}
