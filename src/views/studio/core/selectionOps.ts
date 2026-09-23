/**
 * 选区集合运算（文档 11 §7.1 / P2-T35-03）：全选、反选、父级、同父。
 * 纯函数，不碰 store。
 * 20260923-chenweihua
 */

import type { ComponentSchema } from '../types/schema';
import { buildInheritMap, inheritOf } from './lockHideInherit';
import { buildParentMap } from './selectionDepth';

/** 可参与选择的节点：非隐藏、非选中拦截。 */
export function selectableIds(
  nodes: readonly ComponentSchema[],
  depthTop: string | null
): string[] {
  const inherit = buildInheritMap(nodes as ComponentSchema[]);
  const parentOf = depthTop ? buildParentMap(nodes as ComponentSchema[]) : null;
  const out: string[] = [];
  for (const node of nodes) {
    const st = inheritOf(inherit, node.id);
    if (st.effectiveHidden || st.selectBlocked) continue;
    if (parentOf && depthTop) {
      // 深度内：只选当前容器的真子孙
      let walk = parentOf.get(node.id) ?? null;
      let under = false;
      while (walk) {
        if (walk === depthTop) {
          under = true;
          break;
        }
        walk = parentOf.get(walk) ?? null;
      }
      if (!under) continue;
    }
    out.push(node.id);
  }
  return out;
}

/** 全选：深度内全部可选。 */
export function planSelectAll(
  nodes: readonly ComponentSchema[],
  depthTop: string | null
): string[] {
  return selectableIds(nodes, depthTop);
}

/** 反选：可选全集减去当前选中。 */
export function planInvertSelection(
  nodes: readonly ComponentSchema[],
  selectedIds: readonly string[],
  depthTop: string | null
): string[] {
  const selected = new Set(selectedIds);
  return selectableIds(nodes, depthTop).filter(id => !selected.has(id));
}

/** 选择父级：单选时取 parentId；多选取公共父（若有）。 */
export function planSelectParent(
  nodes: readonly ComponentSchema[],
  selectedIds: readonly string[]
): string | null {
  if (selectedIds.length === 0) return null;
  const parentOf = buildParentMap(nodes as ComponentSchema[]);
  const parents = selectedIds.map(id => parentOf.get(id) ?? null);
  const first = parents[0];
  if (!first) return null;
  if (!parents.every(p => p === first)) return null;
  return first;
}

/** 选择同父：与当前选中共享同一 parentId 的全部可选兄弟（含自身）。 */
export function planSelectSiblings(
  nodes: readonly ComponentSchema[],
  selectedIds: readonly string[],
  depthTop: string | null
): string[] {
  if (selectedIds.length === 0) return [];
  const parentOf = buildParentMap(nodes as ComponentSchema[]);
  const parents = new Set(selectedIds.map(id => parentOf.get(id) ?? null));
  if (parents.size !== 1) return [...selectedIds];
  const parentId = [...parents][0] ?? null;
  const pool = new Set(selectableIds(nodes, depthTop));
  return nodes
    .filter(n => (n.parentId ?? null) === parentId && pool.has(n.id))
    .map(n => n.id);
}

/**
 * Ctrl 点选：深度选择反向 —— 取命中节点的父级（无父则自身）。
 * 普通点选仍由 DOM 冒泡落到最内层。
 */
export function planCtrlSelectTarget(nodeId: string, parentId: string | null | undefined): string {
  return parentId || nodeId;
}

/**
 * 同类加选：以当前选中类型（多选须同类型）扩到深度内全部同 type。
 * 20260923-chenweihua（P2-T35-03 / 文档 11 §7.1 2.17）
 */
export function planSelectSameType(
  nodes: readonly ComponentSchema[],
  selectedIds: readonly string[],
  depthTop: string | null
): string[] {
  if (selectedIds.length === 0) return [];
  const byId = new Map(nodes.map(n => [n.id, n]));
  const types = new Set<string>();
  for (const id of selectedIds) {
    const n = byId.get(id);
    if (!n) continue;
    types.add(n.type);
  }
  if (types.size !== 1) return [...selectedIds];
  const type = [...types][0]!;
  const pool = new Set(selectableIds(nodes, depthTop));
  return nodes.filter(n => n.type === type && pool.has(n.id)).map(n => n.id);
}
