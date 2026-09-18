/**
 * 进程内剪贴板 + 连续粘贴偏移计数；可选同步系统剪贴板文本（跨标签）。
 * 不进 document 撤销历史（文档 18 §4 / §5）。
 *
 * 依赖：core/clipboard
 * 被依赖：editor 复制粘贴、ContextMenu 灰显
 * 20260918-chenweihua
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { ClipboardPayload } from '../core/clipboard';
import { PASTE_OFFSET, writeStudioClipboard } from '../core/clipboard';

export const useClipboardStore = defineStore('studio-clipboard', () => {
  const payload = ref<ClipboardPayload | null>(null);
  /** 同一次拷贝后连续默认粘贴次数；新拷贝归零 */
  const pasteStack = ref(0);

  const hasContent = computed(() => (payload.value?.nodes.length ?? 0) > 0);

  function setPayload(next: ClipboardPayload | null, options?: { syncSystem?: boolean }) {
    payload.value = next;
    pasteStack.value = 0;
    if (next && options?.syncSystem !== false) {
      writeStudioClipboard(next).catch(() => undefined);
    }
  }

  function clear() {
    payload.value = null;
    pasteStack.value = 0;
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
    hasContent,
    setPayload,
    clear,
    takeDefaultPasteOffset
  };
});
