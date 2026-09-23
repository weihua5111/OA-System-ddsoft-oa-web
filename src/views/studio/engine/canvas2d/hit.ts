/**
 * Canvas2D 命中检测：空间索引粗筛 + AABB / 画笔段 / 连线段精判（P1-T28-01 / T28-04 / T28-05）。
 *
 * 复用 core/spatial；不 import vue/store。
 * HitIndex 自带 byId/order，避免每次 hit 全量建 Map；同 z 按文档序决胜。
 * 20260923-chenweihua
 */

import { type SpatialIndex, buildSpatialIndex } from '../../core/spatial';
import { boxRect, rectContainsPoint } from '../../core/geometry';
import type { Point } from '../../types/geometry';
import type { ComponentSchema, NodeBox } from '../../types/schema';
import { hitConnectorStroke } from './connectorGeom';
import { hitPenStroke } from './penStroke';

export interface HitOptions {
  /** true：跳过 locked（预览交互）；编辑默认 false 以便解锁 */
  skipLocked?: boolean;
  /** true：跳过 hidden（默认） */
  skipHidden?: boolean;
  /** true：跳过画框（橡皮与 miro skipFrame 一致） */
  skipFrame?: boolean;
  /** 世界坐标命中容差（默认 0；橡皮用 6/zoom） */
  padWorld?: number;
  /** 跳过这些 id（橡皮 pending，免每次重建索引）。20260923-chenweihua */
  skipIds?: ReadonlySet<string>;
}

/** 命中索引：空间格 + id→节点 + 文档序（同 z 决胜）。20260923-chenweihua */
export interface HitIndex {
  spatial: SpatialIndex;
  byId: ReadonlyMap<string, ComponentSchema>;
  /** 文档顺序，后出现的优先 */
  order: ReadonlyMap<string, number>;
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
export function buildHitIndex(nodes: readonly ComponentSchema[]): HitIndex {
  const byId = new Map<string, ComponentSchema>();
  const order = new Map<string, number>();
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (n.hidden) continue;
    byId.set(n.id, n);
    order.set(n.id, i);
  }
  return {
    spatial: buildSpatialIndex(toBoxes(nodes)),
    byId,
    order
  };
}

function nodeHitsPoint(
  n: ComponentSchema,
  world: Point,
  padWorld: number,
  byId: ReadonlyMap<string, ComponentSchema>
): boolean {
  const box = boxRect(n);
  if (padWorld > 0) {
    const expanded = {
      left: box.left - padWorld,
      top: box.top - padWorld,
      width: box.width + padWorld * 2,
      height: box.height + padWorld * 2
    };
    if (!rectContainsPoint(expanded, world)) return false;
  } else if (!rectContainsPoint(box, world)) {
    return false;
  }
  if (n.type === 'pen') {
    const sw = n.style?.stroke?.width ?? 2;
    return hitPenStroke(world, n.left, n.top, n.points, sw, padWorld);
  }
  // 连线：AABB 粗筛后按路径段精判。20260923-chenweihua（T28-05）
  if (n.type === 'connector') {
    return hitConnectorStroke(world, n, byId, padWorld);
  }
  return true;
}

/**
 * 世界坐标命中：顶层优先（zIndex 大优先；同 z 文档后出现优先）。
 */
export function hitNodeAt(
  world: Point,
  _nodes: readonly ComponentSchema[],
  index: HitIndex,
  opts?: HitOptions
): ComponentSchema | null {
  const skipLocked = opts?.skipLocked === true;
  const skipHidden = opts?.skipHidden !== false;
  const skipFrame = opts?.skipFrame === true;
  const padWorld = opts?.padWorld ?? 0;
  const skipIds = opts?.skipIds;
  // 容差时扩查询点为小矩形，避免画笔细线落在格外
  const cand =
    padWorld > 0
      ? index.spatial.query({
          left: world.x - padWorld,
          top: world.y - padWorld,
          width: padWorld * 2,
          height: padWorld * 2
        })
      : index.spatial.queryPoint(world);
  if (!cand.length) return null;
  let best: ComponentSchema | null = null;
  let bestZ = -Infinity;
  let bestOrd = -1;
  for (let i = 0; i < cand.length; i += 1) {
    const id = cand[i]!;
    const n = index.byId.get(id);
    if (!n) continue;
    if (skipHidden && n.hidden) continue;
    if (skipLocked && n.locked) continue;
    if (skipFrame && (n.type === 'frame' || n.type === 'frameBoard')) continue;
    if (skipIds?.has(id)) continue;
    if (!nodeHitsPoint(n, world, padWorld, index.byId)) continue;
    const z = n.zIndex ?? 0;
    const ord = index.order.get(id) ?? -1;
    if (z > bestZ || (z === bestZ && ord > bestOrd)) {
      best = n;
      bestZ = z;
      bestOrd = ord;
    }
  }
  return best;
}
