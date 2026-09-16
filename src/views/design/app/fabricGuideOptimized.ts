/**
 * 日期：2026-03-21 陈伟华
 * FabricGuide - 优化的对齐线系统
 *
 * 2026-09-17 chenweihua：Phase5——本文件**未接线**（useCanvas 只用 fabricGuide.ts）。
 * 决策 A：保留备查，禁止 new FabricGuideOptimized；热路径已是 LineMap+coordinator。
 * 删除须另批。
 *
 * 性能优化策略：
 * 1. 空间哈希索引 - O(n) → O(k)，k 为临近对象数量
 * 2. 预测对齐点缓存 - 避免每帧重复计算
 * 3. RAF 帧流 - 与渲染帧同步
 * 4. 增量更新 - 只更新变化的部分
 * 5. 批量对象操作 - 减少 DOM/Canvas 操作次数
 *
 * 参考：
 * - tldraw 的 rbush 优化：https://github.com/tldraw/tldraw/pull/3502
 * - Fabric.js setCoords 优化：https://github.com/fabricjs/fabric.js/pull/9793
 * - Grida Canvas 对齐算法：https://app.grida.co/blog/snap-on-canvas
 */

import type { Canvas, Object as FabricObject } from 'fabric';
import { ActiveSelection, Group, Point, StaticCanvas, util } from 'fabric';
import { Disposable } from '@/views/design/utils/lifecycle';
import { check } from '@/views/design/utils/check';
import type { AlignmentPoint } from './SpatialHash';
import { SpatialHash } from './SpatialHash';

type VerticalLineCoords = {
  x: number;
  y1: number;
  y2: number;
};

type HorizontalLineCoords = {
  y: number;
  x1: number;
  x2: number;
};

type IgnoreObjTypes<T = keyof FabricObject> = {
  key: T;
  value: any;
}[];

type ACoordsAppendCenter = NonNullable<FabricObject['aCoords']> & {
  c: Point;
};

type SnapResult = {
  snapX: number | null;
  snapY: number | null;
  guideLines: { type: 'horizontal' | 'vertical'; x1: number; y1: number; x2: number; y2: number }[];
};

const Keys = <T extends object>(obj: T): (keyof T)[] => {
  return Object.keys(obj) as (keyof T)[];
};

export class FabricGuide extends Disposable {
  private canvasEvents: any;

  /** 对齐容差（像素像） */
  private aligningLineMargin = 10;
  private aligningLineWidth = 1;
  private aligningLineColor = '#F68066';

  /** 对齐线数据 */
  private verticalLines: VerticalLineCoords[] = [];
  private horizontalLines: HorizontalLineCoords[] = [];
  private activeObj: FabricObject | undefined;
  private ignoreObjTypes: IgnoreObjTypes = [];
  private pickObjTypes: IgnoreObjTypes = [];

  // ==================== 性能优化：核心组件 ====================

  /** 空间哈希索引 - 用于快速查找临近对象 */
  private spatialHash: SpatialHash;

  /** 对齐点预测计算缓存 - 避免每帧重复计算 */
  private alignmentPointCache: Map<number, AlignmentPoint[]> = new Map();

  /** 缓存版本号 - 用于检测缓存失效 */
  private cacheVersion = 0;
  private currentVersion = 0;

  /** 是否需要重建缓存 */
  private needsCacheRebuild = false;

  /** RAF 帧流控制 */
  private guideRafId: number | null = null;
  private guideNeedsUpdate = false;
  private guidePendingTarget: FabricObject | null = null;
  private guideDirty = false;

  // ==================== 性能优化：计算结果缓存 ====================

  /** 上次计算的吸附结果 - 增量更新用 */
  private lastSnapResult: SnapResult | null = null;

  /** 移动方向 - 用于优化间距计算 */
  private moveDirection: 'horizontal' | 'vertical' | 'both' = 'both';

  /** 位置变化阈值 - 小于此值不更新 */
  private readonly POSITION_THRESHOLD = 0.5;

  /** 上次目标位置 - 用于检测位置变化 */
  private lastTargetPosition: { x: number; y: number } | null = null;

  // ==================== 性能监控 ====================
  private perfStats = {
    lastCalcTime: 0,
    avgCalcTime: 0,
    calcCount: 0
  };

