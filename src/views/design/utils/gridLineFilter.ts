/**
 * 2026-09-16 chenweihua：识别误入库的网格 Line（非用户线段）。
 * 网格线：gridLine=true，或 line + 不可选 + strokeWidth 为 1/空。
 */
export function isPersistedGridLine(obj: any): boolean {
  if (!obj) return false;
  if (obj.gridLine === true) return true;
  const type = String(obj.type || '').toLowerCase();
  if (type !== 'line') return false;
  if (obj.selectable !== false) return false;
  const sw = obj.strokeWidth;
  return sw === 1 || sw === undefined || sw === null;
}

/** 从 objects 列表去掉网格线，保留用户 Line/Polyline 等 */
export function filterOutPersistedGridLines<T>(objects: T[] | null | undefined): T[] {
  if (!Array.isArray(objects) || objects.length === 0) return (objects as T[]) || [];
  return objects.filter(o => !isPersistedGridLine(o));
}
