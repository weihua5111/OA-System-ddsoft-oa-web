/**
 * 认证存储共享工具
 * 功能：统一设计器与主应用的 token 存储
 *
 * 【存储结构】
 * - 模块内存：access token 的唯一真源，刷新页面即丢失，靠 refresh cookie 静默换发
 * - localStorage：只保留 sso_user / sso_backend / login_type 等非凭据信息，
 *   供跨应用识别登录方式，不再落任何 token
 *
 * 【为什么不再写 localStorage】
 * localStorage 里的 token 对所有脚本可读，一次 XSS 就能被整体窃走并长期复用；
 * 内存里的模块级变量不挂在 window 上，注入脚本无法读取。
 */

import { clearSessionToken, getSessionToken, setSessionToken } from '@/utils/auth/tokenStore';
import { clearSensitiveIndexedDb } from '@/utils/auth/clearSensitiveIndexedDb';

/** 统一取 access token（design 和 main 共用同一份内存值） */
export function getToken(): string {
  return getSessionToken();
}

/** 统一写 access token（只进内存） */
export function setToken(token: string) {
  setSessionToken(token);
}

/**
 * 清理认证存储
 *
 * 说明：凭据只清内存 —— access token 从未写进 localStorage，清空模块变量即彻底失效。
 * localStorage 侧的 sso_* 只是非敏感的登录方式标记（sso_user / login_type / ...），
 * 一并清掉保证任何登录方式的登出都能完全清理状态。
 *
 * 注意：sso_token 这行只为清理本应用改造前遗留的历史数据保留，当前不会再被写入；
 * 依赖它做跨应用取令牌的兄弟应用请改走 POST /auth/refresh（详见 tokenStore.ts）。
 */
export function clearAuthStorage() {
  clearSessionToken();
  localStorage.removeItem('sso_token');
  localStorage.removeItem('sso_user');
  localStorage.removeItem('sso_backend');
  localStorage.removeItem('login_type');
  localStorage.removeItem('login_app_id');
  window.localStorage.removeItem('access_token');
  // 旧系统遗留的用户身份 key：当前代码不再写入，但历史残留会污染
  // getImSessionUserId / UserSelector 等按 key 读取用户身份的逻辑（残留值 ≠ 当前用户时静默出错），
  // 登出时一并清掉以彻底消除污染。清单要全：只清一部分，剩下的会以脏数据形式继续留在盘上。
  window.localStorage.removeItem('USER_ID');
  window.localStorage.removeItem('USER_NAME');
  window.localStorage.removeItem('USER_PHOTO');
  window.localStorage.removeItem('user_id');
  window.localStorage.removeItem('userId');
  window.localStorage.removeItem('pro__USER_ID');
  // 设计器子应用写入的用户资料快照，同样属身份信息
  window.localStorage.removeItem('sso_user_info');

  // 20261114（审计 M1）：IndexedDB 里的 IM 消息 / E2EE 私钥 / 设计器快照不随
  // localStorage 清空而消失，共享设备上会串号。这里做 best-effort 异步清理，
  // 保证 clearAuthStorage 仍是同步函数（多处守卫依赖它的同步语义）。
  clearSensitiveIndexedDb().catch(() => {
    // 清理失败不影响登出；实现内部已保证不抛，这里只防未来改动引入异常
  });
}

/**
 * 20261114（审计 M1）：可等待版本，供主动登出流程在跳转到登录页前完成清理。
 * clearAuthStorage 里的异步清理是即发即忘，主动登出用这个版本更彻底。
 */
export async function clearAuthStorageAsync(): Promise<void> {
  clearAuthStorage();
  await clearSensitiveIndexedDb();
}