  constructor(private readonly canvas: Canvas) {
    super();

    // 初始化空间哈希（单元大小 100px）
    this.spatialHash = new SpatialHash(100);

    const mouseUp = () => {
      if (this.horizontalLines.length || this.verticalLines.length) {
        this.clearGuideline();
        this.clearStretLine();
      }
    };

    this.canvasEvents = {
      'before:render': this.clearGuideline.bind(this),
      'after:render': this.drawGuideLines.bind(this),
      'object:moving': this.objectMoving.bind(this),
      'object:modified': this.onObjectModified.bind(this),
      'object:added': this.onObjectsChanged.bind(this),
      'object:removed': this.onObjectsChanged.bind(this),
      'mouse:up': mouseUp
    };

    canvas.on(this.canvasEvents as any);

    // 初始化时构建空间索引
    this.scheduleSpatialIndexRebuild();
  }

  // ==================== 性能优化：空间哈希策略 ====================

  /**
   * 延迟重建空间索引（避免频繁调用）
   */
  private scheduleSpatialIndexRebuild(): void {
    if (this.guideRafId !== null) return;

    this.guideRafId = requestAnimationFrame(() => {
      this.guideRafId = null;

      if (this.needsCacheRebuild) {
        this.rebuildSpatialIndex();
        this.needsCacheRebuild = false;
      }
    });
  }

  /**
   * 重建空间索引和对齐点缓存
   */
  private rebuildSpatialIndex(): void {
    const startTime = performance.now();

    // 获取所有可参与对齐的对象
    const objects = this.getEligibleObjects();

    // 批量构建空间哈希
    this.spatialHash.rebuildBatch(objects);

    // 预测对齐点
    this.alignmentPointCache = this.spatialHash.buildAlignmentPointCache();

    this.cacheVersion = ++this.currentVersion;

    const elapsed = performance.now() - startTime;
    if (elapsed > 5) {
      console.log(`[FabricGuide] 重建空间索引: ${objects.length} 个对象 耗时 ${elapsed.toFixed(2)}ms`);
    }
  }

  /**
   * 获取可参与对齐的对象
   */
  private getEligibleObjects(): FabricObject[] {
    const allObjects = this.canvas.getObjects();
    const result: FabricObject[] = [];

    for (const obj of allObjects) {
      if (!this.isEligibleForAlignment(obj)) {
        continue;
      }
      result.push(obj);
    }

    return result;
  }

  /**
   * 检查对象是否可参与对齐
   */
  private isEligibleForAlignment(obj: FabricObject): boolean {
    // 排除不可见对象
    if (!obj.visible) return false;

    // 排除参考线
    if ((obj as any).gridLine) return false;
    if (obj.name?.toLowerCase().includes('reference')) return false;

    // 排除工作区
    if ((obj as any).id === 'WorkSpaceDrawType') return false;

    // 排除锁定对象
    if (!obj.selectable || !obj.evented) return false;

    return true;
  }

  /**
   * 对象变化时标记需要重建索引
   */
  private onObjectsChanged(): void {
    this.needsCacheRebuild = true;
    this.scheduleSpatialIndexRebuild();
  }

  private onObjectModified(): void {
    this.needsCacheRebuild = true;
    this.scheduleSpatialIndexRebuild();
  }

  // ==================== 核心：对齐计算 ====================

  private objectMoving({ target }: any) {
    this.clearStretLine();
    if (check.isCircle(target)) {
      return false;
    }
    const transform = this.canvas._currentTransform;
    if (!transform) return;

    this.activeObj = target;

    // 检测移动方向
    this.updateMoveDirection(target);

    // 使用空间哈希获取临近对象（非全部）
    const nearbyObjects = this.spatialHash.queryNearby(target, 150);

    // 如果缓存过期，重建缓存
    if (this.needsCacheRebuild) {
      this.rebuildSpatialIndex();
    }

    // 增量更新：检查位置变化是否超过阈值
    if (this.shouldSkipUpdate(target)) {
      return;
    }

    // 记录当前位置
    this.lastTargetPosition = { x: target.left || 0, y: target.top || 0 };

    // 标记需要更新
    this.guidePendingTarget = target;
    this.guideNeedsUpdate = true;

    // RAF 帧流调度
    this.scheduleGuideUpdate();
  }

