/**
 * 20260917-chenweihua
 * 批量移动：多选后拖动其中一个，其余成员跟随。
 *
 * 依赖：stores/transient.ts、engine/dom/nodeRegistry.ts、types/schema.ts
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. 三段式（文档 04 §6.2）：`drag-start` 建批次 → `drag` **只改 DOM style** → `drag-end` 统一提交。
 *      拖拽过程中一次都不写 store —— 写 store 会让全部节点走一遍 patch，
 *      300 个组件的文档必然掉帧（文档 01 §5.2-①）。
 *   2. 主拖拽对象的位置由 es-drager 自己维护，本文件**不碰它**；只负责其余成员。
 *      一旦这里也去改主对象，两处写入会互相拉扯，表现为抖动。
 *   3. 成员起始坐标取自 store（权威数据），不取 DOM 的 computed style ——
 *      DOM 值是上一帧的结果，缩放态下换算回来还会有浮点误差。
 *   4. 20260924-chenweihua：松手记住位移/旋转，供 Ctrl+Shift+D 重复变换（D2.30）。
 */

import { useTransientStore } from '../stores/transient';
import type { DragMember } from '../stores/transient';
import { nodeRegistry } from '../engine/dom/nodeRegistry';
import type { ComponentGeometry } from '../stores/document';
import type { ComponentSchema } from '../types/schema';
import { rememberMove, rememberRotate } from '../core/lastTransform';

/** es-drager 的 `drag` / `*-end` 事件载荷 */
export interface DragPayload {
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
}

export interface UseBatchDragOptions {
  /** 当前选中集 */
  getSelectedIds: () => string[];
  /** 按 id 取节点（权威数据源） */
  getNode: (id: string) => ComponentSchema | null;
  /** 批量提交几何。一次拖拽只推进一次版本，等价于「只压一条历史」 */
  commitMany: (entries: { id: string; geometry: ComponentGeometry }[]) => void;
  /** 拖拽开始时把主对象提到最上层（文档 04 §6.4：只在这一个时机调整层级） */
  bringToFront: (id: string) => void;
  /**
   * 拖拽结束前可选替代提交（如自动布局换位）。
   * 返回 true 则跳过几何 commit；调用时 transient 仍有效，由本函数随后 endBatch。
   * 20260918-chenweihua
   */
  tryAlternateCommit?: (ctx: { node: ComponentSchema; payload: DragPayload; members: DragMember[] }) => boolean;
}

export interface UseBatchDragReturn {
  onDragStart: (node: ComponentSchema) => void;
  onDrag: (node: ComponentSchema, payload: DragPayload) => void;
  onDragEnd: (node: ComponentSchema, payload: DragPayload) => void;
}

export function useBatchDrag(options: UseBatchDragOptions): UseBatchDragReturn {
  const transient = useTransientStore();

  /**
   * 本批次是否已置顶。
   * 「选中即置顶」原本挂在 drag-start 上，但 es-drager 的 drag-start 在**按下左键**
   * 时就触发（哪怕没拖动），于是单击任意节点都会把它抬到最上层——用户表现为
   * 「右键→排列设好层级，点一下别处层级就被顶掉」。改为延迟到第一次**真实位移**
   * 才置顶：纯点击不再改写 zIndex，拖动时对象照样浮到最上层（文档 04 §6.4）。
   */
  let raisedThisBatch = false;

  /** 累计位移 = 主对象当前位置 − 起始位置 */
  function deltaOf(payload: DragPayload): { dx: number; dy: number } | null {
    const start = transient.primaryStart;
    if (!start) return null;
    return { dx: payload.left - start.left, dy: payload.top - start.top };
  }

  function onDragStart(node: ComponentSchema) {
    const selected = options.getSelectedIds();
    // 拖的对象不在选中集里（例如未选中就直接拖）：退化为只移动它自己
    const ids = selected.includes(node.id) ? selected : [node.id];

    // 置顶推迟到 onDrag 首次真实位移（见 raisedThisBatch 注释）
    raisedThisBatch = false;

    const members: DragMember[] = [];
    for (const id of ids) {
      const item = options.getNode(id);
      if (item) members.push({ id, startLeft: item.left, startTop: item.top });
    }

    transient.beginBatch({
      primaryId: node.id,
      members,
      primaryStart: { left: node.left, top: node.top }
    });
  }

  function onDrag(node: ComponentSchema, payload: DragPayload) {
    if (!transient.isDragging) return;
    const delta = deltaOf(payload);
    if (!delta) return;

    // 第一次出现真实位移才把主对象抬到最上层；纯按下不拖（点击/右键）不会置顶
    if (!raisedThisBatch && (delta.dx !== 0 || delta.dy !== 0)) {
      raisedThisBatch = true;
      options.bringToFront(node.id);
    }

    for (const member of transient.members) {
      if (member.id !== node.id) {
        const el = nodeRegistry.get(member.id);
        if (el) {
          // 直接写 style：只触发这几个元素的样式重算，不进 Vue
          el.style.left = `${member.startLeft + delta.dx}px`;
          el.style.top = `${member.startTop + delta.dy}px`;
        }
      }
    }
  }

  function onDragEnd(node: ComponentSchema, payload: DragPayload) {
    if (!transient.isDragging) return;
    const delta = deltaOf(payload);
    const members = [...transient.members];
    // 换位等替代提交需在 endBatch 前读 transient.layoutInsert*
    if (options.tryAlternateCommit?.({ node, payload, members })) {
      transient.endBatch();
      return;
    }
    transient.endBatch();
    if (!delta) return;

    // commit 前取旧角，否则 getNode 已是新值。20260924-chenweihua（D2.30）
    const primaryBefore = options.getNode(node.id);
    const oldRotate = primaryBefore?.rotate ?? 0;

    const entries: { id: string; geometry: ComponentGeometry }[] = [];
    for (const member of members) {
      const item = options.getNode(member.id);
      if (item) {
        // 主对象用 es-drager 给的最终值（含缩放/旋转的结果），其余用起始值 + 累计位移
        const geometry: ComponentGeometry =
          member.id === node.id
            ? {
                left: payload.left,
                top: payload.top,
                width: payload.width,
                height: payload.height,
                rotate: payload.angle
              }
            : {
                left: member.startLeft + delta.dx,
                top: member.startTop + delta.dy,
                width: item.width,
                height: item.height,
                rotate: item.rotate
              };
        entries.push({ id: member.id, geometry });
      }
    }
    options.commitMany(entries);
    if (delta.dx !== 0 || delta.dy !== 0) {
      rememberMove(delta.dx, delta.dy);
    } else {
      rememberRotate(payload.angle - oldRotate);
    }
  }

  return { onDragStart, onDrag, onDragEnd };
}
