/**
 * 20260917-chenweihua
 * 拖拽期的临时状态（一次拖拽内有效，结束即清空，不进文档、不落库）。
 *
 * 依赖：types/schema.ts
 * 被依赖：composables/useBatchDrag.ts
 * 约束：
 *   1. 放在 store 而不是组件里：成员起始坐标需要跨多个 DomNode 共享 ——
 *      每个节点只管自己，而「谁是主拖拽对象、其余成员从哪里出发」是批次级信息。
 *   2. 这里**只存起始快照**，不存实时坐标。拖拽中其他成员的位置直接写 DOM style，
 *      一个字都不进 store —— 否则 300 个组件的拖拽会触发全量 patch（文档 01 §5.2-①）。
 *   3. 不带对齐候选索引与等间距缓存：那是 M5 参考线引擎的职责，
 *      现在放进来就是没有调用方的死代码。
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

/** 批次中的一个成员及其起始位置（世界坐标） */
export interface DragMember {
  id: string;
  startLeft: number;
  startTop: number;
}

export interface DragBatchPayload {
  /** 主拖拽对象 id */
  primaryId: string;
  /** 全部成员（含主对象）及其起始位置 */
  members: DragMember[];
  /** 主对象起始位置，用于反推累计位移 */
  primaryStart: { left: number; top: number };
}

export const useTransientStore = defineStore('studio-transient', () => {
  /** 批次序号。仅用于调试与断言，不参与逻辑判断 */
  const batchId = ref(0);
  const primaryId = ref<string | null>(null);
  const members = ref<DragMember[]>([]);
  const primaryStart = ref<{ left: number; top: number } | null>(null);

  const isDragging = computed(() => primaryId.value !== null);
  const memberIds = computed(() => members.value.map(member => member.id));

  function beginBatch(payload: DragBatchPayload) {
    batchId.value += 1;
    primaryId.value = payload.primaryId;
    members.value = payload.members;
    primaryStart.value = payload.primaryStart;
  }

  function endBatch() {
    primaryId.value = null;
    members.value = [];
    primaryStart.value = null;
  }

  return { batchId, primaryId, members, primaryStart, isDragging, memberIds, beginBatch, endBatch };
});