  /**
   * 检测移动方向
   */
  private updateMoveDirection(target: FabricObject) {
    if (!this.lastTargetPosition) {
      this.moveDirection = 'both';
      return;
    }

    const dx = Math.abs((target.left || 0) - this.lastTargetPosition.x);
    const dy = Math.abs((target.top || 0) - this.lastTargetPosition.y);

    if (dx > dy && dx > this.POSITION_THRESHOLD) {
      this.moveDirection = 'horizontal';
    } else if (dy > dx && dy > this.POSITION_THRESHOLD) {
      this.moveDirection = 'vertical';
    } else {
      this.moveDirection = 'both';
    }
  }

  /**
   * 检查是否应跳过更新
   */
  private shouldSkipUpdate(target: FabricObject): boolean {
    if (!this.lastTargetPosition || !this.lastSnapResult) {
      return false;
    }

    const dx = Math.abs((target.left || 0) - this.lastTargetPosition.x);
    const dy = Math.abs((target.top || 0) - this.lastTargetPosition.y);

    // 移动太小，跳过计算
    return dx < this.POSITION_THRESHOLD && dy < this.POSITION_THRESHOLD;
  }

  /**
   * RAF 帧流调度
   */
  private scheduleGuideUpdate() {
    if (this.guideRafId !== null) return;

    this.guideRafId = requestAnimationFrame(() => {
      this.guideRafId = null;

      if (!this.guideNeedsUpdate || !this.guidePendingTarget) return;
      this.guideNeedsUpdate = false;

      const startTime = performance.now();

      // 执行优化的对齐计算
      this.calculateAlignmentsOptimized(this.guidePendingTarget);

      const elapsed = performance.now() - startTime;
      this.updatePerfStats(elapsed);

      this.guideDirty = true;
      this.canvas.requestRenderAll();
    });
  }

  /**
   * 更新性能统计
   */
  private updatePerfStats(elapsed: number): void {
    this.perfStats.calcCount++;
    this.perfStats.lastCalcTime = elapsed;
    this.perfStats.avgCalcTime =
      (this.perfStats.avgCalcTime * (this.perfStats.calcCount - 1) + elapsed) / this.perfStats.calcCount;

    // 每60帧输出一次统计
    if (this.perfStats.calcCount % 60 === 0) {
      console.log(
        `[FabricGuide] 性能: 平均 ${this.perfStats.avgCalcTime.toFixed(2)}ms, ` +
          `空间索引: ${this.spatialHash.getStats().objectCount} 个对象`
      );
    }
  }

