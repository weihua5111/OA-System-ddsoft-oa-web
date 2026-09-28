/**
 * 20260917-chenweihua
 * 均匀网格空间索引：按矩形范围快速取候选节点。
 *
 * 依赖：types/schema.ts（NodeBox）、types/geometry.ts（Rect）、core/constants.ts、./geometry（boxRect）
 * 被依赖：composables/useMarquee.ts（框选）、useMeasureHover、CanvasDom 点命中、对齐候选裁剪、culling
 * 约束：
 *   1. 索引是**一次性快照**：构建后不接受增量更新。调用方在对象集合变化时重建。
 *   2. 对象会登记到它覆盖的**每一个格子**；矩形 query 必须去重，点 query 单格无需 Set。
 *   3. 只索引 AABB，不考虑 rotate；精判由调用方补。
 * 选型（D19.11 / 20260924-chenweihua）：对齐 09 §5.3 实测口径用均匀网格，不换 rBush。
 *   命中/裁剪/框选已接满；`cullSpatial10kMs≤8` 门禁绿。白板吸附另用 design 侧 rbush，职责分离。
 */

import type { Point, Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { SPATIAL_CELL_SIZE } from './constants';
import { boxRect, rectContainsPoint } from './geometry';

const EMPTY_IDS: readonly string[] = [];

export interface SpatialIndex {
  /** 取与 rect 有格子重叠的候选节点 id（可能偏多，需精判；跨格已去重） */
  query(rect: Rect): string[];
  /**
   * 点查询：只读落点所在一格的桶（只读视图，勿修改返回数组）。
   * 覆盖该点的对象必在此格登记过；单格内无重复登记，故无需 Set。
   */
  queryPoint(world: Point): readonly string[];
  /** 索引中的对象总数 */
  readonly size: number;
  /** 格子边长（世界 px） */
  readonly cellSize: number;
  /**
   * 调试：导出非空格子世界矩形（P1-T26-19）。
   * 仅排障用；热路径勿每帧调用。
   */
  debugCells(): SpatialDebugCell[];
}

/** 调试可视化用的非空格子快照。20260922-chenweihua */
export interface SpatialDebugCell {
  cx: number;
  cy: number;
  left: number;
  top: number;
  width: number;
  height: number;
  count: number;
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
 * @param items 节点包围盒列表（已过滤掉隐藏对象）
 * @param cellSize 格子边长，缺省用常量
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

  function queryPoint(world: Point): readonly string[] {
    const bucket = grid.get(cellKey(toCell(world.x, cellSize), toCell(world.y, cellSize)));
    return bucket ?? EMPTY_IDS;
  }

  function debugCells(): SpatialDebugCell[] {
    const out: SpatialDebugCell[] = [];
    for (const [key, ids] of grid) {
      const sep = key.indexOf(',');
      const cx = Number(key.slice(0, sep));
      const cy = Number(key.slice(sep + 1));
      if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;
      out.push({
        cx,
        cy,
        left: cx * cellSize,
        top: cy * cellSize,
        width: cellSize,
        height: cellSize,
        count: ids.length
      });
    }
    return out;
  }

  return { query, queryPoint, size: items.length, cellSize, debugCells };
}

export interface HitNodeBox extends NodeBox {
  locked?: boolean;
}

/**
 * 空间索引点命中：单格候选 → AABB 精判 → 取 zOrder 最大。
 * skipLocked=true：橡皮 / 框选起手；右键菜单传 false。
 * 20260918-chenweihua
 */
export function hitTopIdAt(
  index: SpatialIndex,
  world: Point,
  options: {
    byId: Map<string, HitNodeBox>;
    zOrder: Map<string, number>;
    skipLocked?: boolean;
  }
): string | null {
  const candidates = index.queryPoint(world);
  if (candidates.length === 0) return null;
  let bestId: string | null = null;
  let bestOrder = -1;
  for (const id of candidates) {
    const box = options.byId.get(id);
    // ComponentSchema / NodeBox 字段与 Rect 同形，直接精判，避免 boxRect 每候选分配
    if (box && !(options.skipLocked && box.locked) && rectContainsPoint(box, world)) {
      const ord = options.zOrder.get(id) ?? -1;
      if (ord >= bestOrder) {
        bestId = id;
        bestOrder = ord;
      }
    }
  }
  return bestId;
}
