/**
 * 保存链路的登录态恢复（B）与失效识别（A 的判据）
 *
 * ============================ 为什么要单独一个模块 ============================
 *
 * 20261013-chenweihua：用户反馈「点保存提示保存失败，后台明明是通的」。
 * 查后端日志发现真相与提示完全不是一回事：
 *
 *   08:26:03–08:26:26  POST /studio/page → 401，共 24 次，**成功 0 次**
 *                      /auth/refresh   → 61 次，每次 0–1ms（业务失败）
 *   08:25:29           后端刚重启完成（耗时 248 秒）
 *
 * 后端重启 ⇒ Redis 里 `satoken:login:*` 计数为 0 ⇒ 会话全没了。
 * 而 access token 只存内存（刻意不落 localStorage 防 XSS，见 tokenStore），
 * 页面里的那份此时已是一张后端不认的废票 ⇒ 每个保存请求 4ms 内被拒。
 *
 * 所以**保存确实没成功**（内容真的没落库），但原因不是保存逻辑出错，
 * 而是登录态断了。这两件事必须能被区分：
 *   · 说「保存失败，请重试」→ 用户反复点重试，而登录态没恢复时点多少次都没用；
 *   · 说「登录状态已失效，请重新登录」→ 用户知道该做什么。
 *
 * 本模块提供两件事：
 *   ① isAuthExpiredError  —— 判断一个保存错误是不是登录态问题（供文案使用）
 *   ② recoverAuthForSave  —— 保存失败时主动换一张令牌并重试（供保存编排使用）
 *
 * 依赖方向：core 不反向依赖 composables，可独立单测。
 */

import { isSessionCredentialInvalid, refreshSessionToken } from '@/utils/auth/tokenStore';

/**
 * 后端在凭据失效时固定使用的文案。
 *
 * 与 tokenStore 里的 CREDENTIAL_INVALID_MSG 同源，但**不能**直接复用那个常量：
 * 那是模块私有的（未 export），而这里判的是「保存请求的失败」，
 * 还要额外覆盖「后端根本没回业务体」的纯 HTTP 401 形态。
 */
const CREDENTIAL_INVALID_MSG = /登录状态已失效|登录已过期|未登录|请重新登录|Token无效|令牌无效/;

/**
 * 判断一个保存错误是否源于「登录态失效」。
 *
 * 三条判据，命中任意一条即为真：
 *   ① HTTP 401/403 —— 鉴权层直接拒绝（后端 sa-token 的标准形态）
 *   ② 业务码 401/403，或业务码 500 但 msg 命中凭据失效语义
 *      （后端 R.fail 的默认码就是 500，与「HTTP 500 服务器内部错误」是两回事，
 *        只能靠 msg 区分 —— 这是踩过的坑）
 *   ③ tokenStore 明确认定凭据已失效（内存无令牌 + 上次换发被拒）
 *
 * 刻意**不**把「网络不可达 / 超时 / 后端重启」算进来：那些情况下会话可能仍然有效，
 * 提示「请重新登录」是误导 —— 后端重启一次就把所有人赶去登录页，正是要避免的行为。
 *
 * @param error 保存链路上抛出的错误（形态不固定：AxiosError / Error / 裸对象）
 */
export function isAuthExpiredError(error: unknown): boolean {
  if (!error) return false;

  const rec = error as {
    status?: unknown;
    code?: unknown;
    msg?: unknown;
    message?: unknown;
    response?: { status?: unknown; data?: { code?: unknown; msg?: unknown } };
  };
  const resp = rec.response;

  // ① HTTP 401/403：无论有没有响应体都算
  const httpStatus = Number(resp?.status ?? rec.status);
  if (httpStatus === 401 || httpStatus === 403) return true;

  // ② 业务码：先看 HTTP 体，再看错误对象自身（flatRequest 会把业务错误重抛成裸错误）
  const bodyMsg = typeof resp?.data?.msg === 'string' ? resp.data.msg : '';
  const bizCode = Number(resp?.data?.code ?? rec.code);
  if (bizCode === 401 || bizCode === 403) return true;
  if (CREDENTIAL_INVALID_MSG.test(bodyMsg)) return true;
  if (CREDENTIAL_INVALID_MSG.test(inlineMessageOf(rec))) return true;

  // ③ 兜底问令牌层：它比我更清楚凭据是否已被后端明确拒绝
  return isSessionCredentialInvalid();
}

/**
 * 取错误对象自身携带的文案。
 *
 * `msg` 与 `message` 两种键都要认：flatRequest 重抛业务错误时给的是前者，
 * 而原生 Error / axios 消息给的是后者。
 */
function inlineMessageOf(rec: { msg?: unknown; message?: unknown }): string {
  if (typeof rec.msg === 'string') return rec.msg;
  return typeof rec.message === 'string' ? rec.message : '';
}

/**
 * 保存失败时的登录态恢复：换一张新令牌，让调用方重试一轮。
 *
 * 为什么保存链路需要它，而不能只依赖 axios 响应拦截器：
 *   拦截器只在「换发成功」时才重发（`renewed` 为真）。而后端重启后
 *   refresh cookie 同样失效 ⇒ 换发失败 ⇒ 请求不会重发、错误直接抛给保存编排，
 *   于是表现为「保存失败」。这在语义上没错（确实存不进去），但**不该就此静默**：
 *   只要换发其实成功过一次（比如后端刚重启完、Redis 会话还在），
 *   重试一轮就能把这次保存真正落库，用户完全不必被打断。
 *
 * 语义约定：
 *   · 返回 true  ⇒ 换到了新令牌，调用方**应该**重试这次保存；
 *   · 返回 false ⇒ 换不到（凭据真失效 / 后端不可达），调用方按原失败处理。
 *
 * 失败不抛错：本函数只回答「能不能继续」，诊断信息由调用点的文案与日志负责。
 */
export async function recoverAuthForSave(): Promise<boolean> {
  try {
    // 走 tokenStore 的唯一换发入口 redeemOnce()：并发合并与失败冷却都在那里，
    // 在此再包一层 Promise 缓存就等于把合并做散（旧问题的成因）。
    const result = await refreshSessionToken();
    if (result === 'ok') return true;
    // 'unavailable' 是「暂时问不到」而非「没登录」，这里返回 false 但**不**清登录态，
    // 登录态是否清理由 tokenStore 内部按三态自行判定。
    return false;
  } catch {
    return false;
  }
}
