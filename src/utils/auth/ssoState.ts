/**
 * 依赖：无
 * 被依赖：_builtin/login/index.vue（SSO 跳转与回调）、router/guard/route.ts（URL 令牌交接）
 * 约束：state 只存 sessionStorage（随标签页关闭失效），一次性消费。
 *
 * 20261112-chenweihua：SSO 跳转携带随机 state，回调时校验一致性，防登录 CSRF（审计 M1）。
 * 兼容边界：历史 SSO center / 兄弟应用的一次性 URL 交接不回显 state——本浏览器未发起过
 * 跳转（无 pending state）时放行，由后端鉴权兜底；发起过跳转则必须回显且一致。
 * 彻底消除会话固定仍需后端改为「一次性授权码换 token」，见审计报告 M1 修复状态。
 */

const SSO_STATE_KEY = '__sso_state';
// 20261112-chenweihua：消费后不能直接删 key——删除会让重放落入「未发起跳转」的
// 放行分支。用标记位区分「从未发起」与「已消费」，重放一律拒绝
const CONSUMED_MARKER = '__consumed__';

/** 发起 SSO 跳转前生成并暂存 state */
export function createSsoState(): string {
  const state =
    typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  sessionStorage.setItem(SSO_STATE_KEY, state);
  return state;
}

/** 校验回调 state；消费后标记。未发起过跳转时放行（兼容不回显 state 的旧交接） */
export function verifySsoState(queryState: unknown): boolean {
  const expected = sessionStorage.getItem(SSO_STATE_KEY);
  if (!expected) return true;
  if (expected === CONSUMED_MARKER) return false;
  sessionStorage.setItem(SSO_STATE_KEY, CONSUMED_MARKER);
  return typeof queryState === 'string' && queryState.length > 0 && queryState === expected;
}
