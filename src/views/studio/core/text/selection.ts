/**
 * 就地编辑选区（UTF-16 偏移）。TextPanel 据此决定写节点 style 还是 props.runs。
 *
 * 依赖：无
 * 被依赖：DomNode、Canvas2D、TextPanel
 * 20260923-chenweihua（P3-T39-02）
 */

import { ref } from 'vue';

export interface TextCaretRange {
  nodeId: string;
  start: number;
  end: number;
}

export const textCaretRange = ref<TextCaretRange | null>(null);

export function setTextCaretRange(nodeId: string, start: number, end: number): void {
  const a = Math.max(0, Math.floor(start));
  const b = Math.max(0, Math.floor(end));
  textCaretRange.value = { nodeId, start: Math.min(a, b), end: Math.max(a, b) };
}

export function clearTextCaretRange(nodeId?: string): void {
  if (nodeId && textCaretRange.value?.nodeId !== nodeId) return;
  textCaretRange.value = null;
}

/** 从 textarea 读当前选区；无 selection API 时退回 0。 */
export function syncTextCaretFromTextarea(nodeId: string, el: HTMLTextAreaElement | null): void {
  if (!el) return;
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? start;
  setTextCaretRange(nodeId, start, end);
}
