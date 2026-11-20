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
 * 「后台这一侧没给出可用答复」的两类提示。
 *
 * 20261110-chenweihua：分成两类而不是共用一句话。
 * 原先超时与「连不上」共用一条「网络不通、后端未启动或响应超时」的文案，
 * 于是后台明明是通的（实测直连 8083 单发 3~90ms、10 并发 ≤60ms）、只是请求在
 * 本地排到 10s 顶穿超时时，也被告知「请确认后端服务状态」—— 排查方向被这句话
 * 整个带偏（有人因此反复重启后端）。两类的原因、责任方、可执行动作都不同：
 *   · unreachable：连接层就没通（DNS 失败、拒连、断网）或网关回 502/503/504，
 *     用户该做的是「去确认后端的启动状态」；
 *   · timeout：连接建好了、后端也在跑，只是没在期限内回，用户该做的是「重试 /
 *     找具体慢接口」，而不是重启后端。
 * 归类仍由请求层合并成一条 toast（节流逻辑不变），只是措辞按类分开；
 * 超时阈值本身不动 —— 调宽阈值只会把「慢」藏起来，不是修复。
 */
export type UnreachableNoticeKind = 'unreachable' | 'timeout';

/** 连不上类：一句可执行的提示 */
const UNREACHABLE_MSG = '连不上后台服务（网络不通或后端未启动），请确认后端服务状态后重试';

/**
 * 组装超时类文案。
 * 带上实际的超时秒数（取自该请求自己的 timeout 配置，而不是写死 10s）：
 * 用户/开发看到「10s 没返回」会去找是哪条接口慢，看到「响应超时」只会去重启后端。
 */
function noticeTextOf(kind: UnreachableNoticeKind, timeoutMs?: number): string {
  if (kind === 'unreachable') return UNREACHABLE_MSG;
  const seconds = timeoutMs ? Math.round(timeoutMs / 1000) : 0;
  return `后台 ${seconds ? `${seconds}s 内` : ''}未返回响应（请求已超时），请稍后重试；持续超时需排查接口耗时`;
}

/**
 * 提示时长：比默认略长，留出读完这句话的时间
 */
const UNREACHABLE_TOAST_DURATION = 8000;

/**
 * 同类提示的最小间隔：30 秒。
 * 只有「提示已经过一次成功请求重置」后，下一次失败才会再次提示；
 * 这个间隔只是为了挡住「成功/失败快速抖动」造成的连弹。
 */
const UNREACHABLE_TOAST_GAP = 30000;

/**
 * 当前这一类失败是否已经提示过。
 * 语义从「30 秒节流」改为「一次故障周期只提示一次」：
 * 后端持续不可用时，不再每 30 秒补一条；只要有一次请求成功（后端恢复），
 * 调用 resetBackendUnreachableNotice 复位，下一次真正的失败才会重新提示。
 */
const noticeShown: Record<UnreachableNoticeKind, boolean> = { unreachable: false, timeout: false };

/** 每类提示最后一次弹出的时间戳（0 = 从未弹过），用于挡住抖动 */
const lastNoticeAt: Record<UnreachableNoticeKind, number> = { unreachable: 0, timeout: 0 };

/** 弹出「后台没给出可用答复」提示（同一故障周期只弹一条） */
export function showBackendUnreachableOnce(kind: UnreachableNoticeKind, timeoutMs?: number) {
  if (noticeShown[kind]) return;

  const now = Date.now();
  if (now - lastNoticeAt[kind] < UNREACHABLE_TOAST_GAP) return;

  noticeShown[kind] = true;
  lastNoticeAt[kind] = now;
  window.$message?.warning(noticeTextOf(kind, timeoutMs), { duration: UNREACHABLE_TOAST_DURATION });
}

/**
 * 有请求成功时复位提示状态。
 * 只在「成功」这一侧复位，失败侧不再自行解除，避免后端一直不通时反复刷屏。
 */
export function resetBackendUnreachableNotice() {
  noticeShown.unreachable = false;
  noticeShown.timeout = false;
}

/**
 * 当前是否正处于「后台没给出可用答复」提示周期内（任一类）。
 *
 * 用途：调用方自己那条「加载失败，已用本地缓存」的提示可以省掉 —— 全局那条已经
 * 说明了同一件事，叠着只会重新变成刷屏。
 */
export function isBackendUnreachableNoticeActive() {
  return noticeShown.unreachable || noticeShown.timeout;
}
