/**
 * 20260917-chenweihua
 * 均匀网格空间索引：按矩形范围快速取候选节点。
 *
 * 依赖：types/schema.ts（NodeBox）、types/geometry.ts（Rect）、core/constants.ts、./geometry（boxRect）
 * 被依赖：composables/useMarquee.ts（框选）、后续的对齐候选裁剪与视口裁剪
 * 约束：
 *   1. 索引是**一次性快照**：构建后不接受增量更新。调用方在对象集合变化时重建。
 *      理由见约束 2 —— 增量维护的复杂度全都花在"对象跨格移动"上，
 *      而当前使用场景（框选起手、拖拽起手）本来就是低频事件，重建比增量更正、更省心。
 *   2. 对象会登记到它覆盖的**每一个格子**。跨格对象因此被登记多次，
 *      查询侧必须去重（用一个 Set），否则同一个 id 会重复返回。
 *   3. 只索引 AABB，不考虑 rotate。旋转对象的精确判定由调用方补 ——
 *      空间索引只负责"别漏"，不负责"别多"，多出来的候选再走精确相交即可。
 */

import type { Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { SPATIAL_CELL_SIZE } from './constants';
import { boxRect } from './geometry';

export interface SpatialIndex {
  /** 取与 rect 有格子重叠的候选节点 id（可能包含并不真正相交的对象，需调用方精判） */
  query(rect: Rect): string[];
  /** 索引中的对象总数，用于调试与单测断言 */
  readonly size: number;
}

/** 格子键。用字符串而不是嵌套 Map：均匀网格的格子绝大多数为空，扁平键更省内存 */
function cellKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

/** 坐标 → 格子号。用 floor 而不是 trunc：负数坐标下 trunc 会把 -1 与 0 混进同一格 */
function toCell(value: number, cellSize: number): number {
  return Math.floor(value / cellSize);
}

/**
 * 构建索引。
 *
 * @param items 节点包围盒列表（已过滤掉隐藏对象 —— 隐藏对象不该被框选到）
 * @param cellSize 格子边长，缺省用常量。单测里传小值来制造跨格场景
 */
export function buildSpatialIndex(items: NodeBox[], cellSize = SPATIAL_CELL_SIZE): SpatialIndex {
  const grid = new Map<string, string[]>();

  for (const item of items) {
    const rect = boxRect(item);
    const minX = toCell(rect.left, cellSize);
    const minY = toCell(rect.top, cellSize);
    const maxX = toCell(rect.left + rect.width, cellSize);
    const maxY = toCell(rect.top + rect.height, cellSize);

    for (let cx = minX; cx <= maxX; cx += 1) {
      for (let cy = minY; cy <= maxY; cy += 1) {
        const key = cellKey(cx, cy);
        const bucket = grid.get(key);
        if (bucket) bucket.push(item.id);
        else grid.set(key, [item.id]);
      }
    }
  }

  function query(rect: Rect): string[] {
    if (rect.width <= 0 || rect.height <= 0) return [];
    const minX = toCell(rect.left, cellSize);
    const minY = toCell(rect.top, cellSize);
    const maxX = toCell(rect.left + rect.width, cellSize);
    const maxY = toCell(rect.top + rect.height, cellSize);

    // 去重：跨格对象在多个格子里各登记过一次，不去重会重复返回
    const hits = new Set<string>();
    for (let cx = minX; cx <= maxX; cx += 1) {
      for (let cy = minY; cy <= maxY; cy += 1) {
        const bucket = grid.get(cellKey(cx, cy));
        if (bucket) {
          for (const id of bucket) hits.add(id);
        }
      }
    }
    return [...hits];
  }

  return { query, size: items.length };
}
