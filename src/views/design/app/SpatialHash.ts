/**
 * SpatialHash - 空间哈希索引
 * 日期：2026-03-21 徐志雄
 * 原理：将画布分割成固定大小的网格单元，对象按其边框范围存入对应网格单元
 * 查询时只需检查目标对象所在的单元及其相邻单元，而非遍历所有对象
 *
 * 性能提升：O(n) → O(k)，k 为邻近对象数量（通常远小于 n）
 *
 * 参考自 tldraw 的 rbush 优化方案
 * @see https://github.com/tldraw/tldraw/pull/3502
 */
import type { FabricObject } from 'fabric';

export interface AlignmentPoint {
  x: number;
  y: number;
  type: 'corner' | 'edge' | 'center';
}

export class SpatialHash {
  /** 网格单元大小（像素），建议 50-100 */
  private cellSize: number;

  /** key: "x,y" → 包含的对象集合 */
  private cells: Map<string, Set<FabricObject>> = new Map();

  /** key: 对象 id → 该对象所在的单元钥匙集合 */
  private objectCells: Map<number, Set<string>> = new Map();

  /** 对象计数 */
  private _objectCount = 0;

  /** 是否启用调试日志 */
  private debug = false;

  constructor(cellSize: number = 100) {
    this.cellSize = cellSize;
  }

  /**
   * 生成单元钥匙
   */
  private getCellKey(x: number, y: number): string {
    return `${x},${y}`;
  }

