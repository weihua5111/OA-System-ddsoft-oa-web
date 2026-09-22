/**
 * Studio 调试模式：解析 URL ?debug=1。
 *
 * 20260922-chenweihua
 * 依赖：无
 * 被依赖：composables/useStudioDebug.ts、debugMode.spec.ts
 * 约束：只认字符串 '1' / 'true'（大小写不敏感）；其它值一律关。
 */

/** 从 route.query.debug 判定是否开启调试模式（文档 11 §7.16 18.30） */
export function isStudioDebugQuery(raw: unknown): boolean {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return false;
  const normalized = value.trim().toLowerCase();
  return normalized === '1' || normalized === 'true';
}
