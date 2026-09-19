/**
 * 矢量路径编辑会话（文档 07 §1.2 / M9 二期）。
 * 与 document 分离：这里只记「正在编哪条路径、选中哪些锚点、钢笔是否武装」。
 * 20260918-chenweihua
 */

import { ref } from 'vue';
import { defineStore } from 'pinia';

export const useVectorEditStore = defineStore('studio-vector-edit', () => {
  const nodeId = ref<string | null>(null);
  const anchorIds = ref<string[]>([]);
  /** 钢笔武装：下一次空白点击新建路径，后续点击追加锚点 */
  const penArmed = ref(false);

  function enter(id: string) {
    nodeId.value = id;
    anchorIds.value = [];
  }

  function exit() {
    nodeId.value = null;
    anchorIds.value = [];
    penArmed.value = false;
  }

  function armPen() {
    penArmed.value = true;
    nodeId.value = null;
    anchorIds.value = [];
  }

  function selectAnchor(id: string, mode: 'replace' | 'add' | 'remove') {
    if (mode === 'replace') {
      anchorIds.value = [id];
      return;
    }
    const set = new Set(anchorIds.value);
    if (mode === 'add') set.add(id);
    else set.delete(id);
    anchorIds.value = [...set];
  }

  function clearAnchors() {
    anchorIds.value = [];
  }

  return { nodeId, anchorIds, penArmed, enter, exit, armPen, selectAnchor, clearAnchors };
});