  /**
   * 获取对象所在的单元钥匙列表
   */
  private getCellsForObject(obj: FabricObject): string[] {
    const rect = obj.getBoundingRect();
    const keys: string[] = [];

    const minX = Math.floor(rect.left / this.cellSize);
    const maxX = Math.floor((rect.left + rect.width) / this.cellSize);
    const minY = Math.floor(rect.top / this.cellSize);
    const maxY = Math.floor((rect.top + rect.height) / this.cellSize);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        keys.push(this.getCellKey(x, y));
      }
    }
    return keys;
  }

  /**
   * 获取对象唯一标识
   */
  private getObjectId(obj: FabricObject): number {
    return (obj as any).id || obj.toString().charCodeAt(0) || Math.random();
  }

  /**
   * 插入对象到空间
   */
  insert(obj: FabricObject): void {
    const keys = this.getCellsForObject(obj);
    const objId = this.getObjectId(obj);

    for (const key of keys) {
      if (!this.cells.has(key)) {
        this.cells.set(key, new Set());
      }
      this.cells.get(key)!.add(obj);
    }
    this.objectCells.set(objId, new Set(keys));
    this._objectCount++;

    if (this.debug) {
      console.log(`[SpatialHash] insert: ${objId}, cells: ${keys.length}`);
    }
  }

  /**
   * 从空间中移除对象
   */
  remove(obj: FabricObject): void {
    const objId = this.getObjectId(obj);
    const keys = this.objectCells.get(objId);

    if (keys) {
      for (const key of keys) {
        const cell = this.cells.get(key);
        if (cell) {
          cell.delete(obj);
          if (cell.size === 0) {
            this.cells.delete(key);
          }
        }
      }
      this.objectCells.delete(objId);
      this._objectCount--;
    }
  }

  /**
   * 更新对象位置（先移除再插入）
   */
  update(obj: FabricObject): void {
    this.remove(obj);
    this.insert(obj);
  }

  /**
   * 查询矩形区域内的所有对象
   * @param x 矩形左边距
   * @param y 矩形上边距
   * @param width 矩形宽度
   * @param height 矩形高度
   */
  queryRect(x: number, y: number, width: number, height: number): FabricObject[] {
    const result = new Set<FabricObject>();

    const minX = Math.floor(x / this.cellSize);
    const maxX = Math.floor((x + width) / this.cellSize);
    const minY = Math.floor(y / this.cellSize);
    const maxY = Math.floor((y + height) / this.cellSize);

    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const cell = this.cells.get(this.getCellKey(cx, cy));
        if (cell) {
          for (const obj of cell) {
            result.add(obj);
          }
        }
      }
    }

    if (this.debug) {
      console.log(`[SpatialHash] queryRect: (${x},${y},${width},${height}) → ${result.size} objects`);
    }

    return Array.from(result);
  }

  /**
   * 查询对象附近的所有对象
   * @param obj 目标对象
   * @param margin 扩展距离（像素）
   */
  queryNearby(obj: FabricObject, margin: number = 50): FabricObject[] {
    const rect = obj.getBoundingRect();
    return this.queryRect(
      rect.left - margin,
      rect.top - margin,
      rect.width + margin * 2,
      rect.height + margin * 2
    ).filter(o => o !== obj);
  }

  /**
   * 查询对齐值接近的目标对象
   * @param x X坐标
   * @param y Y坐标
   * @param threshold 距离阈值
   */
  queryNearPoint(x: number, y: number, threshold: number = 50): FabricObject[] {
    return this.queryRect(x - threshold, y - threshold, threshold * 2, threshold * 2);
  }

  /**
   * 清空索引
   */
  clear(): void {
    this.cells.clear();
    this.objectCells.clear();
    this._objectCount = 0;
  }

  /**
   * 重建整个索引
   */
  rebuild(objects: FabricObject[]): void {
    this.clear();
    for (const obj of objects) {
      this.insert(obj);
    }
  }

  /**
   * 批量更新对象
   */
  rebuildBatch(objects: FabricObject[]): void {
    const newCells = new Map<string, Set<FabricObject>>();
    const newObjectCells = new Map<number, Set<string>>();
    let count = 0;

    for (const obj of objects) {
      const keys = this.getCellsForObject(obj);
      const objId = this.getObjectId(obj);
      newObjectCells.set(objId, new Set(keys));

      for (const key of keys) {
        if (!newCells.has(key)) {
          newCells.set(key, new Set());
        }
        newCells.get(key)!.add(obj);
      }
      count++;
    }

    this.cells = newCells;
    this.objectCells = newObjectCells;
    this._objectCount = count;
  }

  /**
   * 预估所有对象的对齐点
   * 用于快速查找对齐点
   */
  buildAlignmentPointCache(): Map<number, AlignmentPoint[]> {
    const cache = new Map<number, AlignmentPoint[]>();

    for (const [objId, keys] of this.objectCells) {
      // 从 keys 获取对象（需要遍历）
      for (const key of keys) {
        const cell = this.cells.get(key);
        if (cell) {
          for (const obj of cell) {
            const id = this.getObjectId(obj);
            if (!cache.has(id)) {
              const rect = obj.getBoundingRect();
              const points: AlignmentPoint[] = [];

              // 四个角点
              points.push({ x: rect.left, y: rect.top, type: 'corner' });
              points.push({ x: rect.right, y: rect.top, type: 'corner' });
              points.push({ x: rect.left, y: rect.bottom, type: 'corner' });
              points.push({ x: rect.right, y: rect.bottom, type: 'corner' });

              // 四条边中点
              points.push({ x: rect.left + rect.width / 2, y: rect.top, type: 'edge' });
              points.push({ x: rect.left + rect.width / 2, y: rect.bottom, type: 'edge' });
              points.push({ x: rect.left, y: rect.top + rect.height / 2, type: 'edge' });
              points.push({ x: rect.right, y: rect.top + rect.height / 2, type: 'edge' });

              // 中心点
              points.push({
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
                type: 'center'
              });

              cache.set(id, points);
            }
          }
        }
      }
    }

    return cache;
  }

  /**
   * 获取统计信息
   */
  getStats(): { cellCount: number; objectCount: number } {
    return {
      cellCount: this.cells.size,
      objectCount: this._objectCount
    };
  }
}
