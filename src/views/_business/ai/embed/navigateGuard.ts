/**
 * AI 页面跳转守卫。20261224：`navigate` 页面动作此前只校验 startsWith('/') 且非 '//'，
 * 任意路径（含不存在、越权、后台登录/异常页）都能跳。这里改为：
 *   1. 白名单从真实路由表派生（router.getRoutes()，静态/动态路由注册结果）；
 *   2. 拒绝站外 URL、协议伪协议、反斜杠/控制字符、登录与异常页、外部 iframe 路由；
 *   3. 目标路由的 meta.roles / meta.permissions 若存在则校验；
 *   4. AI 管理域路径按 AI_PERMS 的列表权限点（ai:<module>:list → /ai/<module>）校验当前用户权限；
 *   5. 被拒绝时返回明确中文原因，由调用方展示，不静默失败。
 */
import type { Router } from 'vue-router';
import { AI_PERMS } from '../perms';

export interface NavigateGuardDeps {
  router: Router;
  hasAuth: (codes: string | string[]) => boolean;
  hasRole: (codes: string | string[]) => boolean;
}

export type NavigateGuardResult =
  { ok: true; path: string; fullPath: string; routeName: string } | { ok: false; reason: string };

const BLOCKED_ROUTE_NAMES = new Set(['login', 'root', 'not-found', '403', '404', '500']);
const BLOCKED_PATH_PREFIXES = ['/login'];

function isBlockedRouteName(name: unknown): boolean {
  if (typeof name !== 'string') return true;
  return BLOCKED_ROUTE_NAMES.has(name) || name.startsWith('exception_');
}

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.replace(/\/+$/, '') || '/';
  return pathname;
}

/** 由 AI_PERMS 中的列表权限点派生 AI 页面路径 → 权限码映射（不手写路径清单） */
const AI_PATH_PERMISSION: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  Object.values(AI_PERMS).forEach(perm => {
    const code = perm.code;
    if (!code.startsWith('ai:') || !code.endsWith(':list')) return;
    const module = code.split(':')[1];
    if (!module) return;
    // ai:overview:list 对应 /ai/dashboard，其余 ai:<module>:list 对应 /ai/<module>
    const path = module === 'overview' ? '/ai/dashboard' : `/ai/${module}`;
    map[path] = code;
  });
  map['/ai'] = AI_PERMS.overviewList.code;
  return map;
})();

/**
 * 从真实路由表派生可跳转白名单（静态路径，排除登录/异常/兜底与外部 iframe 路由）。
 * 不含参数路由（带 : 或 *），避免 AI 猜测动态 ID 越权直达详情页。
 */
export function collectNavigateWhitelist(router: Router): Set<string> {
  const paths = new Set<string>();
  router.getRoutes().forEach(record => {
    const raw = record.path;
    if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return;
    if (raw.includes(':') || raw.includes('*')) return;
    if (isBlockedRouteName(record.name)) return;
    const meta = (record.meta || {}) as Record<string, unknown>;
    if (typeof meta.href === 'string' && meta.href) return;
    paths.add(normalizePathname(raw));
  });
  return paths;
}

function hasIllegalControlChar(raw: string): boolean {
  return [...raw].some(ch => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127;
  });
}

/** 解析站内路径；站外/协议/反斜杠/控制字符一律拒绝 */
export function parseInternalPath(input: string): { pathname: string; fullPath: string } | null {
  const raw = input.trim();
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  if (raw.includes('\\') || hasIllegalControlChar(raw)) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return null;
  try {
    const base = 'http://ai-navigate.invalid';
    const url = new URL(raw, base);
    if (url.origin !== base) return null;
    if (!url.pathname.startsWith('/') || url.pathname.startsWith('//')) return null;
    return { pathname: normalizePathname(url.pathname), fullPath: `${url.pathname}${url.search}${url.hash}` };
  } catch {
    return null;
  }
}

