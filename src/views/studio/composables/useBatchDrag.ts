/**
 * 20260917-chenweihua
 * 批量移动：多选后拖动其中一个，其余成员跟随。
 *
 * 依赖：stores/transient.ts、engine/dom/nodeRegistry.ts、types/schema.ts
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. 三段式（文档 04 §6.2）：`drag-start` 建批次 → `drag` 只改 DOM style → `drag-end` 统一提交。
 *      拖拽过程中一次都不写 store —— 写 store 会让全部节点走一遍 patch，
 *      300 个组件的文档必然掉帧（文档 01 §5.2-①）。
 *   2. 主拖拽对象的位置由 es-drager 自己维护，本文件不碰它；只负责其余成员。
 *      一旦这里也去改主对象，两处写入会互相拉扯，表现为抖动。
 *   3. 成员起始坐标取自 store（权威数据），不取 DOM 的 computed style ——
 *      DOM 值是上一帧的结果，缩放态下换算回来还会有浮点误差。
 *   4. 20260924-chenweihua：松手记住位移/旋转，供 Ctrl+Shift+D 重复变换（D2.30）。
 *   5. 20261216-chenweihua：多选移动 = 刚体平移。选中容器的子孙（未单独选中的那部分）
 *      也必须跟着走同样的位移，否则松手后「容器走了、内容留在原地」。
 *      这条通道刻意与 transient.members 分开存放，原因见 carried 的注释。
 *   6. 20261216-chenweihua：拖帧改写的是 **transform**，不是 left/top。
 *      es-drager 1.3.4 的节点样式是 `translateX(left) translateY(top) rotate(deg)`，
 *      left/top 在它自己的 style 对象里是注释掉的（见 node_modules/es-drager/lib/index.es.js
 *      的 style computed）。写成 left/top 会变成「transform 的旧位移 + left 的新位移」两次叠加，
 *      表现就是跟随成员比主对象多跑一个起始坐标；而且提交后 Vue 只会覆写它自己管的
 *      transform，注入的 left/top 没人清，会一直留在元素上。
 *      用 transform 的额外好处：提交后重渲染会整条覆写成新值，不留残影。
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
  /**
   * 取选中集的子孙 id（不含选中集自身），用于「整组刚体平移」。
   * 不传则退化为只移动选中的节点。20261216-chenweihua
   */
  getCarriedIds?: (ids: readonly string[]) => string[];
}

export interface UseBatchDragReturn {
  onDragStart: (node: ComponentSchema) => void;
  onDrag: (node: ComponentSchema, payload: DragPayload) => void;
  onDragEnd: (node: ComponentSchema, payload: DragPayload) => void;
}

/** es-drager 写出的位移片段：`translateX(179px)` / `translateY(122px)` */
const TRANSLATE_X = /translateX\([^)]*\)/;
const TRANSLATE_Y = /translateY\([^)]*\)/;

/**
 * 把跟随成员挪到 (left, top)：只替换 transform 里的两段位移，rotate / skew 原样保留。
 *
 * 绝不写 left/top —— 节点的定位就是 transform（见文件头约束 6），写 left/top 会叠成两次位移。
 */
function applyFollowerPosition(el: HTMLElement, left: number, top: number) {
  const tx = `translateX(${left}px)`;
  const ty = `translateY(${top}px)`;
  const current = el.style.transform;
  el.style.transform =
    TRANSLATE_X.test(current) && TRANSLATE_Y.test(current)
      ? current.replace(TRANSLATE_X, tx).replace(TRANSLATE_Y, ty)
      : current
        ? `${tx} ${ty} ${current}`
        : `${tx} ${ty}`;
}

/**
 * 起手清掉跟随成员身上残留的内联 left/top。
 *
 * 旧实现往元素上写过 left/top，而 Vue / es-drager 都不会去清它自己没写过的属性，
 * 于是这些残留在整页不刷新的情况下会一直留着。编辑态不存在合法的内联 left/top
 * （预览覆写只在 readonly 下生效，那时根本不能拖），所以这里可以放心清。
 */
function clearStaleOffsets(el: HTMLElement) {
  if (el.style.left) el.style.left = '';
  if (el.style.top) el.style.top = '';
}

