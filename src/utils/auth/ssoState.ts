/**
 * 依赖：无
 * 被依赖：_builtin/login/index.vue（SSO 跳转与回调）、router/guard/route.ts（URL 令牌交接）
 * 约束：state 只存 sessionStorage（随标签页关闭失效），一次性消费。
 *
 * 20261112-chenweihua：SSO 跳转携带随机 state，回调时校验一致性，防登录 CSRF（审计 M1）。
 *
 * 20261114（开源前独立安全审计 B5）：**移除「无 pending state 时放行」的兼容分支**。
 * 旧逻辑下，从未发起过 SSO 跳转的浏览器收到攻击者构造的 `?token=<攻击者令牌>&user=...`
 * 时校验直接返回 true，会话被固定到攻击者账号。现在任何回调都必须有本浏览器
 * 发起跳转时写入的 pending state，且必须一致。
 *
 * 兼容历史 SSO center / 兄弟应用的 `?token=` 直传路径由
 * `VITE_SSO_LEGACY_URL_TOKEN=Y` 显式开启（默认关闭），仅用于未改造完的过渡期；
 * 推荐路径是一次性票据 `?ticket=` 交换（见 router/guard/route.ts）。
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

/**
 * 校验回调 state；消费后标记。
 *
 * 无 pending state（本浏览器从未发起过 SSO 跳转）一律拒绝——这正是旧实现被
 * 会话固定攻击利用的入口。所有 SSO 发起方都必须调用 createSsoState() 并回显。
 */
export function verifySsoState(queryState: unknown): boolean {
  const expected = sessionStorage.getItem(SSO_STATE_KEY);
  if (!expected) return false;
  if (expected === CONSUMED_MARKER) return false;
  sessionStorage.setItem(SSO_STATE_KEY, CONSUMED_MARKER);
  return typeof queryState === 'string' && queryState.length > 0 && queryState === expected;
}
