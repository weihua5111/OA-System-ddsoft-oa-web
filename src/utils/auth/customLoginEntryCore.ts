/**
 * 自定义登录入口 —— 零依赖核心（20261013-chenweihua）
 *
 * 【为什么单独拆一个文件】
 * 本模块**刻意不 import 任何东西**（只用 window.localStorage / JSON 等全局）。
 * 原因：路由守卫 src/router/guard/route.ts 处在本仓已知的 ESM 环上
 * （见 router/routes/builtin.ts 顶部的说明：store → @/router → router/index.ts
 * → guard → …）。守卫一旦经由自定义入口连到 service/api → service/request → store，
 * 在 vitest 的 SSR 转换下会直接炸：
 *   ReferenceError: Cannot access '__vite_ssr_import_N__' before initialization
 * 真实浏览器里也是一条货真价实的环。
 *
 * 所以拆成两层：
 *   - 本文件（core）：零依赖，守卫**静态引入**，只做「读 localStorage + 归一化 + 比对」
 *   - customLoginEntry.ts：带后端回源能力，只被页面组件与 hooks 动态 import
 *
 * 【本模块的能力边界】
 * 只读本地缓存（同步、零网络）。回源（GET /system/loginSettings）与 router.resolve
 * 校验分别由上层负责，本模块只提供它们所需的纯函数。
 */

/** 第 8 种登录风格的模板 ID */
export const CUSTOM_LOGIN_TEMPLATE_ID = 'custom';

/**
 * 20261013-chenweihua：人工兜底入口 —— 地址栏访问 `/login/fallback` 时用它。
 *
 * 【为什么需要它】
 * `custom` 的可用性判据只有「router.resolve 能解析」这一层。当自定义页面**能解析
 * 但实际坏掉**时（Studio 预览页接口 500 / 白屏 / 数据加载失败），守卫会一直把未登录
 * 用户送到那个坏页面，坏页面又跳回 /login，/login 再跳回去 —— 死循环，管理员
 * 彻底进不去系统，且没有任何入口可以自救（菜单进不去、配置页也在登录态之后）。
 *
 * 显式访问 `/login/fallback` 是唯一不依赖任何配置、任何后端接口的人工逃生舱：
 * 无视 activeTemplate（含 custom）、无视 localStorage、不发任何请求，
 * 直接用内置模板渲染出一个能用的登录表单。
 */
export const FALLBACK_LOGIN_MODULE_ID = 'fallback';

/**
 * 7 个内置登录模板的 ID —— `/login/<templateId>` 可强制指定用哪个内置模板渲染。
 *
 * 兜底之外的补充：管理员想临时对比/预览某个内置风格时也能走这条通道
 * （如 `/login/feishu`），不必先去设置页切换。
 */
export const BUILT_IN_LOGIN_TEMPLATE_IDS = [
  'system',
  'default',
  'feishu',
  'modern',
  'darktech',
  'minimal',
  'gradient'
] as const;

export type BuiltInLoginTemplateId = (typeof BUILT_IN_LOGIN_TEMPLATE_IDS)[number];

/**
 * 解析 `/login/:id` 里的 id，判定它是不是「强制指定内置登录页」的语义。
 *
 * 返回值：
 *   ''                                → 不是兜底语义，按普通登录模块（pwd-login 等）处理
 *   'system'（fallback 映射到 system） → 强制渲染该内置模板
 *
 * `custom` 刻意不认：它的语义是「不渲染任何内置模板」，而这条通道的全部意义
 * 就是拿到一个能用的内置登录页，认它等于把这个逃生舱自己堵死。
 */
export function resolveForcedLoginTemplate(raw: unknown): '' | BuiltInLoginTemplateId {
  if (typeof raw !== 'string') return '';
  const value = raw.trim();
  if (!value) return '';
  if (value === FALLBACK_LOGIN_MODULE_ID) return 'system';
  return (BUILT_IN_LOGIN_TEMPLATE_IDS as readonly string[]).includes(value) ? (value as BuiltInLoginTemplateId) : '';
}

/** 与 useLoginSettings 共用的 localStorage key —— 必须一致，否则读不到管理员保存的配置 */
export const LOGIN_SETTINGS_STORAGE_KEY = 'login_page_settings_v1';

/** 自定义路由长度上限，超出视为配置错误（避免把超长字符串塞进地址栏） */
const MAX_ROUTE_LENGTH = 512;

/**
 * 已解析出的自定义登录路由，三态：
 *   null      尚未解析（本机没有登录设置记录）
 *   ''        已确认未启用「全自定义」
 *   '/xxx'    已启用，值为归一化后的站内路由
 */
let resolved: string | null = null;

/** 去掉结尾多余的斜杠，根路径 '/' 本身保留 */
export function stripTrailingSlash(path: string): string {
  let out = path;
  while (out.length > 1 && out.endsWith('/')) {
    out = out.slice(0, -1);
  }
  return out;
}

