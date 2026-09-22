/**
 * 选中文本后按 Enter / 双击空白新建 进入就地编辑。只传节点 id，不写文档。
 * 20260920-chenweihua；P1-T26-06 双击空白复用。20260922-chenweihua
 */

import { ref } from 'vue';

export const textEditRequest = ref<{ id: string; tick: number } | null>(null);

export function requestTextEdit(id: string): void {
  const prev = textEditRequest.value;
  textEditRequest.value = { id, tick: (prev?.tick ?? 0) + 1 };
}

/** 预览装入时清掉残留就地编辑请求。20260923-chenweihua */
export function clearTextEditRequest(): void {
  textEditRequest.value = null;
}