  /**
   * 优化的对齐计算 - 使用空间哈希 + 预测对齐缓存
   */
  private calculateAlignmentsOptimized(target: FabricObject): SnapResult {
    const zoom = this.canvas.getZoom();
    const threshold = this.aligningLineMargin / zoom;

    // 使用空间哈希获取临近对象
    const nearby = this.spatialHash.queryNearby(target, threshold + 100);
    const targetBounds = target.getBoundingRect();

    const snapXPoints: Map<number, { distance: number; point: AlignmentPoint }> = new Map();
    const snapYPoints: Map<number, { distance: number; point: AlignmentPoint }> = new Map();
    const guideLines: SnapResult['guideLines'] = [];

    // 遍历临近对象（非全部）
    for (const obj of nearby) {
      if (obj === target) continue;

      const points = this.alignmentPointCache.get((obj as any).id);
      if (!points) continue;

      for (const point of points) {
        // 水平对齐（A 轴相同）- 只在垂直移动或双向移动时计算
        if (this.moveDirection === 'vertical' || this.moveDirection === 'both') {
          const yDiff = Math.abs(point.y - targetBounds.top);
          if (yDiff < threshold) {
            const snapY = point.y - (targetBounds.top - (target.top || 0));
            if (!snapYPoints.has(snapY) || yDiff < snapYPoints.get(snapY)!.distance) {
              snapYPoints.set(snapY, { distance: yDiff, point });
            }

            // 添加对齐线
            guideLines.push({
              type: 'horizontal',
              x1: Math.min(point.x, targetBounds.left),
              y1: point.y,
              x2: Math.max(point.x, targetBounds.right),
              y2: point.y
            });
          }
        }

        // 垂直对齐（X 轴相同）- 只在水平移动或双向移动时计算
        if (this.moveDirection === 'horizontal' || this.moveDirection === 'both') {
          const xDiff = Math.abs(point.x - targetBounds.left);
          if (xDiff < threshold) {
            const snapX = point.x - (targetBounds.left - (target.left || 0));
            if (!snapXPoints.has(snapX) || xDiff < snapXPoints.get(snapX)!.distance) {
              snapXPoints.set(snapX, { distance: xDiff, point });
            }

            // 添加对齐线
            guideLines.push({
              type: 'vertical',
              x1: point.x,
              y1: Math.min(point.y, targetBounds.top),
              x2: point.x,
              y2: Math.max(point.y, targetBounds.bottom)
            });
          }
        }
      }
    }

    // 计算吸附位置
    let snapX: number | null = null;
    let snapY: number | null = null;

    if (snapXPoints.size > 0) {
      const nearest = Array.from(snapXPoints.entries()).sort(
        (a, b) => Math.abs(a[0] - (target.left || 0)) - Math.abs(b[0] - (target.left || 0))
      );
      snapX = nearest[0][0];
    }

    if (snapYPoints.size > 0) {
      const nearest = Array.from(snapYPoints.entries()).sort(
        (a, b) => Math.abs(a[0] - (target.top || 0)) - Math.abs(b[0] - (target.top || 0))
      );
      snapY = nearest[0][0];
    }

    // 应用吸附
    if (snapX !== null || snapY !== null) {
      target.set({
        left: snapX !== null ? snapX : target.left,
        top: snapY !== null ? snapY : target.top
      });
      target.setCoords();
    }

    // 缓存结果
    this.lastSnapResult = { snapX, snapY, guideLines };

    // 更新对齐线数据（用于绘制）
    this.updateGuideLines(guideLines);

    return this.lastSnapResult;
  }

  /**
   * 更新对齐线数据
   */
  private updateGuideLines(guideLines: SnapResult['guideLines']): void {
    this.verticalLines = [];
    this.horizontalLines = [];

    for (const line of guideLines) {
      if (line.type === 'vertical') {
        this.verticalLines.push({
          x: line.x1,
          y1: line.y1,
          y2: line.y2
        });
      } else {
        this.horizontalLines.push({
          y: line.y1,
          x1: line.x1,
          x2: line.x2
        });
      }
    }
  }

  private clearStretLine() {
    this.verticalLines.length = 0;
    this.horizontalLines.length = 0;
  }

  // ==================== 原有实现（保留用于复杂场景） ====================

  private getObjDraggingObjCoords(activeObject: FabricObject): ACoordsAppendCenter {
    const coords = this.getCoords(activeObject);
    const centerPoint = this.calcCenterPointByACoords(coords).subtract(activeObject.getCenterPoint());
    const newCoords = Keys(coords).map(key => coords[key].subtract(centerPoint));
    return {
      tl: newCoords[0],
      tr: newCoords[1],
      br: newCoords[2],
      bl: newCoords[3],
      c: activeObject.getCenterPoint()
    };
  }

  private getObjMaxWidthHeightByCoords(coords: ACoordsAppendCenter) {
    const { c, tl, tr } = coords;
    const objHeight = Math.max(Math.abs(c.y - tl.y), Math.abs(c.y - tr.y)) * 2;
    const objWidth = Math.max(Math.abs(c.x - tl.x), Math.abs(c.x - tr.x)) * 2;
    return { objHeight, objWidth };
  }

  private omitCoords(objCoords: ACoordsAppendCenter, type: 'vertical' | 'horizontal') {
    const newCoords = objCoords;
    const axis = type === 'vertical' ? 'x' : 'y';
    Keys(objCoords).forEach(key => {
      if (objCoords[key][axis] < newCoords.tl[axis]) {
        newCoords[key] = objCoords[key];
      }
      if (objCoords[key][axis] > newCoords.tl[axis]) {
        newCoords[key] = objCoords[key];
      }
    });
    return newCoords;
  }

