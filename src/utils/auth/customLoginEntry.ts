/**
 * 20261013-chenweihua：自定义登录入口（登录页设置第 8 种风格「全自定义」）
 *
 * 【需求】
 * 管理员在 /svc/login-settings 选中「全自定义」并填一个站内路由
 * （例如 /studio/preview/2100402580249108482/2100402580249108483），
 * 之后系统未登录 / 登录失效时一律直达该路由，**不经过内置 /login**。
 *
 * 【为什么单独一个模块，而不是直接读 useLoginSettings】
 * 路由守卫（src/router/guard/route.ts）与 useRouterPush（toLogin）都要用这份配置，
 * 而 useLoginSettings 是 Vue composable、且静态依赖 API 层。守卫静态引入它会把
 * 「页面组件 → composable → 整条 API 链」拖进守卫的依赖图，加剧既有的循环依赖风险
 * （见 router/routes/builtin.ts 顶部关于 ESM 环的说明）。
 * 这里只读 localStorage（同步、零依赖），回源时用**动态 import**，守卫的静态依赖图不变。
 *
 * 【取值策略：同步优先，回源兜底】
 * - localStorage 里有管理员保存过的设置 → 直接同步判定，零延迟、零请求（同一浏览器的常态）
 * - localStorage 里没有（换浏览器 / 新设备 / 清过缓存）→ 回源一次**未鉴权**的
 *   GET /system/loginSettings（该接口本就是给未登录的登录页用的），结果写回 localStorage
 * - 同一页面生命周期内只回源一次（inflight 合并）
 *
 * 【为什么必须在这里判「路由是否可用」】
 * 管理员可以填任何路径。若填的是需要登录的动态路由、或已被删除的路径，
 * 未登录时它解析出来就是 not-found，守卫会再次把用户踢向登录入口 → 死循环。
 * pickCustomLoginEntry() 用 router.resolve() 校验，解析不到就回退内置 /login，
 * 保证「最坏情况退回默认登录页」而不是白屏。
 */

import type { Router } from 'vue-router';

/** 第 8 种登录风格的模板 ID */
export const CUSTOM_LOGIN_TEMPLATE_ID = 'custom';

/** 与 useLoginSettings 共用的 localStorage key —— 必须一致，否则读不到管理员保存的配置 */
const STORAGE_KEY = 'login_page_settings_v1';

/** 自定义路由长度上限，超出视为配置错误（避免把超长字符串塞进地址栏） */
const MAX_ROUTE_LENGTH = 512;

/**
 * 已解析出的自定义登录路由，三态：
 *   null      尚未解析（本机没有登录设置记录，需回源）
 *   ''        已确认未启用「全自定义」
 *   '/xxx'    已启用，值为去空白后的站内路由
 */
let resolved: string | null = null;

/** 回源请求的并发合并：同一页面生命周期内只发一次 */
let inflight: Promise<string> | null = null;

/**
 * 归一化并校验管理员填写的自定义登录路由。
 *
 * 校验只针对 pathname 部分（`/x?a=1#b` 按 `/x` 判），但**返回值保留查询串与 hash** ——
 * 登录页可能需要带参数（如 `/login-page?from=guard`），跳转时由调用方用
 * splitRedirectLocation 拆成 path/query/hash 三段传给 vue-router。
 *
 * 拒绝的情况（返回空串）：
 * - 非字符串 / 空串 / 超过 512 字符
 * - 不以 `/` 开头（只支持站内路由，不接受 `studio/preview/...` 这种漏写斜杠的）
 * - 含 `://` 或以 `//` 开头（外链 / 协议相对地址）
 * - 指向 `/login` 或其子路径（内置登录页 → 自定义 → 内置，死循环）
 * - 含 `..`（路径穿越）
 *
 * 其余情况去掉首尾空白，并把 pathname 结尾多余的 `/` 去掉（根路径 `/` 除外）。
 */
export function normalizeCustomLoginRoute(raw: unknown): string {
  if (typeof raw !== 'string') return '';

  const value = raw.trim();
  if (!value || value.length > MAX_ROUTE_LENGTH) return '';
  if (!value.startsWith('/')) return '';
  if (value.startsWith('//')) return '';
  if (value.includes('://')) return '';
  if (value.includes('..')) return '';

  const pathOnly = customLoginPathname(value);
  if (pathOnly === '/login' || pathOnly.startsWith('/login/')) return '';

  // 去掉 pathname 结尾多余的斜杠：'/studio/preview//' → '/studio/preview'；'/' 本身保留。
  // 查询串与 hash 原样拼回，避免把登录页需要的参数丢掉。
  let normalizedPath = pathOnly;
  while (normalizedPath.length > 1 && normalizedPath.endsWith('/')) {
    normalizedPath = normalizedPath.slice(0, -1);
  }
  return normalizedPath + value.slice(pathOnly.length);
}

