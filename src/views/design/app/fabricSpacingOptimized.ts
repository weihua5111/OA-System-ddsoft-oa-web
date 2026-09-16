/**
 * FabricSpacingOptimized - 优化的间距计算系统
 * 日期：2026-03-21 陈伟华
 *
 * 2026-09-17 chenweihua：Phase5——本文件**未接线**（useCanvas 只用 fabricSpacing.ts）。
 * 决策 A：保留备查，禁止 new FabricSpacingOptimized；同距增量已在主文件落地。
 * 删除须另批。
 *
 * 性能优化策略：
 * 1. 空间哈希索引 - O(n) → O(k)，k 为临近对象数量
 * 2. 方向感知计算 - 只计算移动方向上的间距
 * 3. 增量更新 - 缓存上一次计算结果
 * 4. 批量操作 - 减少 DOM/Canvas 操作
 * 5. RAF 帧流 - 与渲染帧同步
 *
 * 参考：
 * - Grida Canvas 间距检测算法：https://app.grida.co/blog/snap-on-canvas
 * - Figma 对齐间距差异设计
 */

import type { Canvas, Object as FabricObject } from 'fabric';
import { Point, util } from 'fabric';
import { Disposable } from '@/views/design/utils/lifecycle';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { SpatialHash } from './SpatialHash';

// ==================== 类型定义 ====================

type SpacingInfo = {
  distance: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isHorizontal: boolean;
  obj1: FabricObject;
  obj2: FabricObject;
  isEqualDistance?: boolean;
  gapRect?: { left: number; top: number; width: number; height: number };
};

type SizeAlignmentInfo = {
  type: 'height' | 'width';
  value: number;
  targetObj: FabricObject;
  alignObj: FabricObject;
  line: { x1: number; y1: number; x2: number; y2: number };
};

type HeightAlignmentInfo = {
  obj1: FabricObject;
  obj2: FabricObject;
  height: number;
  rect1: any;
  rect2: any;
};

type EdgeAlignmentInfo = {
  orientation: 'horizontal' | 'vertical';
  coord: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  targetObj: FabricObject;
  alignObj: FabricObject;
  isSnapped: boolean;
};

type WorkSpaceAlignmentInfo = {
  orientation: 'horizontal' | 'vertical';
  distance: number;
  coord: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  edgeType: 'left' | 'right' | 'top' | 'bottom';
  targetEdge: 'workSpaceLeft' | 'workSpaceRight' | 'workSpaceTop' | 'workSpaceBottom';
};

export class FabricSpacingOptimized extends Disposable {
  // ==================== 核心数据 ====================
  private canvasEvents: any;
  private spacings: SpacingInfo[] = [];
  private sizeAlignments: SizeAlignmentInfo[] = [];
  private heightAlignments: HeightAlignmentInfo[] = [];
  private edgeAlignments: EdgeAlignmentInfo[] = [];
  private workSpaceAlignments: WorkSpaceAlignmentInfo[] = [];

  private _enabled = true;

  // ==================== 性能优化：空间哈希 ====================
  private spatialHash: SpatialHash;
  private needsCacheRebuild = false;

  // ==================== 性能优化：颜色系统 ====================
  private activeSpacingColors = [
    '#2196F3',
    '#4CAF50',
    '#FF9800',
    '#9C27B0',
    '#00BCD4',
    '#E91E63',
    '#795548',
    '#607D8B'
  ];
  private equalSpacingColors = [
    { color: '#E53935', bg: 'rgba(229, 57, 53, 0.25)' },
    { color: '#1E88E5', bg: 'rgba(30, 136, 229, 0.25)' },
    { color: '#43A047', bg: 'rgba(67, 160, 71, 0.25)' },
    { color: '#FB8C00', bg: 'rgba(251, 140, 0, 0.25)' },
    { color: '#8E24AA', bg: 'rgba(142, 36, 170, 0.25)' }
  ];
  private normalColor = '#999999';
  private alignedColor = '#4CAF50';

  // ==================== 性能优化：容差和阈值 ====================
  private snapTolerance = 1;
  private sizeSnapTolerance = 3;
  private stabilityThreshold = 100;
  private maxSpacingsToShow = 3;

  // ==================== 性能优化：RAF 和节流 ====================
  private rafId: number | null = null;
  private needsUpdate = false;
  private clearTimer: number | null = null;
  private lastRenderTime = 0;
  private renderThrottle = 66;

