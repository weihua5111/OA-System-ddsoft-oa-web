/**
 * 2026-09-17 chenweihua：静物几何缓存（学 Fabric aligning_guidelines cacheMap）。
 * 意图：拖拽中静物 transform 不变时复用 getCoords，避免每帧重复算。
 */
import type { Object as FabricObject } from 'fabric';
import type { Point } from 'fabric';

export type CachedCorners = {
  tl: Point;
  tr: Point;
  br: Point;
  bl: Point;
};

export class GeomCache {
  private map = new Map<object, { key: string; corners: CachedCorners; center: Point }>();

  clear() {
    this.map.clear();
  }

  /**
   * 取对象四角与中心；key 变化才重算。
   * key：矩阵摘要 + 宽高（与官方扩展思路一致，足够判静物是否变）。
   */
  get(obj: FabricObject): { corners: CachedCorners; center: Point } {
    const key = this.makeKey(obj);
    const hit = this.map.get(obj);
    if (hit && hit.key === key) return hit;

    const [tl, tr, br, bl] = obj.getCoords();
    const corners: CachedCorners = { tl, tr, br, bl };
    const center = obj.getCenterPoint();
    const entry = { key, corners, center };
    this.map.set(obj, entry);
    return entry;
  }

  private makeKey(obj: FabricObject): string {
    const m = obj.calcTransformMatrix();
    // 2026-09-17 chenweihua：只拼数值，避免 JSON 开销
    return `${m[0]},${m[1]},${m[2]},${m[3]},${m[4]},${m[5]},${obj.width},${obj.height}`;
  }
}
