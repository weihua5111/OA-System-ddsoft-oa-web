/**
 * 容器进退层级（文档 11 P1-T26-03 / §7.1 2.18·2.33）。
 * Enter：进容器或扩编组；Esc：清选中 → 退一层。
 * 进退判定叠加锁定/隐藏继承（P1-T26-04）。
 *
 * 依赖：capabilitiesOf（只读）、lockHideInherit
 * 被依赖：selection store、editor 快捷键、CanvasDom 命中
 * 20260922-chenweihua
 */

import { capabilitiesOf } from './capabilities';
import { buildInheritMap, inheritOf } from './lockHideInherit';
import type { ComponentSchema, ComponentType } from '../types/schema';

export type EnterPlan =
  | { kind: 'depth'; containerId: string }
  | { kind: 'group'; ids: string[] }
  | null;

/** id → parentId；一次扫页建表，进退/命中共用。 */
export function buildParentMap(nodes: Iterable<ComponentSchema>): Map<string, string | null> {
  const map = new Map<string, string | null>();
  for (const node of nodes) map.set(node.id, node.parentId ?? null);
  return map;
}

/** 是否为 id 的真子孙（不含自身）。 */
export function isDescendantOf(
  id: string,
  ancestorId: string,
  parentOf: Map<string, string | null>
): boolean {
  let walk = parentOf.get(id) ?? null;
  while (walk) {
    if (walk === ancestorId) return true;
    walk = parentOf.get(walk) ?? null;
  }
  return false;
}

function hasDirectChild(
  containerId: string,
  nodes: ComponentSchema[],
  inherit: ReturnType<typeof buildInheritMap>
): boolean {
  return nodes.some(
    node => node.parentId === containerId && !inheritOf(inherit, node.id).effectiveHidden
  );
}

/** 可进深度：有 container 能力，或已有挂 parentId 的子节点。 */
export function canEnterDepth(node: ComponentSchema, nodes: ComponentSchema[]): boolean {
  const inherit = buildInheritMap(nodes);
  const st = inheritOf(inherit, node.id);
  if (st.effectiveHidden || st.dragBlocked) return false;
  if (hasDirectChild(node.id, nodes, inherit)) return true;
  return capabilitiesOf(node.type as ComponentType).has('container');
}

/**
 * Enter 计划：单选可进容器；同组未扩全则扩编组。
 * 文本就地编辑由调用方先于本函数处理。
 */
export function planEnter(selectedIds: readonly string[], nodes: ComponentSchema[]): EnterPlan {
  if (selectedIds.length === 0) return null;
  const byId = new Map(nodes.map(n => [n.id, n]));
  const inherit = buildInheritMap(nodes);

  if (selectedIds.length === 1) {
    const node = byId.get(selectedIds[0]);
    if (!node) return null;
    const st = inheritOf(inherit, node.id);
    if (st.effectiveHidden || st.dragBlocked) return null;
    if (
      hasDirectChild(node.id, nodes, inherit) ||
      capabilitiesOf(node.type as ComponentType).has('container')
    ) {
      return { kind: 'depth', containerId: node.id };
    }
    if (node.groupId) {
      const ids = nodes
        .filter(n => n.groupId === node.groupId && !inheritOf(inherit, n.id).effectiveHidden)
        .map(n => n.id);
      if (ids.length > 1) return { kind: 'group', ids };
    }
    return null;
  }

  const first = byId.get(selectedIds[0]);
  const gid = first?.groupId;
  if (!gid) return null;
  if (!selectedIds.every(id => byId.get(id)?.groupId === gid)) return null;
  const all = nodes
    .filter(n => n.groupId === gid && !inheritOf(inherit, n.id).effectiveHidden)
    .map(n => n.id);
  if (all.length <= selectedIds.length) return null;
  const selected = new Set(selectedIds);
  if (all.every(id => selected.has(id))) return null;
  return { kind: 'group', ids: all };
}

/**
 * 选中落在深度外时逐级弹出，直到兼容或清空。
 * 空选中不改栈（Esc 清选后仍停在容器内）。
 */
export function pruneDepthStack(
  stack: readonly string[],
  selectedIds: readonly string[],
  parentOf: Map<string, string | null>
): string[] {
  if (selectedIds.length === 0) return [...stack];
  const next = [...stack];
  while (next.length > 0) {
    const top = next[next.length - 1]!;
    const ok = selectedIds.every(id => id === top || isDescendantOf(id, top, parentOf));
    if (ok) break;
    next.pop();
  }
  return next;
}

/** 命中/框选：深度内只认子孙（不含容器自身，避免点空白又选回容器）。 */
export function isHitAllowedInDepth(
  nodeId: string,
  depthTop: string | null,
  parentOf: Map<string, string | null>
): boolean {
  if (!depthTop) return true;
  return isDescendantOf(nodeId, depthTop, parentOf);
}