  private isInRange(value1: number, value2: number) {
    return Math.abs(Math.round(value1) - Math.round(value2)) <= this.aligningLineMargin / this.canvas.getZoom();
  }

  private getCoords(obj: FabricObject) {
    const [tl, tr, br, bl] = obj.getCoords();
    return { tl, tr, br, bl };
  }

  private calcCenterPointByACoords(coords: NonNullable<FabricObject['aCoords']>): Point {
    return new Point((coords.tl.x + coords.br.x) / 2, (coords.tl.y + coords.br.y) / 2);
  }

  private traversAllObjects(activeObject: FabricObject, canvasObjects: FabricObject[]) {
    const objCoordsByMovingDistance = this.getObjDraggingObjCoords(activeObject);
    const snapXPoints: Set<number> = new Set();
    const snapYPoints: Set<number> = new Set();

    for (let i = canvasObjects.length; i--;) {
      const objCoords = {
        ...this.getCoords(canvasObjects[i]),
        c: canvasObjects[i].getCenterPoint()
      } as ACoordsAppendCenter;
      const { objHeight, objWidth } = this.getObjMaxWidthHeightByCoords(objCoords);
      Keys(objCoordsByMovingDistance).forEach(activeObjPoint => {
        const newCoords = canvasObjects[i].angle !== 0 ? this.omitCoords(objCoords, 'horizontal') : objCoords;

        function calcHorizontalLineCoords(objPoint: keyof ACoordsAppendCenter, activeObjCoords: ACoordsAppendCenter) {
          let x1: number;
          let x2: number;
          if (objPoint === 'c') {
            x1 = Math.min(objCoords.c.x - objWidth / 2, activeObjCoords[activeObjPoint].x);
            x2 = Math.max(objCoords.c.x + objWidth / 2, activeObjCoords[activeObjPoint].x);
          } else {
            x1 = Math.min(objCoords[objPoint].x, activeObjCoords[activeObjPoint].x);
            x2 = Math.max(objCoords[objPoint].x, activeObjCoords[activeObjPoint].x);
          }
          return { x1, x2 };
        }

        Keys(newCoords).forEach(objPoint => {
          if (this.isInRange(objCoordsByMovingDistance[activeObjPoint].y, objCoords[objPoint].y)) {
            const y = objCoords[objPoint].y;

            const offset = objCoordsByMovingDistance[activeObjPoint].y - y;
            snapYPoints.add(objCoordsByMovingDistance.c.y - offset);

            const aCoords = this.getCoords(activeObject);
            const { x1, x2 } = calcHorizontalLineCoords(objPoint, {
              ...aCoords,
              c: this.calcCenterPointByACoords(aCoords)
            } as ACoordsAppendCenter);
            this.horizontalLines.push({ y, x1, x2 });
          }
        });
      });

      Keys(objCoordsByMovingDistance).forEach(activeObjPoint => {
        const newCoords = canvasObjects[i].angle !== 0 ? this.omitCoords(objCoords, 'vertical') : objCoords;

        function calcVerticalLineCoords(objPoint: keyof ACoordsAppendCenter, activeObjCoords: ACoordsAppendCenter) {
          let y1: number;
          let y2: number;
          if (objPoint === 'c') {
            y1 = Math.min(newCoords.c.y - objHeight / 2, activeObjCoords[activeObjPoint].y);
            y2 = Math.max(newCoords.c.y + objHeight / 2, activeObjCoords[activeObjPoint].y);
          } else {
            y1 = Math.min(objCoords[objPoint].y, activeObjCoords[activeObjPoint].y);
            y2 = Math.max(objCoords[objPoint].y, activeObjCoords[activeObjPoint].y);
          }
          return { y1, y2 };
        }

        Keys(newCoords).forEach(objPoint => {
          if (this.isInRange(objCoordsByMovingDistance[activeObjPoint].x, objCoords[objPoint].x)) {
            const x = objCoords[objPoint].x;

            const offset = objCoordsByMovingDistance[activeObjPoint].x - x;
            snapXPoints.add(objCoordsByMovingDistance.c.x - offset);

            const aCoords = this.getCoords(activeObject);
            const { y1, y2 } = calcVerticalLineCoords(objPoint, {
              ...aCoords,
              c: this.calcCenterPointByACoords(aCoords)
            } as ACoordsAppendCenter);
            this.verticalLines.push({ x, y1, y2 });
          }
        });
      });
    }

    this.snap({
      activeObject,
      draggingObjCoords: objCoordsByMovingDistance,
      snapXPoints,
      snapYPoints
    });
  }