/** 取自定义路由里的 pathname 部分（去掉 ?query 与 #hash） */
export function customLoginPathname(configured: string): string {
  if (!configured) return '';
  const cut = configured.search(/[?#]/);
  return cut >= 0 ? configured.slice(0, cut) : configured;
}

/**
 * 同步读取本地缓存的自定义登录路由（不发请求）。
 *
 * @returns null = 未知（本机没有登录设置记录，需要回源）；'' = 未启用；否则为路由
 */
export function peekCustomLoginRoute(): string | null {
  if (resolved !== null) return resolved;

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // 隐私模式 / localStorage 被禁用：按「未知」处理，交给回源
    return null;
  }
  if (!raw) return null;

  let parsed: { activeTemplate?: string; templates?: Record<string, { customRoute?: string }> } | null = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  // 没有 templates 说明这份记录不是登录设置（或结构异常）→ 未知
  if (!parsed || typeof parsed !== 'object' || !parsed.templates) return null;

  resolved =
    parsed.activeTemplate === CUSTOM_LOGIN_TEMPLATE_ID
      ? normalizeCustomLoginRoute(parsed.templates[CUSTOM_LOGIN_TEMPLATE_ID]?.customRoute)
      : '';
  return resolved;
}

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
        // 动态 import：不把 API 链静态拖进路由守卫的依赖图
        const { fetchGetLoginSettings } = await import('@/service/api/system/login-settings');
        const { data, error } = await fetchGetLoginSettings();
        if (!error && data?.templates) {
          const route =
            data.activeTemplate === CUSTOM_LOGIN_TEMPLATE_ID
              ? normalizeCustomLoginRoute(data.templates[CUSTOM_LOGIN_TEMPLATE_ID]?.customRoute)
              : '';
          // 回写本地：同一浏览器下次冷启动即可零请求命中
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
          } catch {
            /* localStorage 不可用时忽略，不影响本次解析结果 */
          }
          resolved = route;
          return route;
        }
      } catch (e) {
        // 后端不可达（离线 / 重启）时按「未启用」处理，退回内置登录页，不阻断导航
        console.warn('[login-entry] 读取自定义登录入口失败，回退到内置登录页:', e);
      }
      resolved = '';
      return '';
    })().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

/** pathname 是否就是管理员配置的自定义登录入口（忽略结尾斜杠与查询串差异） */
export function isCustomLoginPathname(configured: string, pathname: string): boolean {
  if (!configured || !pathname) return false;
  const target = stripTrailingSlash(customLoginPathname(configured));
  const actual = stripTrailingSlash(pathname);
  if (!target || !actual) return false;
  // 精确相等，不做前缀匹配 —— 前缀匹配会把 /studio 下的所有页面一并免登录
  return target === actual;
}

/** 去掉结尾多余的斜杠，根路径 '/' 本身保留 */
function stripTrailingSlash(path: string): string {
  let out = path;
  while (out.length > 1 && out.endsWith('/')) {
    out = out.slice(0, -1);
  }
  return out;
}

/**
 * 取「可直接用于跳转」的自定义登录入口。
 *
 * 比 resolveCustomLoginRoute 多一层 router.resolve 校验：配置指向的路径若不是
 * 当前可访问的路由（需要登录的动态路由 / 已删除路径），返回 '' 让调用方回退内置登录页。
 * 这是防死循环的最后一道闸 —— 该入口必须「未登录也能打开」，否则用户永远出不来。
 */
export function pickCustomLoginEntry(router: Router): string {
  if (resolved === null || resolved === '') return '';
  try {
    const target = router.resolve(resolved);
    if (!target.name || target.name === 'not-found' || target.matched.length === 0) {
      console.warn(
        `[login-entry] 自定义登录路由「${resolved}」当前不是可访问路由（可能需要登录或已被删除），回退到内置登录页`
      );
      return '';
    }
  } catch {
    return '';
  }
  return resolved;
}

/**
 * 管理员在设置页保存后调用：让本次页面会话立刻用上新配置，
 * 不必等下一次冷启动重新读 localStorage。
 */
export function applyCustomLoginRoute(route: string): void {
  resolved = normalizeCustomLoginRoute(route);
}

/** 仅供测试使用：清空模块级缓存 */
export function resetCustomLoginEntryCache(): void {
  resolved = null;
  inflight = null;
}
