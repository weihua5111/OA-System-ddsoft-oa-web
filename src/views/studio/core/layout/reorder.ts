/**
 * 自动布局容器内换位：根据指针位置算插入下标（文档 19 / P8-06 / 07 §2.4）。
 * 纯函数；不改节点，只返回目标 layoutOrder 序列意图。
 * wrap 按打包行做二维命中；水平/垂直走主轴中点。
 * 20260918-chenweihua
 */

import type { Point } from '../../types/geometry';
import type { AutoLayout } from '../../types/layout';
import { isAutoLayoutActive } from '../../types/layout';

export interface LayoutSibling {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  layoutOrder: number;
  zIndex: number;
}

export interface LayoutInsertParent {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LayoutInsertResult {
  insertAt: number;
  line: { x1: number; y1: number; x2: number; y2: number };
}

/** 过滤被拖项后按 layoutOrder → zIndex 升序（调用方缓存，避免每帧重复 sort） */
export function sortedOthers(siblings: LayoutSibling[], draggingId: string): LayoutSibling[] {
  return sortedOthersMany(siblings, [draggingId]);
}

/** 多选换位：排除全部被拖 id */
export function sortedOthersMany(siblings: LayoutSibling[], draggingIds: readonly string[]): LayoutSibling[] {
  const skip = new Set(draggingIds);
  return siblings
    .filter(s => !skip.has(s.id))
    .sort((a, b) => {
      if (a.layoutOrder !== b.layoutOrder) return a.layoutOrder - b.layoutOrder;
      return a.zIndex - b.zIndex;
    });
}

/** 被拖项按原 layoutOrder 稳定排序（块移动保相对序） */
export function sortedMoving(siblings: LayoutSibling[], draggingIds: readonly string[]): LayoutSibling[] {
  const want = new Set(draggingIds);
  return siblings
    .filter(s => want.has(s.id))
    .sort((a, b) => {
      if (a.layoutOrder !== b.layoutOrder) return a.layoutOrder - b.layoutOrder;
      return a.zIndex - b.zIndex;
    });
}

/** 与 solveWrap 同规则：按主轴宽度打包成行 */
export function packFlowRows(others: LayoutSibling[], innerW: number, gap: number): LayoutSibling[][] {
  const rows: LayoutSibling[][] = [];
  let current: LayoutSibling[] = [];
  let used = 0;
  for (const child of others) {
    const w = child.width;
    if (current.length > 0 && used + gap + w > innerW + 1e-6) {
      rows.push(current);
      current = [child];
      used = w;
    } else {
      used = current.length === 0 ? w : used + gap + w;
      current.push(child);
    }
  }
  if (current.length) rows.push(current);
  return rows;
}

/**
 * 一次算出插入下标 + 蓝线（只 sort 一次）。
 * wrap：行间用 Y 分界、行内用 X 中点；水平/垂直：主轴中点。
 * draggingIds 支持多选块换位（插入槽相对「其余兄弟」）。
 */
export function computeLayoutInsert(
  siblings: LayoutSibling[],
  draggingIds: string | readonly string[],
  pointer: Point,
  layout: AutoLayout,
  parent: LayoutInsertParent
): LayoutInsertResult {
  const ids = typeof draggingIds === 'string' ? [draggingIds] : draggingIds;
  const others = sortedOthersMany(siblings, ids);
  const insertAt =
    layout.mode === 'wrap'
      ? insertIndexWrap(others, pointer, layout, parent)
      : insertIndexLinear(others, pointer, layout.mode === 'horizontal');
  const line = insertLineFromOthers(others, insertAt, layout, parent);
  return { insertAt, line };
}

/**
 * 在已排序的兄弟列表中，按主轴中点找插入槽位（0..n，不含被拖项自身）。
 * wrap 需传入 parent，否则按单行（innerW 极大）退化。
 */
export function insertIndexAlongAxis(
  siblings: LayoutSibling[],
  draggingId: string,
  pointer: Point,
  layout: AutoLayout,
  parent?: LayoutInsertParent
): number {
  const others = sortedOthers(siblings, draggingId);
  if (layout.mode === 'wrap') {
    const box = parent ?? { left: 0, top: 0, width: 1e9, height: 1e9 };
    return insertIndexWrap(others, pointer, layout, box);
  }
  return insertIndexLinear(others, pointer, layout.mode === 'horizontal');
}

function insertIndexLinear(others: LayoutSibling[], pointer: Point, horizontal: boolean): number {
  if (others.length === 0) return 0;
  for (let i = 0; i < others.length; i++) {
    const s = others[i];
    const mid = horizontal ? s.left + s.width / 2 : s.top + s.height / 2;
    const p = horizontal ? pointer.x : pointer.y;
    if (p < mid) return i;
  }
  return others.length;
}

/** wrap 二维：先定行（Y 分界），再定列（X 中点），映射回全局 layoutOrder 槽 */
function insertIndexWrap(
  others: LayoutSibling[],
  pointer: Point,
  layout: AutoLayout,
  parent: LayoutInsertParent
): number {
  if (others.length === 0) return 0;
  const innerW = Math.max(0, parent.width - layout.pad.left - layout.pad.right);
  const rows = packFlowRows(others, innerW, layout.gap);
  if (rows.length === 0) return 0;

  let rowIdx = rows.length - 1;
  for (let r = 0; r < rows.length - 1; r++) {
    const bottom = Math.max(...rows[r].map(s => s.top + s.height));
    const nextTop = Math.min(...rows[r + 1].map(s => s.top));
    const splitY = (bottom + nextTop) / 2;
    if (pointer.y < splitY) {
      rowIdx = r;
      break;
    }
  }

  const row = rows[rowIdx];
  let local = row.length;
  for (let i = 0; i < row.length; i++) {
    const mid = row[i].left + row[i].width / 2;
    if (pointer.x < mid) {
      local = i;
      break;
    }
  }

  let global = local;
  for (let r = 0; r < rowIdx; r++) global += rows[r].length;
  return global;
}

/** 蓝线几何：插入槽在 world 坐标下的线段 */
export function insertLineRect(
  siblings: LayoutSibling[],
  draggingId: string,
  insertAt: number,
  layout: AutoLayout,
  parent: LayoutInsertParent
): { x1: number; y1: number; x2: number; y2: number } {
  const others = sortedOthers(siblings, draggingId);
  return insertLineFromOthers(others, insertAt, layout, parent);
}

function insertLineFromOthers(
  others: LayoutSibling[],
  insertAt: number,
  layout: AutoLayout,
  parent: LayoutInsertParent
): { x1: number; y1: number; x2: number; y2: number } {
  const pad = layout.pad;
  const horizontal = layout.mode === 'horizontal' || layout.mode === 'wrap';

  if (layout.mode === 'wrap' && others.length > 0) {
    return insertLineWrap(others, insertAt, layout, parent);
  }

  if (others.length === 0) {
    const x = parent.left + pad.left;
    const y = parent.top + pad.top;
    return horizontal
      ? { x1: x, y1: y, x2: x, y2: parent.top + parent.height - pad.bottom }
      : { x1: x, y1: y, x2: parent.left + parent.width - pad.right, y2: y };
  }
  if (insertAt <= 0) {
    const first = others[0];
    return horizontal
      ? {
          x1: first.left,
          y1: parent.top + pad.top,
          x2: first.left,
          y2: parent.top + parent.height - pad.bottom
        }
      : {
          x1: parent.left + pad.left,
          y1: first.top,
          x2: parent.left + parent.width - pad.right,
          y2: first.top
        };
  }
  if (insertAt >= others.length) {
    const last = others[others.length - 1];
    return horizontal
      ? {
          x1: last.left + last.width,
          y1: parent.top + pad.top,
          x2: last.left + last.width,
          y2: parent.top + parent.height - pad.bottom
        }
      : {
          x1: parent.left + pad.left,
          y1: last.top + last.height,
          x2: parent.left + parent.width - pad.right,
          y2: last.top + last.height
        };
  }
  const before = others[insertAt - 1];
  const after = others[insertAt];
  if (horizontal) {
    const x = (before.left + before.width + after.left) / 2;
    return {
      x1: x,
      y1: parent.top + pad.top,
      x2: x,
      y2: parent.top + parent.height - pad.bottom
    };
  }
  const y = (before.top + before.height + after.top) / 2;
  return {
    x1: parent.left + pad.left,
    y1: y,
    x2: parent.left + parent.width - pad.right,
    y2: y
  };
}

/** wrap 蓝线：落在目标行内，高度取该行可视高 */
function insertLineWrap(
  others: LayoutSibling[],
  insertAt: number,
  layout: AutoLayout,
  parent: LayoutInsertParent
): { x1: number; y1: number; x2: number; y2: number } {
  const innerW = Math.max(0, parent.width - layout.pad.left - layout.pad.right);
  const rows = packFlowRows(others, innerW, layout.gap);
  const at = Math.max(0, Math.min(insertAt, others.length));

  let remaining = at;
  let rowIdx = 0;
  for (; rowIdx < rows.length; rowIdx++) {
    if (remaining <= rows[rowIdx].length) break;
    remaining -= rows[rowIdx].length;
  }
  if (rowIdx >= rows.length) {
    rowIdx = rows.length - 1;
    remaining = rows[rowIdx].length;
  }

  const row = rows[rowIdx];
  const rowTop = Math.min(...row.map(s => s.top));
  const rowBottom = Math.max(...row.map(s => s.top + s.height));
  const y1 = rowTop;
  const y2 = rowBottom;

  if (remaining <= 0) {
    const x = row[0].left;
    return { x1: x, y1, x2: x, y2 };
  }
  if (remaining >= row.length) {
    const last = row[row.length - 1];
    const x = last.left + last.width;
    return { x1: x, y1, x2: x, y2 };
  }
  const before = row[remaining - 1];
  const after = row[remaining];
  const x = (before.left + before.width + after.left) / 2;
  return { x1: x, y1, x2: x, y2 };
}

export function canReorderInParent(parent: { autoLayout?: AutoLayout | null } | null | undefined): boolean {
  return isAutoLayoutActive(parent?.autoLayout ?? null);
}

/**
 * 生成换位后的 layoutOrder 映射（仅 siblings；被拖项插入到 insertAt）。
 * 顺序：others 按原序，dragging 插到 insertAt。
 */
export function layoutOrdersAfterInsert(
  siblings: LayoutSibling[],
  draggingId: string,
  insertAt: number
): Record<string, number> {
  return layoutOrdersAfterInsertMany(siblings, [draggingId], insertAt);
}

/**
 * 多选块换位：被拖项按原相对序整块插入 insertAt（相对 others）。
 * 20260919-chenweihua
 */
export function layoutOrdersAfterInsertMany(
  siblings: LayoutSibling[],
  draggingIds: readonly string[],
  insertAt: number
): Record<string, number> {
  const others = sortedOthersMany(siblings, draggingIds);
  const moving = sortedMoving(siblings, draggingIds);
  const ordered = [...others.map(s => s.id)];
  const at = Math.max(0, Math.min(insertAt, ordered.length));
  ordered.splice(at, 0, ...moving.map(s => s.id));
  const out: Record<string, number> = {};
  ordered.forEach((id, i) => {
    out[id] = i;
  });
  return out;
}

/** 指针是否在父盒子外（Alt 拖出判定，含边） */
export function isOutsideParent(pointer: Point, parent: LayoutInsertParent): boolean {
  return (
    pointer.x < parent.left ||
    pointer.y < parent.top ||
    pointer.x > parent.left + parent.width ||
    pointer.y > parent.top + parent.height
  );
}
