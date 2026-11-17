/**
 * 请求活跃度计数（供「真闲」预加载调度器读取）。
 *
 * 只维护一个全局「进行中的请求数」，不关心请求细节：
 * - request 拦截器 +1，response 拦截器（成功/失败两分支）-1，天然成对；
 * - 取值用 Math.max(0, ...) 兜底，极端拦截器异常也不会把计数打成负数
 *   （负值会让「无请求」判据失效）。
 */
let pendingCount = 0;

/** 请求发出（request 拦截器进入）时 +1 */
export function markPendingRequestStart(): void {
  pendingCount += 1;
}

/** 请求结束（response 拦截器成功或失败分支）时 -1 */
export function markPendingRequestEnd(): void {
  pendingCount = Math.max(0, pendingCount - 1);
}

/** 当前进行中的请求数；0 表示网络空闲 */
export function getPendingRequestCount(): number {
  return pendingCount;
}
