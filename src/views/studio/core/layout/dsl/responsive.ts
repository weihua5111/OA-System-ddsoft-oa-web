/**
 * STUDIO-AI-04-WP1：容器宽度变化重排（响应式）。
 *
 * 语义：
 *   - 修改根容器宽/高后：
 *     1. 若根无 autoLayout（layout='absolute' 绝对定位场景）→ 其直接子项按 constraints
 *        经既有 `reflow.applyParentResizeConstraints` 跟随（right / leftRight / center / scale 等）；
 *     2. 随后多遍调用既有 `reflow.reflowPage`（内部 solver）：纵向/横向 autoLayout 中
 *        fill 子项跟随父宽度重新分配、wrap 容器按新内宽重新打包换行、hug 高度随行数更新。
 *   - 不另造布局引擎；纯函数式写回入参数组（与 reflowPage 一致）。
 *
 * 局限：DSL `grid` 的列宽在编译期按容器宽度固化为子项宽度；运行时改宽走 wrap 重排
 * （变窄会折行、恢复会回到原行数），不会重新计算更宽的列宽。如需按断点重算列宽，
 * 可在新宽度下重新 compileDsl。
 *
 * 20261227-chenweihua
 */

import type { ComponentSchema } from '../../../types/schema';
import { applyParentResizeConstraints, listDirectChildren, reflowPage } from '../reflow';
import { isAutoLayoutActive } from '../types';

/** 宽度变化重排选项 */
export interface RelayoutOptions {
  /** 目标高度；缺省保持原高度 */
  height?: number;
  /** reflow 收敛最大遍数（缺省 5） */
  solvePasses?: number;
}

/**
 * 根容器宽度（可选高度）变化后重排整棵树，返回是否有几何变化。
 * 复用既有 reflow（solver + constraints），不修改根 id / 结构。
 */
export function relayoutAtWidth(
  components: ComponentSchema[],
  rootId: string,
  width: number,
  options: RelayoutOptions = {}
): boolean {
  const root = components.find(c => c.id === rootId);
  if (!root) return false;
  const nextWidth = Math.max(0, Number.isFinite(width) ? width : root.width);
  const nextHeight =
    options.height !== undefined && Number.isFinite(options.height) ? Math.max(0, options.height) : root.height;
  const oldBox = { left: root.left, top: root.top, width: root.width, height: root.height };
  const newBox = { left: root.left, top: root.top, width: nextWidth, height: nextHeight };

  let changed = false;
  if (oldBox.width !== newBox.width || oldBox.height !== newBox.height) {
    root.width = newBox.width;
    root.height = newBox.height;
    changed = true;
  }

  // 非 autoLayout 根：直接子项走约束求解（applyParentResizeConstraints 会原样保留 absolute 坐标语义）
  if (!isAutoLayoutActive(root.autoLayout)) {
    const children = listDirectChildren(components, rootId);
    if (applyParentResizeConstraints(root.autoLayout, children, oldBox, newBox)) changed = true;
  }

  // autoLayout 子树：复用 solver 多遍收敛（fill 跟随、wrap 重排、hug 更新）
  const maxPasses = Math.max(1, Math.floor(options.solvePasses ?? 5));
  for (let pass = 0; pass < maxPasses; pass += 1) {
    const moved = reflowPage(components);
    if (moved) changed = true;
    else break;
  }
  return changed;
}
