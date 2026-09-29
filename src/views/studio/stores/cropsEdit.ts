/**
 * 图片裁剪会话（D3-3.18）。
 * 与 document 分离：这里只记「正在裁剪哪张图的哪个节点」；
 * 拖拽草稿由 CropOverlay 本地持有，pointerup 才经 setNodeProps 提交（一条撤销）。
 * 20260929-chenweihua
 */

import { ref } from 'vue';
import { defineStore } from 'pinia';

export const useCropsEditStore = defineStore('studio-crops-edit', () => {
  const nodeId = ref<string | null>(null);
  /** 正在裁剪的图在 props.sources 中的索引（轮播各图独立裁剪） */
  const sourceIndex = ref(0);

  /** 进入裁剪：只认一个目标图；空节点可裁剪（占位图同样可框选，后续再传图即生效） */
  function enter(id: string, index = 0) {
    nodeId.value = id;
    sourceIndex.value = index;
  }

  function exit() {
    nodeId.value = null;
    sourceIndex.value = 0;
  }

  return { nodeId, sourceIndex, enter, exit };
});
