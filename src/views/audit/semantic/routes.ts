/**
 * 20261228：AUDIT AI-NATIVE 4.0 W1 语义层 —— 对象传统视图路由解析（纯 TS）。
 *
 * 从 links.ts 抽出，供 metrics.ts 构造 sourceRefs.route 与 links.ts 复用，
 * 避免 metrics ↔ links 循环依赖。路由字符串只做拼接，不调用 vue-router；
 * 目标路由真实性由 objects.ts fallbackRoutes 对照 src/router/routes/index.ts 保证。
 */
import { AUDIT_OBJECT_DEFS, type AuditObjectType } from './objects';

/** 取对象类型登记的传统视图兜底路由（返回副本，避免外部改写目录）。 */
export function getFallbackRoutes(type: AuditObjectType): string[] {
  return [...AUDIT_OBJECT_DEFS[type].fallbackRoutes];
}

/**
 * 解析对象传统视图路由：
 * - 无 id：取 fallbackRoutes[0]（对象主列表/主看板）；
 * - 有 id：在主路由后追加 query id（路由若已含 query 则用 & 拼接）。
 */
export function resolveObjectRoute(type: AuditObjectType, id?: string): string {
  const routes = getFallbackRoutes(type);
  const base = routes[0] ?? '/audit/dashboard';
  if (!id) return base;
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}id=${encodeURIComponent(id)}`;
}