/** 取自定义路由里的 pathname 部分（去掉 ?query 与 #hash） */
export function customLoginPathname(configured: string): string {
  if (!configured) return '';
  const cut = configured.search(/[?#]/);
  return cut >= 0 ? configured.slice(0, cut) : configured;
}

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

  return stripTrailingSlash(pathOnly) + value.slice(pathOnly.length);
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

/**
 * 同步读取本地缓存的自定义登录路由（不发请求）。
 *
 * @returns null = 未知（本机没有登录设置记录，需要回源）；'' = 未启用；否则为路由
 */
export function peekCustomLoginRoute(): string | null {
  if (resolved !== null) return resolved;

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(LOGIN_SETTINGS_STORAGE_KEY);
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

/** router.resolve 的最小契约（避免本模块 import vue-router 类型） */
export interface RouteResolveLike {
  name?: string | symbol | null;
  matched?: unknown[];
}

/**
 * 取「可直接用于跳转」的自定义登录入口。
 *
 * 比 peekCustomLoginRoute 多一层可解析性校验：配置指向的路径若不是当前可访问的
 * 路由（已被删除、或需要登录才能注册的动态路由），返回 '' 让调用方回退内置登录页。
 * 这是防死循环的最后一道闸 —— 该入口必须「未登录也能打开」，否则用户永远出不来。
 *
 * @param resolve 由调用方传入的 router.resolve（形如 (path) => RouteLocationResolved）
 */
export function pickCustomLoginEntry(resolve: (path: string) => RouteResolveLike): string {
  const route = resolved === null ? '' : resolved;
  if (!route) return '';
  try {
    const target = resolve(route);
    if (!target || !target.name || target.name === 'not-found' || !target.matched?.length) {
      console.warn(
        `[login-entry] 自定义登录路由「${route}」当前不是可访问路由（可能需要登录或已被删除），回退到内置登录页`
      );
      return '';
    }
  } catch {
    return '';
  }
  return route;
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
}

/** pathname 是否就是内置登录页族（`/login` 或 `/login/<module>`）—— 不含自定义入口 */
export function isBuiltinLoginPagePath(pathname: unknown): boolean {
  return pathname === '/login' || (typeof pathname === 'string' && pathname.startsWith('/login/'));
}

/**
 * 现读 localStorage 里的自定义登录路由（**刻意不走 peekCustomLoginRoute 的模块缓存**）。
 *
 * 判据要求的是「此刻这一跳/这一发请求属于哪个页面」，必须用当前的配置；
 * 缓存版会一直返回上一次解析结果，管理员在另一个标签页改完配置后本标签页不感知。
 * 读失败 / 结构异常一律按「未启用」处理（fail-safe：宁可按普通页面走，也不误判成登录页）。
 */
function readCustomLoginRouteNow(): string {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(LOGIN_SETTINGS_STORAGE_KEY);
  } catch {
    // 隐私模式 / localStorage 被禁用
    return '';
  }
  if (!raw) return '';
  try {
    const parsed = JSON.parse(raw) as {
      activeTemplate?: string;
      templates?: Record<string, { customRoute?: string }>;
    };
    if (!parsed || typeof parsed !== 'object' || parsed.activeTemplate !== CUSTOM_LOGIN_TEMPLATE_ID) return '';
    return normalizeCustomLoginRoute(parsed.templates?.[CUSTOM_LOGIN_TEMPLATE_ID]?.customRoute);
  } catch {
    return '';
  }
}

/**
 * 20261014-chenweihua：本 pathname 是否属于「此刻没有会话也照样该进」的登录落地页 ——
 * 内置登录页族（`/login`、`/login/<module>`）或管理员配置的自定义登录入口。
 *
 * 【为什么必须收敛成一个函数】
 * 有两个调用方，处在依赖图的不同位置，但必须用**同一套**判据：
 *   · 路由守卫 src/router/guard/route.ts：决定要不要静默续期、要不要直达自定义入口；
 *   · 请求层 src/service/request/index.ts 的 ensureTokenBeforeSend：发出前决定要不要静默续期。
 * 20261014 的实际教训就是两边各写一份：守卫那侧已经修好了「登录落地页不续期」，
 * 请求层没跟上，于是同一句「换发请求异常：凭据已失效」的红字仍从 axios 拦截器里冒出来 ——
 * 报错栈里连 route.ts 都没有，却照样在每次拉 preview-bundle 时刷一次。
 *
 * 【为什么放在这个模块】
 * 本模块**零依赖**。请求层是全站所有请求的必经之路，不能静态依赖 store / 守卫
 * （见 service/request/index.ts 文件头的依赖图说明）；守卫那侧则因为本仓已知的 ESM 环
 * 刻意内联了等价实现（见 route.ts 顶部注释），两者的一致性由
 * tests/unit/utils/auth/custom-login-entry.test.ts 的「对拍」用例锁定。
 */
export function isLoginLandingPathname(pathname: unknown): boolean {
  if (typeof pathname !== 'string' || !pathname) return false;
  const path = stripTrailingSlash(customLoginPathname(pathname));
  if (isBuiltinLoginPagePath(path)) return true;
  return isCustomLoginPathname(readCustomLoginRouteNow(), path);
}
