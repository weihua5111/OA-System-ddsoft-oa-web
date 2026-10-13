/**
 * 自定义登录入口 —— 后端回源层（20261013-chenweihua）
 *
 * 【需求】
 * 管理员在 /svc/login-settings 选中「全自定义」并填一个站内路由
 * （例如 /studio/preview/2100402580249108482/2100402580249108483），
 * 之后系统未登录 / 登录失效时一律直达该路由，**不经过内置 /login**。
 *
 * 【分层】
 * - customLoginEntryCore.ts：零依赖，读 localStorage + 归一化 + 路由名解析校验。
 *   **页面组件与 hooks 走这一层**，它们在 async 上下文里，不受模块求值顺序影响。
 * - 本文件：额外提供「本地无记录时回源一次未鉴权接口」的能力。
 *   它会动态 import service/api，因此只被 async 上下文（页面组件 / hooks / 守卫的
 *   try-catch 分支）使用。
 *
 * ⚠️ 路由守卫 src/router/guard/route.ts **刻意不复用本模块**，而是在自己文件里内联了
 *    「读 localStorage + pathname 比对」。原因见该文件 readCustomLoginEntryFromStorage
 *    的注释：本仓 router 存在 ESM 环，守卫新增任何静态 import 都会让
 *    tests/unit/router/guard/route.test.ts 多出 5 个失败。两边行为的一致性由
 *    tests/unit/utils/auth/custom-login-entry.test.ts 的对拍用例保证。
 *
 * 【取值策略：同步优先，回源兜底】
 * - localStorage 里有管理员保存过的设置 → core 同步判定，零延迟、零请求（同一浏览器的常态）
 * - localStorage 里没有（换浏览器 / 新设备 / 清过缓存）→ 回源一次**未鉴权**的
 *   GET /system/loginSettings（该接口本就是给未登录的登录页用的），结果写回 localStorage
 * - 同一页面生命周期内只回源一次（inflight 合并）
 */

import type { Router } from 'vue-router';
import {
  CUSTOM_LOGIN_TEMPLATE_ID,
  LOGIN_SETTINGS_STORAGE_KEY,
  applyCustomLoginRoute,
  customLoginPathname,
  isCustomLoginPathname,
  normalizeCustomLoginRoute,
  peekCustomLoginRoute,
  pickCustomLoginEntry as pickCustomLoginEntryCore,
  resetCustomLoginEntryCache as resetCoreCache
} from './customLoginEntryCore';

/** 回源请求的并发合并：同一页面生命周期内只发一次 */
let inflight: Promise<string> | null = null;

export {
  CUSTOM_LOGIN_TEMPLATE_ID,
  applyCustomLoginRoute,
  customLoginPathname,
  isCustomLoginPathname,
  normalizeCustomLoginRoute,
  peekCustomLoginRoute
};

/**
 * 解析自定义登录路由：本地命中直接返回，否则回源一次未鉴权接口。
 *
 * @returns '' 表示未启用「全自定义」（调用方应回退内置 /login）
 */
export async function resolveCustomLoginRoute(): Promise<string> {
  const peeked = peekCustomLoginRoute();
  if (peeked !== null) return peeked;

  if (!inflight) {
    inflight = (async () => {
      try {
        // 动态 import：不把 API 链静态拖进任何调用方的依赖图
        const { fetchGetLoginSettings } = await import('@/service/api/system/login-settings');
        const { data, error } = await fetchGetLoginSettings();
        if (!error && data?.templates) {
          const route =
            data.activeTemplate === CUSTOM_LOGIN_TEMPLATE_ID
              ? normalizeCustomLoginRoute(data.templates[CUSTOM_LOGIN_TEMPLATE_ID]?.customRoute)
              : '';
          // 回写本地：同一浏览器下次冷启动即可零请求命中
          try {
            window.localStorage.setItem(LOGIN_SETTINGS_STORAGE_KEY, JSON.stringify(data));
          } catch {
            /* localStorage 不可用时忽略，不影响本次解析结果 */
          }
          applyCustomLoginRoute(route);
          return route;
        }
      } catch (e) {
        // 后端不可达（离线 / 重启）时按「未启用」处理，退回内置登录页，不阻断导航
        console.warn('[login-entry] 读取自定义登录入口失败，回退到内置登录页:', e);
      }
      applyCustomLoginRoute('');
      return '';
    })().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

/**
 * 取「可直接用于跳转」的自定义登录入口。
 *
 * 在 core 的可解析性校验之上补一层：解析不到路由就返回 ''，
 * 让调用方回退内置登录页（防「跳过去 → 又被守卫踢回来」的死循环）。
 */
export function pickCustomLoginEntry(router: Router): string {
  return pickCustomLoginEntryCore(path => router.resolve(path));
}

/** 仅供测试使用：清空模块级缓存 */
export function resetCustomLoginEntryCache(): void {
  inflight = null;
  resetCoreCache();
}