  private snap({
    activeObject,
    draggingObjCoords,
    snapXPoints,
    snapYPoints
  }: {
    activeObject: FabricObject;
    draggingObjCoords: ACoordsAppendCenter;
    snapXPoints: Set<number>;
    snapYPoints: Set<number>;
  }) {
    if (snapXPoints.size === 0 && snapYPoints.size === 0) return;

    const sortPoints = (list: Set<number>, originPoint: number): number => {
      if (list.size === 0) {
        return originPoint;
      }

      const sortedList = [...list].sort((a, b) => Math.abs(originPoint - a) - Math.abs(originPoint - b));

      return sortedList[0];
    };

    activeObject.setXY(
      new Point(sortPoints(snapXPoints, draggingObjCoords.c.x), sortPoints(snapYPoints, draggingObjCoords.c.y)),
      'center',
      'center'
    );
  }

  // ==================== 绘制 ====================

  private drawSign(x: number, y: number) {
    const ctx = this.canvas.getTopContext();

    ctx.strokeStyle = this.aligningLineColor;
    ctx.beginPath();

    const size = 3;
    ctx.moveTo(x - size, y - size);
    ctx.lineTo(x + size, y + size);
    ctx.moveTo(x + size, y - size);
    ctx.lineTo(x - size, y + size);
    ctx.stroke();
  }

  private drawLine(x1: number, y1: number, x2: number, y2: number) {
    const ctx = this.canvas.getTopContext();
    const point1 = util.transformPoint(new Point(x1, y1), this.canvas.viewportTransform);
    const point2 = util.transformPoint(new Point(x2, y2), this.canvas.viewportTransform);

    ctx.save();
    ctx.lineWidth = this.aligningLineWidth;
    ctx.strokeStyle = this.aligningLineColor;
    ctx.beginPath();

    ctx.moveTo(point1.x, point1.y);
    ctx.lineTo(point2.x, point2.y);

    ctx.stroke();

    this.drawSign(point1.x, point1.y);
    this.drawSign(point2.x, point2.y);

    ctx.restore();

    this.guideDirty = true;
  }

  private drawVerticalLine(coords: VerticalLineCoords, movingCoords: ACoordsAppendCenter) {
    if (!Object.values(movingCoords).some(coord => Math.abs(coord.x - coords.x) < 0.0001)) return;
    this.drawLine(coords.x, Math.min(coords.y1, coords.y2), coords.x, Math.max(coords.y1, coords.y2));
  }

  private drawHorizontalLine(coords: HorizontalLineCoords, movingCoords: ACoordsAppendCenter) {
    if (!Object.values(movingCoords).some(coord => Math.abs(coord.y - coords.y) < 0.0001)) return;
    this.drawLine(Math.min(coords.x1, coords.x2), coords.y, Math.max(coords.x1, coords.x2), coords.y);
  }

  private drawGuideLines(e: any) {
    if (!e.ctx || (!this.verticalLines.length && !this.horizontalLines.length) || !this.activeObj) {
      return;
    }

    const movingCoords = this.getObjDraggingObjCoords(this.activeObj);

    for (let i = this.verticalLines.length; i--;) {
      this.drawVerticalLine(this.verticalLines[i], movingCoords);
    }
    for (let i = this.horizontalLines.length; i--;) {
      this.drawHorizontalLine(this.horizontalLines[i], movingCoords);
    }
  }

  private clearGuideline() {
    if (!this.guideDirty) return;
    this.guideDirty = false;
    this.canvas.clearContext(this.canvas.getTopContext());
  }

  public dispose(): void {
    super.dispose();
    this.canvas.off(this.canvasEvents);
    if (this.guideRafId !== null) {
      cancelAnimationFrame(this.guideRafId);
    }
  }
}
