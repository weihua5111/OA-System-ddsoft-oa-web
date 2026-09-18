/**
 * 进程内剪贴板：持有序列化载荷；不进 document 撤销历史（文档 18 §4 / §5）。
 *
 * 依赖：core/clipboard
 * 被依赖：editor 复制粘贴、ContextMenu 灰显
 * 20260918-chenweihua
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { ClipboardPayload } from '../core/clipboard';

export const useClipboardStore = defineStore('studio-clipboard', () => {
  const payload = ref<ClipboardPayload | null>(null);

  const hasContent = computed(() => (payload.value?.nodes.length ?? 0) > 0);

  function setPayload(next: ClipboardPayload | null) {
    payload.value = next;
  }

  function clear() {
    payload.value = null;
  }

  return {
    payload,
    hasContent,
    setPayload,
    clear
  };
});
