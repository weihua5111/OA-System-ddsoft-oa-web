/**
 * 容器化：选中对象包进新 Frame（文档 11 P1-T26-05 / §7.5 7.22，Ctrl+Alt+G）。
 *
 * 与编组（groupId）不同：真正改 parentId，坐标仍为世界坐标（schema 约定）。
 * 一次 O(n) 校验 + 包围盒，无 DOM。20260922-chenweihua
 */

import type { ComponentSchema } from '../types/schema';
import type { Rect } from '../types/geometry';
import { nextId } from './id';
import { unionRects } from './geometry';

export interface WrapInFramePlan {
  frame: ComponentSchema;
  /** 将被挂到 frame 下的子节点 id（已过滤） */
  childIds: string[];
  bounds: Rect;
}

const FILL = '#ffffff';
const STROKE = '#9ca3af';

/** 选中项是否可作为容器化成员（可见、未锁、存在）。 */
function isWrapCandidate(node: ComponentSchema | undefined): node is ComponentSchema {
  return Boolean(node && !node.hidden && !node.locked);
}

/** id 是否为 ancestorId 的真子孙（仅在 byId 内行走）。 */
function isDescendantIn(id: string, ancestorId: string, byId: Map<string, ComponentSchema>): boolean {
  let walk = byId.get(id)?.parentId ?? null;
  const guard = new Set<string>();
  while (walk) {
    if (walk === ancestorId) return true;
    if (guard.has(walk)) return false;
    guard.add(walk);
    walk = byId.get(walk)?.parentId ?? null;
  }
  return false;
}

/**
 * 规划容器化。失败返回 null：
 * - 有效选中 < 1
 * - 选中不在同一父级（须为兄弟，含同为根）
 * - 选中集内存在祖孙关系（避免环）
 */
export function planWrapInFrame(
  components: readonly ComponentSchema[],
  selectedIds: readonly string[]
): WrapInFramePlan | null {
  if (selectedIds.length === 0) return null;
  const byId = new Map(components.map(n => [n.id, n]));
  const children: ComponentSchema[] = [];
  for (const id of selectedIds) {
    const node = byId.get(id);
    if (isWrapCandidate(node)) children.push(node);
  }
  if (children.length === 0) return null;

  const parentId = children[0]!.parentId ?? null;
  for (const node of children) {
    if ((node.parentId ?? null) !== parentId) return null;
  }

  const childSet = new Set(children.map(c => c.id));
  for (const node of children) {
    for (const other of children) {
      if (node.id === other.id) continue;
      if (isDescendantIn(node.id, other.id, byId) && childSet.has(other.id)) return null;
    }
  }

  const bounds = unionRects(children.map(c => ({ left: c.left, top: c.top, width: c.width, height: c.height })));
  if (!bounds) return null;
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);

  const zs = children.map(c => c.zIndex);
  const minZ = Math.min(...zs);

  const frame: ComponentSchema = {
    id: nextId('fr'),
    type: 'frame',
    name: '画框',
    left: bounds.left,
    top: bounds.top,
    width,
    height,
    rotate: 0,
    zIndex: minZ,
    locked: false,
    hidden: false,
    groupId: null,
    parentId,
    radius: 0,
    opacity: 1,
    style: {
      fill: { type: 'solid', color: FILL, opacity: 1 },
      stroke: { color: STROKE, width: 1 }
    },
    props: { clip: true }
  };

  return {
    frame,
    childIds: children.map(c => c.id),
    bounds: { left: bounds.left, top: bounds.top, width, height }
  };
}

/** 是否可容器化（菜单/命令可用性，O(k)）。 */
export function canWrapInFrame(components: readonly ComponentSchema[], selectedIds: readonly string[]): boolean {
  return planWrapInFrame(components, selectedIds) !== null;
}
