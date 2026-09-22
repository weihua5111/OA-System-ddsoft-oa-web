/**
 * 进程内剪贴板 + 连续粘贴偏移计数；可选同步系统剪贴板文本（跨标签）。
 * 另挂「属性剪贴板」槽（P1-T13-02），与节点剪贴板互不覆盖。
 * 不进 document 撤销历史（文档 18 §4 / §5）。
 *
 * 依赖：core/clipboard、core/styleClipboard
 * 被依赖：editor 复制粘贴、ContextMenu 灰显
 * 20260918-chenweihua / 20260922 属性剪贴板
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { ClipboardPayload } from '../core/clipboard';
import { PASTE_OFFSET, writeStudioClipboard } from '../core/clipboard';
import type { AttributeClipboardPayload } from '../core/styleClipboard';
import { cloneAttributes } from '../core/styleClipboard';

export const useClipboardStore = defineStore('studio-clipboard', () => {
  const payload = ref<ClipboardPayload | null>(null);
  /** 同一次拷贝后连续默认粘贴次数；新拷贝归零 */
  const pasteStack = ref(0);
  /** 复制属性载荷；与节点剪贴板独立。20260922-chenweihua */
  const stylePayload = ref<AttributeClipboardPayload | null>(null);

  const hasContent = computed(() => (payload.value?.nodes.length ?? 0) > 0);
  const hasStyleContent = computed(() => stylePayload.value !== null);

  function setPayload(next: ClipboardPayload | null, options?: { syncSystem?: boolean }) {
    payload.value = next;
    pasteStack.value = 0;
    if (next && options?.syncSystem !== false) {
      writeStudioClipboard(next).catch(() => undefined);
    }
  }

  function setStylePayload(next: AttributeClipboardPayload | null) {
    stylePayload.value = next ? cloneAttributes(next) : null;
  }

  function clear() {
    payload.value = null;
    pasteStack.value = 0;
    stylePayload.value = null;
  }

  /**
   * 默认粘贴（无锚点）步进：第 1 次 PASTE_OFFSET，第 2 次 2×，与 Figma 连续 Ctrl+V 一致。
   */
  function takeDefaultPasteOffset(): number {
    pasteStack.value += 1;
    return pasteStack.value * PASTE_OFFSET;
  }

  return {
    payload,
    pasteStack,
    stylePayload,
    hasContent,
    hasStyleContent,
    setPayload,
    setStylePayload,
    clear,
    takeDefaultPasteOffset
  };
});
