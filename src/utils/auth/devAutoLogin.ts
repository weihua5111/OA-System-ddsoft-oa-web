/**
 * 20261119-chenweihua：开发环境「自动以固定账号登录」。
 *
 * 解决的问题：本地开发/联调时每次清缓存或换浏览器都要手动登录一遍，
 * 想直接打开某个深链、某个看板页面时总要先被踢到登录页。
 *
 * 三条硬约束（决定这份实现的形态）：
 *
 * 1. **只在 dev 生效**。判据是编译期常量 `import.meta.env.DEV`，
 *    生产构建里它是 `false`，调用点整段被移除，这段代码不会被执行，
 *    管理账号也不会出现在产物里。绝不能只靠一个可被误配的开关。
 * 2. **走真实登录接口**，不做任何后端后门。令牌仍由 `/auth/login` 签发、
 *    仍只存在内存里、仍靠 HttpOnly 的 refresh cookie 静默续期 ——
 *    开发环境和生产环境的鉴权链路完全一致，不存在「只在开发时绕开鉴权」的路径。
 * 3. **用户主动退出后立刻停手**。退出时写一个 sessionStorage 标记，
 *    下次导航不再自动登录，登录页可以正常切身份；手动登录成功后清除标记。
 *    用 sessionStorage 而不是 localStorage：关掉标签页/重开浏览器即恢复自动登录，
 *    白天切号调试、第二天继续免登录，两种需求都满足。
 */

import { establishRefreshCredential, fetchLogin } from '@/service/api/auth';
import { getToken, setToken } from '@/store/modules/auth/shared';

/** 主动退出 / 主动切号的标记（sessionStorage，仅本标签页生命周期） */
const OPT_OUT_KEY = 'dev_auto_login_opt_out';

/** 并发导航共用同一次登录，避免同时打多个 /auth/login */
let pending: Promise<boolean> | null = null;

/**
 * 是否启用自动登录。
 *
 * 四个 env 必须齐备才生效（缺密码就当作没配，不猜默认值）：
 * 这样生产环境即使误留了 `VITE_AUTO_LOGIN=Y`，也不会因为代码里写死的
 * 默认账号而真的登进去。
 */
export function isDevAutoLoginEnabled(): boolean {
  if (!import.meta.env.DEV) return false;
  if (import.meta.env.VITE_AUTO_LOGIN !== 'Y') return false;

  return Boolean(import.meta.env.VITE_AUTO_LOGIN_USERNAME && import.meta.env.VITE_AUTO_LOGIN_PASSWORD);
}

/** 用户主动退出时调用：本标签页内不再自动登录 */
export function optOutDevAutoLogin() {
  try {
    sessionStorage.setItem(OPT_OUT_KEY, '1');
  } catch {
    /* 隐私模式下 sessionStorage 不可写：不影响登出本身 */
  }
}

/**
 * 供 auth store 的 logout() 调用。
 *
 * 单独包一层的原因：store 里的 `login()` / `logout()` 圈复杂度早已顶到 ESLint 上限
 * （login 27、上限 20，是仓库既有基线），在那里再加一个 `if (import.meta.env.DEV)`
 * 会直接把存量错误顶多一条。这里把它做成**无分支的单语句调用**，
 * dev 判断收进模块内部。
 */
export function markDevAutoLoginOptOut() {
  if (!import.meta.env.DEV) return;
  optOutDevAutoLogin();
}

/** 用户手动登录成功时调用：恢复自动登录（下次换浏览器/重开标签页仍免登录） */
export function optInDevAutoLogin() {
  try {
    sessionStorage.removeItem(OPT_OUT_KEY);
  } catch {
    /* 同上，忽略 */
  }
}

/** 供 auth store 的 login() 成功分支调用（同样是单语句、无分支，理由见 markDevAutoLoginOptOut） */
export function clearDevAutoLoginOptOut() {
  if (!import.meta.env.DEV) return;
  optInDevAutoLogin();
}

function isOptedOut(): boolean {
  try {
    return sessionStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * 确保当前已有会话；没有就用配置的账号真登录一次。
 *
 * @returns 是否已处于登录态（含「本来就已经登录」）
 */
export function ensureDevAutoLogin(): Promise<boolean> {
  if (!isDevAutoLoginEnabled()) return Promise.resolve(false);
  if (getToken()) return Promise.resolve(true);
  if (isOptedOut()) return Promise.resolve(false);

  if (!pending) {
    pending = doLogin().finally(() => {
      pending = null;
    });
  }

  return pending;
}

async function doLogin(): Promise<boolean> {
  const username = import.meta.env.VITE_AUTO_LOGIN_USERNAME as string;
  const password = import.meta.env.VITE_AUTO_LOGIN_PASSWORD as string;
  const tenantId = import.meta.env.VITE_AUTO_LOGIN_TENANT_ID?.trim() || '000000';
  const clientId = import.meta.env.VITE_APP_CLIENT_ID?.trim();

  // clientId 缺失是构建配置问题，发出去必然被后端拦；这里早失败并说清原因
  if (!clientId) {
    console.warn('[dev-auto-login] 缺少 VITE_APP_CLIENT_ID，跳过自动登录');
    return false;
  }

  try {
    const { data, error } = await fetchLogin({
      tenantId,
      clientId,
      grantType: 'password',
      username,
      password,
      browser: 'Chrome',
      os: 'Windows'
    });

    if (error || !data?.access_token) {
      console.warn('[dev-auto-login] 自动登录失败，按未登录处理:', error?.message || '无 access_token');
      return false;
    }

    setToken(data.access_token);
    // 与正常登录一致：补一张 refresh 票据，刷新页面后仍能静默续期
    establishRefreshCredential();
    console.info(`[dev-auto-login] 已自动登录为 ${username}（仅开发环境）`);

    return true;
  } catch (e) {
    // 后端没起、网络不通都会走到这里：不抛给守卫，让它按未登录流程跳登录页
    console.warn('[dev-auto-login] 自动登录异常，按未登录处理:', e instanceof Error ? e.message : e);
    return false;
  }
}
