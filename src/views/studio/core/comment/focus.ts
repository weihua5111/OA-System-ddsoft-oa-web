/**
 * 当前打开的评论钉。面板与画布共用。
 * 20260919-chenweihua
 */

import { ref } from 'vue';

export const activeCommentId = ref<string | null>(null);

export function focusComment(id: string | null) {
  activeCommentId.value = id;
}
