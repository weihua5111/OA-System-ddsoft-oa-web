/**
 * 错误边界文案：把未知抛出值收成可展示短句。
 *
 * 20260922-chenweihua
 *  STUDIO-FE-08：展示文案走敏感信息脱敏（token / 密钥 / confirmCode 等不进界面与日志），
 *  并提供结构化记录入口供运行时诊断使用。
 * 依赖：core/event/runtimeDiagnostics
 * 被依赖：StudioErrorBoundary.vue、preview/index.vue、errorBoundary.spec.ts
 * 约束：不碰 DOM；空串给兜底，避免界面空白；脱敏失败不抛。
 */

import { recordRuntimeError, redactSensitiveText } from './event/runtimeDiagnostics';

/** 错误对象 → 用户可见一句；截断过长栈噪声并脱敏敏感片段 */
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
  let cleaned = '';
  try {
    cleaned = redactSensitiveText(text, Math.max(maxLen, 1));
  } catch {
    cleaned = '';
  }
  const trimmed = cleaned.trim();
  if (!trimmed) return '未知错误';
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen)}…`;
}

export interface BoundaryErrorRecord {
  title: string;
  message: string;
  context?: string;
}

/**
 * 运行时错误边界统一记录：返回可展示提示（可恢复，不白屏），并把脱敏后的错误写入诊断日志。
 * 敏感原文不会进入返回值或日志；诊断关闭时不写缓冲（指标仍累计）。
 */
export function recordBoundaryError(err: unknown, title = '运行时错误', context?: string): BoundaryErrorRecord {
  const message = formatBoundaryError(err);
  const cleanTitle = redactSensitiveText(title, 80) || '运行时错误';
  const cleanContext = context ? redactSensitiveText(context, 80) : undefined;
  recordRuntimeError(cleanTitle, message, cleanContext);
  return { title: cleanTitle, message, ...(cleanContext ? { context: cleanContext } : {}) };
}
