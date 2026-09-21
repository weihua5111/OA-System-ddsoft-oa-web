/**
 * 选中文本后按 Enter 进入就地编辑。只传节点 id，不写文档。
 * 20260920-chenweihua
 */

import { ref } from 'vue';

export const textEditRequest = ref<{ id: string; tick: number } | null>(null);

export function requestTextEdit(id: string): void {
  const prev = textEditRequest.value;
  textEditRequest.value = { id, tick: (prev?.tick ?? 0) + 1 };
}