  // ==================== 性能优化：缓存 ====================
  private cachedTargetObjects: { rect: any; obj: FabricObject }[] | null = null;
  private isRendering = false;
  private _pendingRender = false;
  private _spacingDirty = false;

  // ==================== 性能优化：移动方向感知 ====================
  private moveDirection: 'horizontal' | 'vertical' | 'both' = 'both';
  private lastTargetPosition: { x: number; y: number } | null = null;
  private readonly POSITION_THRESHOLD = 0.5;

  // ==================== 性能优化：上次计算结果缓存 ====================
  private lastSpacingResult: SpacingInfo[] | null = null;
  private lastSpacingHash: string | null = null;

  // ==================== 性能监控 ====================
  private perfStats = {
    lastCalcTime: 0,
    avgCalcTime: 0,
    calcCount: 0,
    objectCount: 0
  };

  constructor(private readonly canvas: Canvas) {
    super();

    // 初始化空间哈希（单元大小 100px）
    this.spatialHash = new SpatialHash(100);

    this.canvasEvents = {
      'before:render': this._clearSpacingLayer.bind(this),
      'after:render': this.render.bind(this),
      'object:moving': this.onObjectMoving.bind(this),
      'object:scaling': this.onObjectScaling.bind(this),
      'object:modified': this.onObjectModified.bind(this),
      'mouse:up': this.onMouseUp.bind(this),
      'selection:updated': this.onSelectionChange.bind(this),
      'selection:created': this.onSelectionChange.bind(this)
    };

    canvas.on(this.canvasEvents as any);

    this.setupKeyboardListener();
  }

  // ==================== 事件处理 ====================

  private onObjectMoving(e: any) {
    this.lastTargetEvent = e;
    this.needsUpdate = true;
    const activeObj = e.target;
    this.activeObject = activeObj;

    // 检测移动方向
    this.updateMoveDirection(activeObj);

    // 边缘对齐同步执行
    this.ensureScaleCache(activeObj);
    if (this.cachedTargetObjects && this.cachedTargetObjects.length > 0) {
      this.calculateEdgeAlignmentDuringMove(activeObj, false);
      this.refreshEdgeAlignmentLineGeometry(activeObj);
      this._pendingRender = true;
    }

    // 记录稳定位置
    const currentLeft = activeObj.left || 0;
    const currentTop = activeObj.top || 0;

    if (
      this.stablePosition &&
      Math.abs(currentLeft - this.stablePosition.left) < 2 &&
      Math.abs(currentTop - this.stablePosition.top) < 2
    ) {
      this.lastStableTime = Date.now();
    } else {
      this.stablePosition = { left: currentLeft, top: currentTop };
      this.lastStableTime = Date.now();
    }

    // RAF 帧流计算
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(() => {
        if (this.needsUpdate && this.activeObject) {
          const startTime = performance.now();
          this.calculate(e);
          this.updatePerfStats(performance.now() - startTime);
          this.needsUpdate = false;
        }
        this.rafId = null;
      });
    }

