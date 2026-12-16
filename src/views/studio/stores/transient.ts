/**
 * 20260917-chenweihua
 * 拖拽期的临时状态（一次拖拽内有效，结束即清空，不进文档、不落库）。
 *
 * 依赖：types/schema.ts
 * 被依赖：composables/useBatchDrag.ts、engine/dom/CanvasDom.vue
 * 约束：
 *   1. 放在 store 而不是组件里：成员起始坐标需要跨多个 DomNode 共享 ——
 *      每个节点只管自己，而「谁是主拖拽对象、其余成员从哪里出发」是批次级信息。
 *   2. 这里只存起始快照，不存实时坐标。拖拽中其他成员的位置直接写 DOM style，
 *      一个字都不进 store —— 否则 300 个组件的文档必然掉帧（文档 01 §5.2-①）。
 *   3. 换位蓝线 / 拖入高亮：仅当 insertAt / dropTarget 变化时才写 ref，避免每帧 Pinia 通知。
 *   4. 20261215 例外：`dragPreview` 是**唯一**一份实时数据，且只为主对象服务 ——
 *      属性面板要在拖动中实时回显 X/Y/W/H，而拖拽帧一个 store 字都不写（见 2）。
 *      它是「每帧一个新对象、只有读它的两个面板小组件会重渲染」的窄通道：
 *      值没变不写（setDragPreview 逐字段比对后返回 false），松手/起手/换批一律清空。
 *      不要在这里顺手加别的实时字段 —— 每加一个，就是每帧多一次全量依赖通知。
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

/** 自动布局换位蓝线（世界坐标） */
export interface LayoutInsertLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * 手势中主对象的实时盒子（世界坐标）。
 * 只给属性面板实时回显用，不进文档、不落库；手势结束即清空。20261215
 */
export interface DragPreviewBox {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export const useTransientStore = defineStore('studio-transient', () => {
  /** 批次序号。仅用于调试与断言，不参与逻辑判断 */
  const batchId = ref(0);
  const primaryId = ref<string | null>(null);
  const members = ref<DragMember[]>([]);
  const primaryStart = ref<{ left: number; top: number } | null>(null);
  const layoutInsert = ref<LayoutInsertLine | null>(null);
  const layoutInsertAt = ref<number | null>(null);
  const layoutParentId = ref<string | null>(null);
  /** 拖入自动布局容器时的高亮目标 */
  const layoutDropTargetId = ref<string | null>(null);
  /** 手势中主对象的实时盒子（移动 / 缩放都写这里）。null = 没有进行中的手势 */
  const dragPreview = ref<DragPreviewBox | null>(null);

  const isDragging = computed(() => primaryId.value !== null);
  const memberIds = computed(() => members.value.map(member => member.id));

  function beginBatch(payload: DragBatchPayload) {
    batchId.value += 1;
    primaryId.value = payload.primaryId;
    members.value = payload.members;
    primaryStart.value = payload.primaryStart;
    layoutInsert.value = null;
    layoutInsertAt.value = null;
    layoutParentId.value = null;
    layoutDropTargetId.value = null;
    dragPreview.value = null;
  }

  /**
   * 写主对象的实时盒子；逐字段比对，值没变不写 ref（不触发任何依赖通知）。
   * 返回是否真的写了。20261215
   */
  function setDragPreview(box: DragPreviewBox | null): boolean {
    const current = dragPreview.value;
    if (box === null) {
      if (current === null) return false;
      dragPreview.value = null;
      return true;
    }
    if (
      current !== null &&
      current.id === box.id &&
      current.left === box.left &&
      current.top === box.top &&
      current.width === box.width &&
      current.height === box.height
    ) {
      return false;
    }
    dragPreview.value = box;
    return true;
  }

  /** 仅 insertAt/parent 变化时写 ref；同槽复用原 line 对象避免无意义触发 */
  function setLayoutInsert(line: LayoutInsertLine | null, insertAt: number | null, parentId: string | null) {
    if (
      insertAt === layoutInsertAt.value &&
      parentId === layoutParentId.value &&
      ((line === null && layoutInsert.value === null) ||
        (line !== null &&
          layoutInsert.value !== null &&
          line.x1 === layoutInsert.value.x1 &&
          line.y1 === layoutInsert.value.y1 &&
          line.x2 === layoutInsert.value.x2 &&
          line.y2 === layoutInsert.value.y2))
    ) {
      return false;
    }
    layoutInsert.value = line;
    layoutInsertAt.value = insertAt;
    layoutParentId.value = parentId;
    return true;
  }

  function setLayoutDropTarget(id: string | null) {
    if (layoutDropTargetId.value === id) return false;
    layoutDropTargetId.value = id;
    return true;
  }

  function endBatch() {
    primaryId.value = null;
    members.value = [];
    primaryStart.value = null;
    layoutInsert.value = null;
    layoutInsertAt.value = null;
    layoutParentId.value = null;
    layoutDropTargetId.value = null;
    dragPreview.value = null;
  }

  return {
    batchId,
    primaryId,
    members,
    primaryStart,
    layoutInsert,
    layoutInsertAt,
    layoutParentId,
    layoutDropTargetId,
    dragPreview,
    isDragging,
    memberIds,
    beginBatch,
    setDragPreview,
    setLayoutInsert,
    setLayoutDropTarget,
    endBatch
  };
});