function normalizePermissionList(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.map(String);
  return [];
}

function checkMetaRoles(meta: Record<string, unknown>, pathname: string, deps: NavigateGuardDeps): string | null {
  const roles = meta.roles;
  if (!Array.isArray(roles) || !roles.length) return null;
  if (deps.hasRole(roles.map(String))) return null;
  return `当前账号角色无权访问「${pathname}」`;
}

function checkMetaPermissions(meta: Record<string, unknown>, pathname: string, deps: NavigateGuardDeps): string | null {
  const permList = normalizePermissionList(meta.permissions ?? meta.perms);
  if (!permList.length) return null;
  if (deps.hasAuth(permList)) return null;
  return `当前账号缺少访问「${pathname}」的权限`;
}

function checkRouteConstraints(
  matchedMetas: Record<string, unknown>[],
  pathname: string,
  deps: NavigateGuardDeps
): string | null {
  if (matchedMetas.some(meta => typeof meta.href === 'string' && meta.href)) {
    return '外部链接/iframe 页面不在 AI 跳转白名单内';
  }
  for (const meta of matchedMetas) {
    const roleReason = checkMetaRoles(meta, pathname, deps);
    if (roleReason) return roleReason;
    const permReason = checkMetaPermissions(meta, pathname, deps);
    if (permReason) return permReason;
  }
  // AI 管理域页面按列表权限点二次校验（路由表全量注册≠用户有权限）
  const required = AI_PATH_PERMISSION[pathname];
  if (required && !deps.hasAuth(required)) {
    return `当前账号缺少访问「${pathname}」所需的权限 ${required}`;
  }
  return null;
}

export function guardAiNavigate(input: string, deps: NavigateGuardDeps): NavigateGuardResult {
  if (typeof input !== 'string' || !input.trim()) return { ok: false, reason: '跳转路径不能为空' };
  const parsed = parseInternalPath(input);
  if (!parsed) return { ok: false, reason: '仅允许跳转到站内以 / 开头的路径（已拒绝站外地址或非法路径）' };

  if (BLOCKED_PATH_PREFIXES.some(prefix => parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`))) {
    return { ok: false, reason: '登录页等系统入口不允许由 AI 跳转' };
  }
  const whitelist = collectNavigateWhitelist(deps.router);
  if (!whitelist.has(parsed.pathname)) {
    return { ok: false, reason: `目标路径「${parsed.pathname}」不在当前路由白名单内或路由不存在` };
  }

  let resolved;
  try {
    resolved = deps.router.resolve(parsed.fullPath);
  } catch {
    return { ok: false, reason: `目标路径「${parsed.pathname}」无法解析` };
  }
  if (!resolved.matched.length) {
    return { ok: false, reason: `目标路径「${parsed.pathname}」不存在或不允许访问` };
  }
  // 同名路由重复注册时（如 builtin 与生成版都登记了 /avue-config），vue-router 会移除旧子记录，
  // 使 resolve 命中无 name 的 layout 父记录；路由路径本身仍在真实路由表中且未命中任何屏蔽名，
  // 因此只按 matched 链上实际出现的路由名校验，而不是把无名父记录一律当 not-found。
  const matchedNames = [resolved.name, ...resolved.matched.map(record => record.name)].filter(
    (name): name is string => typeof name === 'string' && name.length > 0
  );
  if (matchedNames.some(name => isBlockedRouteName(name))) {
    return { ok: false, reason: `目标路径「${parsed.pathname}」不存在或不允许访问` };
  }
  const matchedMetas = resolved.matched.map(record => (record.meta || {}) as Record<string, unknown>);
  const constraintReason = checkRouteConstraints(matchedMetas, parsed.pathname, deps);
  if (constraintReason) return { ok: false, reason: constraintReason };

  const routeName = typeof resolved.name === 'string' ? resolved.name : '';
  return { ok: true, path: parsed.pathname, fullPath: parsed.fullPath, routeName };
}