export function useBatchDrag(options: UseBatchDragOptions): UseBatchDragReturn {
  const transient = useTransientStore();

  /**
   * 本批次是否已置顶。
   * 「选中即置顶」原本挂在 drag-start 上，但 es-drager 的 drag-start 在按下左键
   * 时就触发（哪怕没拖动），于是单击任意节点都会把它抬到最上层——用户表现为
   * 「右键→排列设好层级，点一下别处层级就被顶掉」。改为延迟到第一次真实位移
   * 才置顶：纯点击不再改写 zIndex，拖动时对象照样浮到最上层（文档 04 §6.4）。
   */
  let raisedThisBatch = false;

  /**
   * 本批次「被携带的后代」：选中节点的子孙（未单独选中的那部分）。
   * 刻意不并入 transient.members —— members 还要参与换位/拖入判定（CanvasDom 的
   * allOutside、tryCommitLayoutGesture 的同父校验），掺进后代会把「整组在容器外」
   * 误判成「有成员在容器内」，换位蓝线就会消失。这条通道只负责平移与提交。
   * 20261216-chenweihua
   */
  let carried: DragMember[] = [];

  /** 拖帧需要写 style 的元素（选中成员去掉主对象 + 被携带后代）；起手拼好，拖帧零分支 */
  let followers: DragMember[] = [];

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

    // 子孙跟随：画布平铺渲染 + 子节点存世界坐标，且只有自动布局子树会随父回流，
    // 所以容器的普通子节点必须在这里显式带上，否则就是「框走一个容器，内容留在原地」。
    carried = [];
    for (const id of options.getCarriedIds?.(ids) ?? []) {
      const item = options.getNode(id);
      if (item) carried.push({ id, startLeft: item.left, startTop: item.top });
    }
    followers = [];
    // 主对象交给 es-drager 自己维护（约束 2）；它一定在 members 里，按 id 排除即可
    for (const member of members) {
      if (member.id !== node.id) followers.push(member);
    }
    for (const member of carried) followers.push(member);

    // 旧版本注入过内联 left/top，起手先清干净，否则它们会和 transform 叠成两次位移
    for (const member of followers) {
      const el = nodeRegistry.get(member.id);
      if (el) clearStaleOffsets(el);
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

    // followers 已在起手拼好（含子孙），这里只有一条顺序写循环，无分支、无拼接
    for (const member of followers) {
      const el = nodeRegistry.get(member.id);
      if (el) {
        // 直接写 style：只触发这几个元素的样式重算，不进 Vue。
        // 写的是 transform 的位移段（es-drager 的定位方式），不是 left/top —— 见文件头约束 6。
        applyFollowerPosition(el, member.startLeft + delta.dx, member.startTop + delta.dy);
      }
    }
  }

  function onDragEnd(node: ComponentSchema, payload: DragPayload) {
    if (!transient.isDragging) return;
    const delta = deltaOf(payload);
    const members = [...transient.members];
    // 后代通道先取出并复位：替代提交（换位 / Alt 拖出复制）只处理选中成员，
    // 不适用刚体平移的后代语义，所以那条路径不能带上 carried
    const carriedMembers = carried;
    carried = [];
    followers = [];
    /**
     * 布局替代提交（同组换位 / 并入别的自动布局）会改写 layoutOrder 甚至换父级，松手后位置由布局
     * 重新发牌 —— 与「整组刚体平移」是互斥的两种语义：一旦走替代提交，本批次的位移就整批不落库。
     * 谁能走这条路由调用方按 Figma 口径分档判定（见 CanvasDom 的 beginReorderSession），
     * 这里只保证一件事：返回 true 就到此为止，返回 false 一律按最后一帧落库。
     * 走这条通道时后代不靠 carried 平移：换父/换位后由 reflow 的容器跟随带走（applyLayoutPatches）。
     * 20261216-chenweihua
     */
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
    // 子孙按「起始 + 累计位移」提交绝对几何（commitGeometries 是赋值而非累加，不会二次位移）；
    // 宽高与角度原样保留 —— 移动手势不该改它们
    for (const member of carriedMembers) {
      const item = options.getNode(member.id);
      if (item) {
        entries.push({
          id: member.id,
          geometry: {
            left: member.startLeft + delta.dx,
            top: member.startTop + delta.dy,
            width: item.width,
            height: item.height,
            rotate: item.rotate
          }
        });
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