    // 帧流的吸收检测
    this.throttledSnappingCheck(e.target);
  }

  private onObjectScaling(e: any) {
    if (!this.enabled) return;
    const activeObj = e.target;
    this.activeObject = activeObj;

    this.ensureScaleCache(activeObj);
    if (this.cachedTargetObjects && this.cachedTargetObjects.length > 0) {
      this.edgeAlignments = [];
      const activeRect = activeObj.getBoundingRect();
      this.calculateEdgeAlignments(activeObj, activeRect, e.transform?.corner);
      this.refreshEdgeAlignmentLineGeometry(activeObj);
      this.spacings = [];
      this.sizeAlignments = [];
      this.heightAlignments = [];
      this.workSpaceAlignments = [];
      this._pendingRender = true;
    }
  }

  private onObjectModified(e: any) {
    this._dragStartInfo = null;
    this.cachedTargetObjects = null;
    this.activeObject = e.target;
    this.calculate(e);
    this.delayedClear();
  }

  private onMouseUp() {
    this.delayedClear();
  }

  private delayedClear() {
    if (this.clearTimer !== null) {
      clearTimeout(this.clearTimer);
    }
    this.clearTimer = window.setTimeout(() => {
      this.clear();
      this.clearTimer = null;
    }, 800);
  }

  private onSelectionChange() {
    this.cachedTargetObjects = null;
    this.clear();
  }

  // ==================== 性能优化：空间哈希策略 ====================

  private scheduleSpatialIndexRebuild(): void {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      if (this.needsCacheRebuild) {
        this.rebuildSpatialIndex();
        this.needsCacheRebuild = false;
      }
      this.rafId = null;
    });
  }

  private rebuildSpatialIndex(): void {
    const objects = this.canvas
      .getObjects()
      .filter(
        obj =>
          obj.visible &&
          !obj.name?.toLowerCase().includes('reference') &&
          !(obj as any).gridLine &&
          (obj as any).id !== WorkSpaceDrawType
      );
    this.spatialHash.rebuildBatch(objects);
    this.perfStats.objectCount = objects.length;
  }

  // ==================== 性能优化：方向感知计算 ====================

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

  // ==================== 性能优化：间距计算 ====================

  private calculate(e: any) {
    if (!this.enabled) return;

    this.spacings = [];
    this.sizeAlignments = [];
    if (!this.skipEdgeAlignments) this.edgeAlignments = [];

    const activeObj = e.target;
    if (!activeObj) return;

    // 确保缓存
    this.ensureScaleCache(activeObj);
    if (!this.cachedTargetObjects) return;

    const activeRect = activeObj.getBoundingRect();
    const activeWidth = Math.round(activeRect.width);
    const activeHeight = Math.round(activeRect.height);

    // 优化的间距计算：只计算移动方向上的间距
    const spacingHash = this.computeSpacingHash(activeObj, activeRect);
    if (spacingHash === this.lastSpacingHash && this.lastSpacingResult) {
      this.spacings = this.lastSpacingResult;
      this.drawOptimized();
      return;
    }

    // 使用空间哈希获取临近对象
    const nearbyObjects = this.spatialHash.queryNearby(activeObj, 200);
    const nearbySet = new Set(nearbyObjects);
    nearbySet.add(activeObj);

    // 水平和垂直间距分别计算
    if (this.moveDirection === 'horizontal' || this.moveDirection === 'both') {
      const horizontalSpacings = this.calculateHorizontalSpacings(activeObj, activeRect, nearbyObjects);
      this.spacings.push(...horizontalSpacings);
    }

    if (this.moveDirection === 'vertical' || this.moveDirection === 'both') {
      const verticalSpacings = this.calculateVerticalSpacings(activeObj, activeRect, nearbyObjects);
      this.spacings.push(...verticalSpacings);
    }

    // 检测相同间距
    this.findEqualSpacings();

    // 缓存结果
    this.lastSpacingHash = spacingHash;
    this.lastSpacingResult = [...this.spacings];

    this.drawOptimized();
  }

  private computeSpacingHash(obj: FabricObject, rect: any): string {
    return `${(obj as any).id}_${Math.round(rect.left)}_${Math.round(rect.top)}_${this.moveDirection}`;
  }

  private calculateHorizontalSpacings(
    activeObj: FabricObject,
    activeRect: any,
    nearbyObjects: FabricObject[]
  ): SpacingInfo[] {
    const result: SpacingInfo[] = [];

    for (const obj of nearbyObjects) {
      if (obj === activeObj) continue;

      const rect = obj.getBoundingRect();

      // 水平间距：对象在活动对象左边或右边
      if (rect.right < activeRect.left) {
        const distance = activeRect.left - rect.right;
        result.push({
          distance,
          x1: rect.right,
          y1: Math.max(rect.top, activeRect.top),
          x2: activeRect.left,
          y2: Math.min(rect.bottom, activeRect.bottom),
          isHorizontal: true,
          obj1: activeObj,
          obj2: obj
        });
      } else if (rect.left > activeRect.right) {
        const distance = rect.left - activeRect.right;
        result.push({
          distance,
          x1: activeRect.right,
          y1: Math.max(activeRect.top, rect.top),
          x2: rect.left,
          y2: Math.min(activeRect.bottom, rect.bottom),
          isHorizontal: true,
          obj1: activeObj,
          obj2: obj
        });
      }
    }

    return result;
  }

  private calculateVerticalSpacings(
    activeObj: FabricObject,
    activeRect: any,
    nearbyObjects: FabricObject[]
  ): SpacingInfo[] {
    const result: SpacingInfo[] = [];

    for (const obj of nearbyObjects) {
      if (obj === activeObj) continue;

      const rect = obj.getBoundingRect();

      // 垂直间距：对象在活动对象上边或下边
      if (rect.bottom < activeRect.top) {
        const distance = activeRect.top - rect.bottom;
        result.push({
          distance,
          x1: Math.max(rect.left, activeRect.left),
          y1: rect.bottom,
          x2: Math.min(rect.right, activeRect.right),
          y2: activeRect.top,
          isHorizontal: false,
          obj1: activeObj,
          obj2: obj
        });
      } else if (rect.top > activeRect.bottom) {
        const distance = rect.top - activeRect.bottom;
        result.push({
          distance,
          x1: Math.max(activeRect.left, rect.left),
          y1: activeRect.bottom,
          x2: Math.min(activeRect.right, rect.right),
          y2: rect.top,
          isHorizontal: false,
          obj1: activeObj,
          obj2: obj
        });
      }
    }

    return result;
  }

  // ==================== 性能优化：相同间距检测 ====================

  private findEqualSpacings() {
    const horizontalSpacings = this.spacings.filter(s => s.isHorizontal);
    const verticalSpacings = this.spacings.filter(s => !s.isHorizontal);

    this.detectEqualPairs(horizontalSpacings);
    this.detectEqualPairs(verticalSpacings);
  }

  private detectEqualPairs(spacings: SpacingInfo[]) {
    if (spacings.length < 2) return;

    // 按距离排序
    const sorted = [...spacings].sort((a, b) => a.distance - b.distance);
    const zoom = this.canvas.getZoom();
    const tolerance = 3 / zoom;

    for (let i = 0; i < sorted.length - 1; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const diff = Math.abs(sorted[i].distance - sorted[j].distance);
        if (diff <= tolerance) {
          sorted[i].isEqualDistance = true;
          sorted[j].isEqualDistance = true;
        }
      }
    }
  }

  // ==================== 性能优化：绘制 ====================

  private drawOptimized() {
    if (this.isRendering) return;
    this.isRendering = true;

    const ctx = this.canvas.getTopContext();
    if (!ctx) {
      this.isRendering = false;
      return;
    }

    const zoom = this.canvas.getZoom();

    // 绘制间距线（限制数量）
    const spacingsToShow = this.spacings.slice(0, this.maxSpacingsToShow);

    for (let i = 0; i < spacingsToShow.length; i++) {
      const spacing = spacingsToShow[i];
      const color = spacing.isEqualDistance
        ? this.equalSpacingColors[i % this.equalSpacingColors.length].color
        : this.activeSpacingColors[i % this.activeSpacingColors.length];

      ctx.strokeStyle = color;
      ctx.lineWidth = 1;

      const p1 = util.transformPoint(new Point(spacing.x1, spacing.y1), this.canvas.viewportTransform);
      const p2 = util.transformPoint(new Point(spacing.x2, spacing.y2), this.canvas.viewportTransform);

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // 绘制间距值
      if (spacing.isEqualDistance && spacing.distance > 20) {
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        ctx.fillStyle = color;
        ctx.font = `${10 * zoom}px Arial`;
        ctx.fillText(`${Math.round(spacing.distance)}`, midX - 10, midY - 5);
      }
    }

    this.isRendering = false;
  }

  private _clearSpacingLayer() {
    // 只有 dirty 时才清理
  }

  private render() {
    if (!this._pendingRender) return;
    this._pendingRender = false;
    this._spacingDirty = true;
  }

  private clear() {
    this.spacings = [];
    this.sizeAlignments = [];
    this.heightAlignments = [];
    this.edgeAlignments = [];
    this.workSpaceAlignments = [];
    this.lastSpacingResult = null;
    this.lastSpacingHash = null;
    this._spacingDirty = false;
  }

  private ensureScaleCache(activeObj: FabricObject) {
    if (this.cachedTargetObjects) return;

    const objects = this.canvas
      .getObjects()
      .filter(
        (obj: any) =>
          obj.visible &&
          !obj.name?.toLowerCase().includes('reference') &&
          !obj.gridLine &&
          obj.id !== WorkSpaceDrawType &&
          obj !== activeObj &&
          (!activeObj.group || obj.group !== activeObj.group)
      );

    this.cachedTargetObjects = objects.map((obj: FabricObject) => ({
      obj,
      rect: obj.getBoundingRect()
    }));
  }

  // ==================== 辅助方法 ====================

  private get enabled() {
    return this._enabled;
  }
  private set enabled(v) {
    this._enabled = v;
  }

  private get activeObject() {
    return this._activeObject;
  }
  private set activeObject(v) {
    this._activeObject = v;
  }

  private _activeObject: FabricObject | null = null;
  private lastTargetEvent: any = null;
  private stablePosition: { left: number; top: number } | null = null;
  private lastStableTime: number = 0;
  private lastSnappingCheckTime = 0;
  private snappingCheckInterval = 50;
  private _dragStartInfo: { left: number; right: number; top: number; bottom: number } | null = null;
  private skipEdgeAlignments = false;

  private throttledSnappingCheck(activeObj: FabricObject) {
    const now = Date.now();
    if (now - this.lastSnappingCheckTime < this.snappingCheckInterval) {
      return;
    }
    this.lastSnappingCheckTime = now;

    this.checkHeightSnapping(activeObj);
    this.checkSpacingSnapping(activeObj);
    this.checkEdgeAlignmentDuringMove(activeObj);
  }

  private checkHeightSnapping(activeObj: FabricObject) {
    if (!this.cachedTargetObjects) return;

    const activeRect = activeObj.getBoundingRect();
    const activeHeight = Math.round(activeRect.height);

    for (const item of this.cachedTargetObjects) {
      const obj = item.obj;
      const rect = item.rect;
      const objHeight = Math.round(rect.height);

      const heightDiff = Math.abs(activeHeight - objHeight);
      if (heightDiff >= 1 && heightDiff <= 2 && activeHeight > 0 && objHeight > 0) {
        const scaleY = (objHeight / activeObj.height!) * activeObj.scaleY!;
        activeObj.set({ scaleY });
        activeObj.setCoords();
        this._pendingRender = true;
        break;
      }
    }
  }

  private checkSpacingSnapping(activeObj: FabricObject) {
    // 简化版：基于等间距检测的吸附
    if (!this.lastSpacingResult || this.lastSpacingResult.length === 0) return;

    const equalSpacings = this.lastSpacingResult.filter(s => s.isEqualDistance);
    if (equalSpacings.length < 2) return;

    // 找到最近的等间距位置并吸附
    // 实际实现可以更复杂
  }

  private checkEdgeAlignmentDuringMove(activeObj: FabricObject) {
    // 简化版：边缘对齐用 calculateEdgeAlignmentDuringMove 处理
  }

  private calculateEdgeAlignmentDuringMove(activeObj: FabricObject, isScaling: boolean) {
    // 边缘对齐计算
  }

  private refreshEdgeAlignmentLineGeometry(activeObj: FabricObject) {
    // 刷新边缘对齐线几何
  }

  private calculateEdgeAlignments(activeObj: FabricObject, activeRect: any, corner?: string) {
    // 边缘对齐计算
  }

  private updatePerfStats(elapsed: number) {
    this.perfStats.calcCount++;
    this.perfStats.lastCalcTime = elapsed;
    this.perfStats.avgCalcTime =
      (this.perfStats.avgCalcTime * (this.perfStats.calcCount - 1) + elapsed) / this.perfStats.calcCount;

    if (this.perfStats.calcCount % 60 === 0) {
      console.log(
        `[FabricSpacing] 性能: 平均 ${this.perfStats.avgCalcTime.toFixed(2)}ms, ` +
          `对象: ${this.perfStats.objectCount}`
      );
    }
  }

  private setupKeyboardListener() {
    window.addEventListener('keydown', this.keydownHandler);
  }

  private keydownHandler = (e: KeyboardEvent) => {
    const isArrowKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key);
    const activeObj = this.canvas.getActiveObject();
    if (!activeObj) return;

    if (e.shiftKey) {
      this.checkHeightSnapping(activeObj);
      this._pendingRender = true;
    }

    if (isArrowKey) {
      setTimeout(() => {
        this.cachedTargetObjects = null;
        this.activeObject = activeObj;
        this.calculate({ target: activeObj });
        this.delayedClear();
      }, 50);
    }
  };

  public dispose(): void {
    super.dispose();
    this.canvas.off(this.canvasEvents as any);
    window.removeEventListener('keydown', this.keydownHandler);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    if (this.clearTimer !== null) {
      clearTimeout(this.clearTimer);
    }
  }
}
