/**
 * 缩放适配目标：从 store 形态里取出「画布尺寸」与「选区包围盒」。
 *
 * 意图：适应画布 / 缩放到选区共用一份取数逻辑 —— 早先它只长在 useZoomControl 内部
 * （底栏下拉菜单在用）。快捷键与右键菜单再各写一遍的话，三处迟早漂移，
 * 所以抽成纯函数，让所有入口都落到同一处。
 *
 * 约束：只做取数与并集，不碰 store、不碰 DOM（core 层不依赖 store 的边界不能破）。
 *
 * 依赖：core/arrange(unionRect)、core/coords(ContainerSize)、types/geometry(Rect)
 * 被依赖：composables/useZoomControl.ts、editor/index.vue
 */

import type { Rect } from '../types/geometry';
import { unionRect } from './arrange';
import type { ContainerSize } from './coords';

/** 画布尺寸的取数来源（document store 的结构子集） */
export interface CanvasSizeSource {
  currentCanvas?: { width: number; height: number } | null;
  doc?: { width: number; height: number } | null;
}

/** 参与包围盒计算的节点（orderedComponents 的结构子集） */
export interface BoundsNodeLike {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * 当前画布尺寸。
 * 组件级画布（currentCanvas）优先，取不到再退回文档整体尺寸；
 * 都没有时返回 0 —— 调用方 fitToCanvas 会据此跳过，避免算出 NaN 变换。
 */
export function canvasSizeOf(source: CanvasSizeSource): ContainerSize {
  return {
    width: source.currentCanvas?.width ?? source.doc?.width ?? 0,
    height: source.currentCanvas?.height ?? source.doc?.height ?? 0
  };
}

/**
 * 选中节点的世界坐标包围盒。
 * 空选区返回 null（调用方据此跳过适配，不要把视口甩到原点）。
 */
export function selectionBounds(nodes: readonly BoundsNodeLike[], ids: Iterable<string>): Rect | null {
  const wanted = new Set(ids);
  if (wanted.size === 0) return null;
  const rects: Rect[] = [];
  for (const node of nodes) {
    if (wanted.has(node.id)) {
      rects.push({ left: node.left, top: node.top, width: node.width, height: node.height });
    }
  }
  return unionRect(rects);
}
