/**
 * 20261228：AUDIT AI-NATIVE 4.0 W1 语义层 —— 对象引用 / 关联 / 传统视图深链工具。
 *
 * 边界（§2.2）：纯 TS，不 import Vue/router/store/组件/DOM；
 * 路由字符串只做拼接，不调用 vue-router，目标路由真实性由 objects.ts fallbackRoutes
 * 对照 src/router/routes/index.ts 与 nav.ts 保证。
 *
 * 路由解析实现位于 ./routes（供 metrics.ts 复用，避免循环依赖），本模块统一 re-export。
 */
import { type AuditObjectRef, type AuditObjectType, isAuditObjectType } from './objects';
import { metricRef } from './metrics';
import { getFallbackRoutes, resolveObjectRoute } from './routes';

export { getFallbackRoutes, resolveObjectRoute };

/** 构造标准对象引用（含可点击的传统视图深链）。 */
export function getObjectRef(type: AuditObjectType, id: string, title?: string): AuditObjectRef {
  return {
    type,
    id,
    title,
    route: resolveObjectRoute(type, id)
  };
}

/**
 * 由指标 key 列表构造 sourceRefs：
 * 1) 每个 key 经 semantic/metrics 解析为带 metricKey 的来源引用（未知 key 忽略）；
 * 2) extra 提供额外业务对象引用（如当前块的主对象），按 type+id+metricKey 去重追加。
 */
export function buildMetricSourceRefs(
  keys: string[],
  extra?: { type?: AuditObjectType; id?: string; title?: string }
): AuditObjectRef[] {
  const refs: AuditObjectRef[] = [];
  const seen = new Set<string>();

  const push = (ref: AuditObjectRef): void => {
    const dedupeKey = `${ref.type}|${ref.id}|${ref.metricKey ?? ''}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    refs.push(ref);
  };

  for (const key of keys) {
    const ref = metricRef(key);
    if (ref) push(ref);
  }

  if (extra?.type && extra.id) {
    push(getObjectRef(extra.type, extra.id, extra.title));
  }

  return refs;
}

/**
 * 运行时守卫：校验未知数据是否为合法 AuditObjectRef[]。
 * 必须是数组，且每项 type 属于 14 类对象、id 为非空字符串；
 * title/route/metricKey 若存在必须为字符串。非法返回 false（不抛异常）。
 */
export function validateSourceRefs(refs: unknown): refs is AuditObjectRef[] {
  if (!Array.isArray(refs)) return false;
  return refs.every(item => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return false;
    const ref = item as Record<string, unknown>;
    if (typeof ref.type !== 'string' || !isAuditObjectType(ref.type)) return false;
    if (typeof ref.id !== 'string' || ref.id.trim() === '') return false;
    if (ref.title !== undefined && typeof ref.title !== 'string') return false;
    if (ref.route !== undefined && typeof ref.route !== 'string') return false;
    if (ref.metricKey !== undefined && typeof ref.metricKey !== 'string') return false;
    return true;
  });
}
