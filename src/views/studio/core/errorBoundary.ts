/**
 * 错误边界文案：把未知抛出值收成可展示短句。
 *
 * 20260922-chenweihua
 * 依赖：无
 * 被依赖：StudioErrorBoundary.vue、errorBoundary.spec.ts
 * 约束：不碰 DOM；空串给兜底，避免界面空白。
 */

/** 错误对象 → 用户可见一句；截断过长栈噪声 */
export function formatBoundaryError(err: unknown, maxLen = 240): string {
  let text = '';
  if (err instanceof Error) text = err.message || err.name;
  else if (typeof err === 'string') text = err;
  else if (err == null) text = '';
  else {
    try {
      text = String(err);
    } catch {
      text = '';
    }
  }
  const trimmed = text.trim();
  if (!trimmed) return '未知错误';
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen)}…`;
}
