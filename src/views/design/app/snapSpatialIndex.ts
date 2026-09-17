/**
 * 2026-09-17 chenweihua：吸附静物空间索引（rbush）。
 * 意图：拖中近邻查询 O(log n + k)，替代全表扫；拖开始 bulkLoad，松手清空。
 */
import type { FabricObject } from 'fabric';
import RBush from 'rbush';
import { SNAP_QUERY_MARGIN } from '@/views/design/app/snapPolicy';

export type SnapAabb = { left: number; top: number; width: number; height: number };

export type SnapIndexItem = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  obj: FabricObject;
  rect: SnapAabb;
};

export class SnapSpatialIndex {
  private tree = new RBush<SnapIndexItem>();
  private count = 0;

  clear() {
    this.tree.clear();
    this.count = 0;
  }

  /** 拖开始：静物 AABB 一次性 bulk 入树 */
  load(items: { obj: FabricObject; rect: SnapAabb }[]) {
    this.tree.clear();
    this.count = 0;
    if (!items.length) return;
    const nodes: SnapIndexItem[] = Array.from({ length: items.length });
    for (let i = 0; i < items.length; i++) {
      const { obj, rect } = items[i];
      const w = rect.width ?? 0;
      const h = rect.height ?? 0;
      nodes[i] = {
        minX: rect.left,
        minY: rect.top,
        maxX: rect.left + w,
        maxY: rect.top + h,
        obj,
        rect
      };
    }
    this.tree.load(nodes);
    this.count = nodes.length;
  }

  /**
   * 活动 AABB 外扩 margin 内的静物。
   * 树空时返回 null，调用方回退全表缓存。
   */
  searchNear(
    aLeft: number,
    aTop: number,
    aRight: number,
    aBottom: number,
    margin: number = SNAP_QUERY_MARGIN
  ): SnapIndexItem[] | null {
    if (this.count === 0) return null;
    return this.tree.search({
      minX: aLeft - margin,
      minY: aTop - margin,
      maxX: aRight + margin,
      maxY: aBottom + margin
    });
  }
}
