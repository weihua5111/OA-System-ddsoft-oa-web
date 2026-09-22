/**
 * Canvas2D 命中检测：空间索引粗筛 + AABB 精判（P1-T28-01）。
 *
 * 复用 core/spatial；不 import vue/store。20260923-chenweihua
 */

import { buildSpatialIndex, type SpatialIndex } from '../../core/spatial';
import { boxRect, rectContainsPoint } from '../../core/geometry';
import type { Point } from '../../types/geometry';
import type { ComponentSchema, NodeBox } from '../../types/schema';

export interface HitOptions {
  /** true：跳过 locked（预览交互）；编辑默认 false 以便解锁 */
  skipLocked?: boolean;
  /** true：跳过 hidden（默认） */
  skipHidden?: boolean;
}

function toBoxes(nodes: readonly ComponentSchema[]): NodeBox[] {
  const out: NodeBox[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (n.hidden) continue;
    out.push({
      id: n.id,
      left: n.left,
      top: n.top,
      width: n.width,
      height: n.height
    });
  }
  return out;
}

/** 由节点列表建索引；隐藏节点不入索引 */
export function buildHitIndex(nodes: readonly ComponentSchema[]): SpatialIndex {
  return buildSpatialIndex(toBoxes(nodes));
}

/**
 * 世界坐标命中：顶层优先（zIndex 大优先；同 z 后出现的优先）。
 */
export function hitNodeAt(
  world: Point,
  nodes: readonly ComponentSchema[],
  index: SpatialIndex,
  opts?: HitOptions
): ComponentSchema | null {
  const skipLocked = opts?.skipLocked === true;
  const skipHidden = opts?.skipHidden !== false;
  const cand = index.queryPoint(world);
  if (!cand.length) return null;
  const byId = new Map<string, ComponentSchema>();
  for (let i = 0; i < nodes.length; i += 1) {
    byId.set(nodes[i]!.id, nodes[i]!);
  }
  let best: ComponentSchema | null = null;
  let bestZ = -Infinity;
  let bestOrd = -1;
  for (let i = 0; i < cand.length; i += 1) {
    const id = cand[i]!;
    const n = byId.get(id);
    if (!n) continue;
    if (skipHidden && n.hidden) continue;
    if (skipLocked && n.locked) continue;
    if (!rectContainsPoint(boxRect(n), world)) continue;
    const z = n.zIndex ?? 0;
    const ord = i;
    if (z > bestZ || (z === bestZ && ord > bestOrd)) {
      best = n;
      bestZ = z;
      bestOrd = ord;
    }
  }
  return best;
}
