import type { Canvas, Object as FabricObject } from 'fabric';
import { Point, util } from 'fabric';
import { Disposable } from '@/views/design/utils/lifecycle';
// 20260318-陈伟华-工作区类型常量，用于排除工作区、仅计算设计元素之间的间距
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { dragSnapCoordinator } from '@/views/design/app/dragSnapCoordinator';

// 20260318-陈伟华-间距信息：含线段端点与可选项闭合矩形，用于间距时绘制参考线格式的彩色填充条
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
  /** 菱形标记（世界坐标），相等间距时用于绘制彩色填充条 */
  gapRect?: { left: number; top: number; width: number; height: number };
};

type HeightAlignmentInfo = {
  obj1: FabricObject;
  obj2: FabricObject;
  height: number;
  rect1: any;
  rect2: any;
};

type SizeAlignmentInfo = {
  type: 'height' | 'width';
  value: number;
  targetObj: FabricObject;
  alignObj: FabricObject;
  line: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  };
};

// 20260317-陈伟华-缩放边缘对齐信息类型 - 用于记录元素边缘与其他元素边的对齐状态
type EdgeAlignmentInfo = {
  orientation: 'horizontal' | 'vertical';
  coord: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  targetObj: FabricObject;
  alignObj: FabricObject;
  isSnapped: boolean; // 20260317-陈伟华-标记是否已吸附（吸附后显示实线，未吸附显示虚线）
};

// 20260317-陈伟华-新增：工作区边缘对齐信息类型 - 用于记录元素与工作区边缘的对齐状态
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

export class FabricSpacing extends Disposable {
  private canvasEvents;
  private spacings: SpacingInfo[] = [];
  private sizeAlignments: SizeAlignmentInfo[] = []; // 尺寸对齐信息
  private heightAlignments: HeightAlignmentInfo[] = []; // 高度对齐信息
  private edgeAlignments: EdgeAlignmentInfo[] = []; // 缩放边缘对齐线
  private _enabled = true;
  // 20260318-陈伟华-颜色定义：移动元素间距用不同颜色区分（无背景），工作区相同间距用不同灰度区分，不同距离值显示不同颜色便于区分
  private highlightColor = '#FF69B4'; // 粉色（保留用于其他功能）
  // 20260318-陈伟华-移动元素间距颜色数组：用不同颜色区分与不同元素的间距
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
  // 20260318-陈伟华-工作区相同间距颜色数组：根据距离值分配不同灰色，45px、50px、60px等不同值显示不同灰色便于区分
  private equalSpacingColors = [
    { color: '#E53935', bg: 'rgba(229, 57, 53, 0.25)' }, // 红色
    { color: '#1E88E5', bg: 'rgba(30, 136, 229, 0.25)' }, // 蓝色
    { color: '#43A047', bg: 'rgba(67, 160, 71, 0.25)' }, // 绿色
    { color: '#FB8C00', bg: 'rgba(251, 140, 0, 0.25)' }, // 橙色
    { color: '#8E24AA', bg: 'rgba(142, 36, 170, 0.25)' }, // 紫色
    { color: '#00ACC1', bg: 'rgba(0, 172, 193, 0.25)' }, // 青色
    { color: '#D81B60', bg: 'rgba(216, 27, 96, 0.25)' }, // 粉色
    { color: '#6D4C41', bg: 'rgba(109, 76, 65, 0.25)' }, // 棕色
    { color: '#546E7A', bg: 'rgba(84, 110, 122, 0.25)' }, // 蓝灰
    { color: '#7CB342', bg: 'rgba(124, 179, 66, 0.25)' }, // 绿黄
    { color: '#FFB300', bg: 'rgba(255, 179, 0, 0.25)' }, // 柠檬
    { color: '#5E35B1', bg: 'rgba(94, 53, 177, 0.25)' } // 靛蓝
  ];
  private normalColor = '#999999'; // 灰色
  private alignedColor = '#4CAF50'; // 绿色，用于已对齐的尺寸线
  private snapTolerance = 1; // 自动吸附的容差值（如像素）
  private sizeSnapTolerance = 3; // 尺寸对齐吸附阈值
  private rafId: number | null = null;
  private needsUpdate = false;
  private clearTimer: number | null = null;
  private lastMoveEvent: any = null;
  private isSnapping = false;
  private snapPosition: { left: number; top: number } | null = null;
  private activeObject: FabricObject | null = null;
  private stablePosition: { left: number; top: number } | null = null;
  private lastStableTime: number = 0;
  private lastScalingTime: number = 0; // 添加缩放节流
  /** 缩放时用 RAF 每帧只算一次，避免抖动；不清cache，其对象未变 */
  private scaleRafId: number | null = null;
  private lastScaleEvent: any = null;
  private lastScaleCorner: string | undefined = undefined;
  private stabilityThreshold = 100; // 稳定时间阈值（毫秒）
  private maxSpacingsToShow = 3; // 最大显示的间距数量（减少到3个）
  private lastRenderTime = 0;
  private renderThrottle = 66; // 20260317-陈伟华-优化：从 50ms 增加到 66ms（约15fps），减少渲染开销同时保持流畅体验
  // 缓存静态对象的 Rect，避免每次移动都重新计算
  private cachedTargetObjects: { rect: any; obj: FabricObject }[] | null = null;
  // 2026-09-13 chenweihua：静物两两间距缓存；拖动中静物不动，每帧复用，同间距结果与全量扫描等价
  private staticGapsCache: SpacingInfo[] | null = null;
  // 2026-09-13 chenweihua：对象索引表，供 pairKey 去重；与静物缓存同生同灭
  private objIndexMapCache: Map<FabricObject, number> | null = null;
  private isRendering = false; // 防止重复渲染
  private _pendingRender = false; // 20260317-陈伟华-新增：标记是否有待渲染内容，避免重复渲染
  private _dragStartInfo: { left: number; right: number; top: number; bottom: number } | null = null; // 拖动开始时的边界，用于固定边计算
  // 20260318-陈伟华-标记每帧是否绘制过间距。对齐线，仅在 before:render 时清空上一帧绘制内容，避免在 after:render 中 clearRect 抹掉 Fabric 刚画的选中区域
  private _spacingDirty = false;

  constructor(private readonly canvas: Canvas) {
    super();

    this.canvasEvents = {
      // 20260318-陈伟华-在 before:render 中清空上一帧的间距层，避免在 after:render 中 clearRect 抹掉 Fabric 刚画的选中区域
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

    // 监听键盘事件
    this.setupKeyboardListener();
  }

  private keydownHandler = (e: KeyboardEvent) => {
    // 检测方向键
    const isArrowKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key);
    const activeObj = this.canvas.getActiveObject();
    if (!activeObj) return;

    // 如果按住Shift键，强制进行高度对齐
    if (e.shiftKey) {
      this.checkHeightSnapping(activeObj);
      // 20260317-陈伟华-标记待渲染，用 calculate 统一渲染，减少重复渲染
      this._pendingRender = true;
    }

    if (isArrowKey) {
      // 延迟计算，等待对象位置更新
      setTimeout(() => {
        this.invalidateStaticCache();
        this.activeObject = activeObj;
        this.calculate({ target: activeObj });
        this.delayedClear();
      }, 50);
    }
  };

  private setupKeyboardListener() {
    window.addEventListener('keydown', this.keydownHandler);
  }

  private onObjectMoving(e: any) {
    this.lastMoveEvent = e;
    this.needsUpdate = true;
    const activeObj = e.target;
    this.activeObject = activeObj;

    // 2026-09-13 chenweihua：只预热静物缓存；边对齐改由下方 RAF→calculate 执行，避免 moving 同步 O(n) 扫边
    this.ensureScaleCache(activeObj);

    // 记录稳定位置（移动过程中的位置）
    const currentLeft = activeObj.left || 0;
    const currentTop = activeObj.top || 0;

    // 如果位置变化很小，认为是稳定状态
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

    // 2026-09-13 chenweihua：与 Guide/Grid 共用一帧：先算间距/边对齐并提案，再统一 flush
    dragSnapCoordinator.requestWork('spacing', activeObj, () => {
      if (!this.needsUpdate || !this.activeObject) return;
      this.calculate(this.lastMoveEvent || e);
      this.needsUpdate = false;
    });

    // 移动时检测吸附- 使用节流避免频繁计算导致卡顿
    this.throttledSnappingCheck(e.target);
  }

  // 节流的吸附检测- 避免频繁计算导致卡顿
  private lastSnappingCheckTime = 0;
  private snappingCheckInterval = 50; // 20260317-陈伟华-优化：从 30ms 增加到 50ms，减少计算频率同时保持流畅性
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

  private workSpaceAlignments: WorkSpaceAlignmentInfo[] = []; // 工作区边缘对齐信息
  // 20260317-陈伟华-优化，移动时检测边缘对齐吸附 - 加强缓存机制，使用更高效的计算
  // 性能优化：
  // 1. 使用缓存的对面选点，避免重复计算
  // 2. 只在必要时更新缓存（约50ms 更新一次）
  // 3. 减少循环次数，使用早返回
  // 注意：此方法只更新缓存，对齐逻辑统一在 calculateEdgeAlignmentDuringMove 中处理，避免重复
  private checkEdgeAlignmentDuringMove(activeObj: FabricObject) {
    const now = performance.now();

    // 20260317-陈伟华-检查缓存是否需要更新（约50ms 更新一次，避免频繁更新）
    if (!this._edgeAlignmentCache || now - this._lastCacheUpdate > 50) {
      this.updateEdgeAlignmentCache(activeObj);
    }

    // 注意：此方法只更新缓存，对齐逻辑统一在 calculateEdgeAlignmentDuringMove 中处理
    // 这样可以避免两个方法重复做吸附检测的问题
  }

  // 20260317-陈伟华-新增，检测元素与工作区边缘的对齐和距离
  private checkWorkSpaceAlignment(activeObj: FabricObject) {
    this.workSpaceAlignments = [];

    // 获取工作区对象
    const workSpaceDraw = this.canvas.getObjects().find((item: any) => item.id === 'WorkSpaceDrawType');
    if (!workSpaceDraw) return;

    const wsRect = workSpaceDraw.getBoundingRect();
    const activeRect = activeObj.getBoundingRect();

    // 20260317-陈伟华-修复 NaNpx：TBBox 可能只有 left/top/width/height，无 right/bottom，用计算值避免 undefined 导致 NaN
    const wsRight = (wsRect as any).right ?? wsRect.left + (wsRect.width || 0);
    const wsBottom = (wsRect as any).bottom ?? wsRect.top + (wsRect.height || 0);
    const activeRight = (activeRect as any).right ?? activeRect.left + (activeRect.width || 0);
    const activeBottom = (activeRect as any).bottom ?? activeRect.top + (activeRect.height || 0);

    const centerTolerance = 10; // 中心对齐偏差 10px

    // 计算元素中心点
    const activeCenterX = activeRect.left + (activeRect.width || 0) / 2;
    const activeCenterY = activeRect.top + (activeRect.height || 0) / 2;

    // 计算工作区中心点
    const wsCenterX = wsRect.left + (wsRect.width || 0) / 2;
    const wsCenterY = wsRect.top + (wsRect.height || 0) / 2;

    // 20260317-陈伟华-检测水平居中（元素中心与工作区中心的X坐标偏差在范围内）
    const isHorizontalCenter = Math.abs(activeCenterX - wsCenterX) <= centerTolerance;

    // 20260317-陈伟华-检测垂直居中（元素中心与工作区中心的Y坐标偏差在范围内）
    const isVerticalCenter = Math.abs(activeCenterY - wsCenterY) <= centerTolerance;

    // 如果没有在任何线上，不显示边界长度
    if (!isHorizontalCenter && !isVerticalCenter) return;

    // 20260317-陈伟华-计算并显示边界距离（使用 wsRight/wsBottom/activeRight/activeBottom 避免 NaN）
    if (isHorizontalCenter) {
      // 左边缘到工作区左边缘的距离
      this.workSpaceAlignments.push({
        orientation: 'horizontal',
        distance: activeRect.left - wsRect.left,
        coord: activeRect.left,
        x1: wsRect.left,
        y1: activeRect.top + (activeRect.height || 0) / 2,
        x2: activeRect.left,
        y2: activeRect.top + (activeRect.height || 0) / 2,
        edgeType: 'left',
        targetEdge: 'workSpaceLeft'
      });

      // 右边缘到工作区右边缘的距离
      this.workSpaceAlignments.push({
        orientation: 'horizontal',
        distance: wsRight - activeRight,
        coord: activeRight,
        x1: activeRight,
        y1: activeRect.top + (activeRect.height || 0) / 2,
        x2: wsRight,
        y2: activeRect.top + (activeRect.height || 0) / 2,
        edgeType: 'right',
        targetEdge: 'workSpaceRight'
      });

      // 上边缘到工作区上边缘的距离
      this.workSpaceAlignments.push({
        orientation: 'vertical',
        distance: activeRect.top - wsRect.top,
        coord: activeRect.top,
        x1: activeRect.left + (activeRect.width || 0) / 2,
        y1: wsRect.top,
        x2: activeRect.left + (activeRect.width || 0) / 2,
        y2: activeRect.top,
        edgeType: 'top',
        targetEdge: 'workSpaceTop'
      });

      // 下边缘到工作区下边缘的距离
      this.workSpaceAlignments.push({
        orientation: 'vertical',
        distance: wsBottom - activeBottom,
        coord: activeBottom,
        x1: activeRect.left + (activeRect.width || 0) / 2,
        y1: activeBottom,
        x2: activeRect.left + (activeRect.width || 0) / 2,
        y2: wsBottom,
        edgeType: 'bottom',
        targetEdge: 'workSpaceBottom'
      });
    }

    if (isVerticalCenter) {
      this.workSpaceAlignments.push({
        orientation: 'vertical',
        distance: activeRect.top - wsRect.top,
        coord: activeRect.top,
        x1: activeRect.left + (activeRect.width || 0) / 2,
        y1: wsRect.top,
        x2: activeRect.left + (activeRect.width || 0) / 2,
        y2: activeRect.top,
        edgeType: 'top',
        targetEdge: 'workSpaceTop'
      });

      this.workSpaceAlignments.push({
        orientation: 'vertical',
        distance: wsBottom - activeBottom,
        coord: activeBottom,
        x1: activeRect.left + (activeRect.width || 0) / 2,
        y1: activeBottom,
        x2: activeRect.left + (activeRect.width || 0) / 2,
        y2: wsBottom,
        edgeType: 'bottom',
        targetEdge: 'workSpaceBottom'
      });
    }

    // 标记需要渲染
    if (this.workSpaceAlignments.length > 0) {
      this._pendingRender = true;
    }
  }

  // 20260317-陈伟华-新增，边缘对齐缓存相关属性
  private _edgeAlignmentCache: { x: number; y: number; obj: FabricObject }[] | null = null;
  private _lastCacheUpdate: number = 0;

  // 20260317-陈伟华-更新边缘对齐缓存- 预估计算所有可能的吸附点
  private updateEdgeAlignmentCache(activeObj: FabricObject) {
    if (!this.cachedTargetObjects) {
      // 20260318-陈伟华-排除工作区，仅参与设计元素之间的边对齐与间距
      const objects = this.canvas
        .getObjects()
        .filter(
          obj =>
            obj.visible &&
            !obj.name?.toLowerCase().includes('reference') &&
            !(obj as any).gridLine &&
            (obj as any).id !== WorkSpaceDrawType &&
            obj !== activeObj
        );
      this.cachedTargetObjects = objects.map(obj => ({
        obj,
        rect: obj.getBoundingRect()
      }));
      // 2026-09-13 chenweihua：此处若首次建静物列表，同步建静物间距缓存
      this.rebuildStaticGapsFromCache();
    }

    if (!this.cachedTargetObjects || this.cachedTargetObjects.length === 0) {
      this._edgeAlignmentCache = [];
      return;
    }

    // 20260317-陈伟华-预估计算所有可能的吸附点（每个对象的4条边）
    const cache: { x: number; y: number; obj: FabricObject }[] = [];
    for (const item of this.cachedTargetObjects) {
      const rect = item.rect;
      // 左边缘和右边缘作为水平吸附选点
      cache.push({ x: rect.left, y: rect.top, obj: item.obj });
      cache.push({ x: rect.left + rect.width, y: rect.top, obj: item.obj });
      cache.push({ x: rect.left, y: rect.top + rect.height, obj: item.obj });
      cache.push({ x: rect.left + rect.width, y: rect.top + rect.height, obj: item.obj });
    }

    this._edgeAlignmentCache = cache;
    this._lastCacheUpdate = performance.now();
  }

  // 检测高度吸附（在移动时调用）
  private checkHeightSnapping(activeObj: FabricObject) {
    if (!this.cachedTargetObjects) {
      return;
    }

    const activeRect = activeObj.getBoundingRect();
    const activeHeight = Math.round(activeRect.height);

    // 找到最接近的目标高度
    let closestTargetHeight = null;
    let smallestHeightDiff = Infinity;
    let closestObj = null;

    // 检测所有与活动对象高度相近的其他对象
    for (const item of this.cachedTargetObjects) {
      const obj = item.obj;
      const rect = item.rect;
      const objHeight = Math.round(rect.height);

      // 高度差异1-3像素，都尝试吸附
      const heightDiff = Math.abs(activeHeight - objHeight);
      if (heightDiff >= 1 && heightDiff <= 3 && activeHeight > 0 && objHeight > 0) {
        if (heightDiff < smallestHeightDiff) {
          smallestHeightDiff = heightDiff;
          closestTargetHeight = objHeight;
          closestObj = obj;
        }
      }
    }

    // 如果找到最接近的目标，进行吸附
    if (closestTargetHeight !== null && closestObj !== null) {
      // 计算需要设置的scaleY来达到目标高度
      const scaleY = closestTargetHeight / activeObj.height!;

      // 应用吸附
      activeObj.set({
        scaleY
      });
      activeObj.setCoords();

      // 标记待渲染（用 calculate 统一渲染，减少重复渲染）
      this._pendingRender = true;
    }
  }

  // 检测间距吸附（在移动时调用）
  private checkSpacingSnapping(activeObj: FabricObject) {
    // 先获取所有对象
    const allObjects = this.canvas.getObjects().filter(obj => obj !== activeObj && obj.visible);

    if (allObjects.length < 2) {
      return;
    }

    const activeRect = activeObj.getBoundingRect();

    // 检测水平间距吸附（左右移动）
    this.checkHorizontalSpacingSnap(activeObj, activeRect, allObjects);

    // 检测垂直间距吸附（上下移动）
    this.checkVerticalSpacingSnap(activeObj, activeRect, allObjects);
  }

  // 检测水平间距吸附
  private checkHorizontalSpacingSnap(activeObj: FabricObject, activeRect: any, allObjects: any[]) {
    // 计算活动对象与其他所有对象的水平间距
    const horizontalSpacings: { obj: any; spacing: number; isLeft: boolean }[] = [];

    allObjects.forEach(obj => {
      const rect = obj.getBoundingRect();

      // 计算左右间距
      if (rect.right < activeRect.left) {
        // obj在活动对象左边，计算间距
        const spacing = activeRect.left - rect.right;
        horizontalSpacings.push({ obj, spacing, isLeft: true });
      } else if (rect.left > activeRect.right) {
        // obj在活动对象右边，计算间距
        const spacing = rect.left - activeRect.right;
        horizontalSpacings.push({ obj, spacing, isLeft: false });
      }
    });

    if (horizontalSpacings.length < 2) {
      return;
    }

    // 找出相近的间距对
    for (let i = 0; i < horizontalSpacings.length; i++) {
      for (let j = i + 1; j < horizontalSpacings.length; j++) {
        const spacing1 = horizontalSpacings[i];
        const spacing2 = horizontalSpacings[j];
        const diff = Math.abs(spacing1.spacing - spacing2.spacing);

        // 如果间距差异1-3像素，进行吸附
        if (diff >= 1 && diff <= 3) {
          // 将活动对象吸附到两间距相等的位置
          const targetSpacing = (spacing1.spacing + spacing2.spacing) / 2;
          this.applyHorizontalSpacingSnap(activeObj, activeRect, spacing1, spacing2, targetSpacing);
          return;
        }
      }
    }
  }

  // 检测垂直间距吸附
  private checkVerticalSpacingSnap(activeObj: FabricObject, activeRect: any, allObjects: any[]) {
    // 计算活动对象与其他所有对象的垂直间距
    const verticalSpacings: { obj: any; spacing: number; isTop: boolean }[] = [];

    allObjects.forEach(obj => {
      const rect = obj.getBoundingRect();

      // 计算上下间距
      if (rect.bottom < activeRect.top) {
        // obj在活动对象上边，计算间距
        const spacing = activeRect.top - rect.bottom;
        verticalSpacings.push({ obj, spacing, isTop: true });
      } else if (rect.top > activeRect.bottom) {
        // obj在活动对象下边，计算间距
        const spacing = rect.top - activeRect.bottom;
        verticalSpacings.push({ obj, spacing, isTop: false });
      }
    });

    if (verticalSpacings.length < 2) {
      return;
    }

    // 找出相近的间距对
    for (let i = 0; i < verticalSpacings.length; i++) {
      for (let j = i + 1; j < verticalSpacings.length; j++) {
        const spacing1 = verticalSpacings[i];
        const spacing2 = verticalSpacings[j];
        const diff = Math.abs(spacing1.spacing - spacing2.spacing);

        // 如果间距差异1-3像素，进行吸附
        if (diff >= 1 && diff <= 3) {
          // 将活动对象吸附到两间距相等的位置
          const targetSpacing = (spacing1.spacing + spacing2.spacing) / 2;
          this.applyVerticalSpacingSnap(activeObj, activeRect, spacing1, spacing2, targetSpacing);
          return;
        }
      }
    }
  }

  // 应用水平间距吸附
  private applyHorizontalSpacingSnap(
    activeObj: FabricObject,
    activeRect: any,
    spacing1: any,
    spacing2: any,
    targetSpacing: number
  ) {
    // 计算新的位置
    let newLeft = activeObj.left || 0;

    if (spacing1.isLeft && spacing2.isLeft) {
      // 两个都在左边，调整到最右边的间距
      const rightmostRect =
        spacing1.obj.getBoundingRect().right > spacing2.obj.getBoundingRect().right
          ? spacing1.obj.getBoundingRect()
          : spacing2.obj.getBoundingRect();
      newLeft = rightmostRect.right + targetSpacing;
    } else if (!spacing1.isLeft && !spacing2.isLeft) {
      // 两个都在右边，调整到最左边的间距
      const leftmostRect =
        spacing1.obj.getBoundingRect().left < spacing2.obj.getBoundingRect().left
          ? spacing1.obj.getBoundingRect()
          : spacing2.obj.getBoundingRect();
      newLeft = leftmostRect.left - targetSpacing - activeRect.width;
    } else {
      // 一个在左一个在右，调整到中间
      const leftRect = spacing1.isLeft ? spacing1.obj.getBoundingRect() : spacing2.obj.getBoundingRect();
      const rightRect = spacing1.isLeft ? spacing2.obj.getBoundingRect() : spacing1.obj.getBoundingRect();
      const centerPos = (leftRect.right + rightRect.left) / 2;
      newLeft = centerPos - activeRect.width / 2;
    }

    // 应用吸附
    activeObj.set({
      left: newLeft
    });
    activeObj.setCoords();

    // 20260317-陈伟华-标记待渲染，用 calculate 统一渲染，减少重复渲染
    this._pendingRender = true;
  }

  // 应用垂直间距吸附
  private applyVerticalSpacingSnap(
    activeObj: FabricObject,
    activeRect: any,
    spacing1: any,
    spacing2: any,
    targetSpacing: number
  ) {
    // 计算新的位置
    let newTop = activeObj.top || 0;

    if (spacing1.isTop && spacing2.isTop) {
      // 两个都在上边，调整到最下边的间距
      const bottommostRect =
        spacing1.obj.getBoundingRect().bottom > spacing2.obj.getBoundingRect().bottom
          ? spacing1.obj.getBoundingRect()
          : spacing2.obj.getBoundingRect();
      newTop = bottommostRect.bottom + targetSpacing;
    } else if (!spacing1.isTop && !spacing2.isTop) {
      // 两个都在下边，调整到最上边的间距
      const topmostRect =
        spacing1.obj.getBoundingRect().top < spacing2.obj.getBoundingRect().top
          ? spacing1.obj.getBoundingRect()
          : spacing2.obj.getBoundingRect();
      newTop = topmostRect.top - targetSpacing - activeRect.height;
    } else {
      // 一个在上一个在下，调整到中间
      const topRect = spacing1.isTop ? spacing1.obj.getBoundingRect() : spacing2.obj.getBoundingRect();
      const bottomRect = spacing1.isTop ? spacing2.obj.getBoundingRect() : spacing1.obj.getBoundingRect();
      const centerPos = (topRect.bottom + bottomRect.top) / 2;
      newTop = centerPos - activeRect.height / 2;
    }

    // 应用吸附
    activeObj.set({
      top: newTop
    });
    activeObj.setCoords();

    // 20260317-陈伟华-标记待渲染，用 calculate 统一渲染，减少重复渲染
    this._pendingRender = true;
  }

  private onObjectScaling(e: any) {
    if (!this.enabled) return;
    const activeObj = e.target;
    this.activeObject = activeObj;
    const corner = e.transform?.corner ?? (this.canvas as any)._currentTransform?.corner;

    // 20260318-陈伟华-拖动放大缩小时，只启用边缘的对齐吸附，要用其他吸附（间距、高度、尺寸等）
    // 这样可以在拖动右边时，左边被意外吸附导致位置变化

    // 边缘吸附同步执行：立即更新位置和 setCoords，消除红色剪裁 选中区厚重
    this.ensureScaleCache(activeObj);
    if (this.cachedTargetObjects && this.cachedTargetObjects.length > 0) {
      this.edgeAlignments = [];
      const activeRect = activeObj.getBoundingRect();
      this.calculateEdgeAlignments(activeObj, activeRect, corner);
      // 吸附后物体已移动，用最新 rect 更新对齐线端点，避免线画在旧位置产生红色剪裁
      this.refreshEdgeAlignmentLineGeometry(activeObj);
      // 同步清空只保留边缘对齐线：清空依赖位置的间距/尺寸/高度/工作区线，避免用上一帧数据画出红色与粉色背景错位
      this.spacings = [];
      this.sizeAlignments = [];
      this.heightAlignments = [];
      this.workSpaceAlignments = [];
      // 标记待渲染，由后继 RAF 路径统一渲染，避免每帧渲染两次
      this._pendingRender = true;
    }

    // 拖动放大缩小时禁用其他吸附（尺寸、高度、间距等），仅保留边缘吸附
    // 如果需要显示间距线但不希望吸附，可以移此处注释，但位置不会被修改
    // this.lastScaleEvent = e
    // this.lastScaleCorner = corner
    // if (this.scaleRafId === null) {
    //   this.scaleRafId = requestAnimationFrame(() => {
    //     if (this.lastScaleEvent && this.activeObject) {
    //       this.checkSizeSnapping(this.activeObject)
    //       this.checkHeightSnapping(this.activeObject)
    //       this.calculate(this.lastScaleEvent, true, this.lastScaleCorner, { skipEdgeAlignments: true })
    //     }
    //     this.lastScaleEvent = null
    //     this.lastScaleCorner = undefined
    //     this.scaleRafId = null
    //   })
    // }
  }

  /** 缩放时独有缓存（不重复清空），用于同步边缘吸附 */
  private ensureScaleCache(activeObj: FabricObject) {
    if (this.cachedTargetObjects) return;
    // 20260318-陈伟华-排除工作区，仅参与设计元素之间的边对齐与间距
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
    // 2026-09-13 chenweihua：缓存建立时一并算静物间距，拖动帧内不再两两扫静物
    this.rebuildStaticGapsFromCache();
  }

  /** 2026-09-13 chenweihua：静物 AABB/间距缓存失效（选区变、改完、键盘微移后重建） */
  private invalidateStaticCache() {
    this.cachedTargetObjects = null;
    this.staticGapsCache = null;
    this.objIndexMapCache = null;
  }

  /** 2026-09-13 chenweihua：由当前静物列表重建两两间距与 pair 索引 */
  private rebuildStaticGapsFromCache() {
    if (!this.cachedTargetObjects) {
      this.staticGapsCache = null;
      this.objIndexMapCache = null;
      return;
    }
    this.objIndexMapCache = new Map();
    this.canvas.getObjects().forEach((obj, idx) => this.objIndexMapCache!.set(obj, idx));
    this.staticGapsCache = this.buildStaticGaps(this.cachedTargetObjects);
  }

  /** 2026-09-13 chenweihua：pair 去重键，与历史全量扫描一致 */
  private getSpacingPairKey(objA: FabricObject, objB: FabricObject, isH: boolean) {
    const map = this.objIndexMapCache;
    const idxA = map?.get(objA) ?? 0;
    const idxB = map?.get(objB) ?? 0;
    return `${isH ? 'H' : 'V'}_${Math.min(idxA, idxB)}_${Math.max(idxA, idxB)}`;
  }

  /**
   * 2026-09-13 chenweihua：检测一对 AABB 的水平/垂直间距并写入 out（语义同原 O(n²) 内层）
   */
  private collectGapsForPair(
    itemA: { obj: FabricObject; rect: any },
    itemB: { obj: FabricObject; rect: any },
    out: SpacingInfo[],
    addedPairs: Set<string>
  ) {
    const r1 = itemA.rect;
    const r2 = itemB.rect;
    const r1Right = r1.left + (r1.width ?? 0);
    const r2Right = r2.left + (r2.width ?? 0);
    const r1Bottom = r1.top + (r1.height ?? 0);
    const r2Bottom = r2.top + (r2.height ?? 0);

    if (r1Right <= r2.left) {
      const vOverlapTop = Math.max(r1.top, r2.top);
      const vOverlapBottom = Math.min(r1Bottom, r2Bottom);
      if (vOverlapBottom > vOverlapTop) {
        const distance = r2.left - r1Right;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          const key = this.getSpacingPairKey(itemA.obj, itemB.obj, true);
          if (!addedPairs.has(key)) {
            addedPairs.add(key);
            out.push({
              distance,
              x1: r1Right,
              y1: (vOverlapTop + vOverlapBottom) / 2,
              x2: r2.left,
              y2: (vOverlapTop + vOverlapBottom) / 2,
              isHorizontal: true,
              obj1: itemA.obj,
              obj2: itemB.obj,
              gapRect: { left: r1Right, top: vOverlapTop, width: distance, height: vOverlapBottom - vOverlapTop }
            });
          }
        }
      }
    }

    if (r2Right <= r1.left) {
      const vOverlapTop = Math.max(r1.top, r2.top);
      const vOverlapBottom = Math.min(r1Bottom, r2Bottom);
      if (vOverlapBottom > vOverlapTop) {
        const distance = r1.left - r2Right;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          const key = this.getSpacingPairKey(itemA.obj, itemB.obj, true);
          if (!addedPairs.has(key)) {
            addedPairs.add(key);
            out.push({
              distance,
              x1: r2Right,
              y1: (vOverlapTop + vOverlapBottom) / 2,
              x2: r1.left,
              y2: (vOverlapTop + vOverlapBottom) / 2,
              isHorizontal: true,
              obj1: itemB.obj,
              obj2: itemA.obj,
              gapRect: { left: r2Right, top: vOverlapTop, width: distance, height: vOverlapBottom - vOverlapTop }
            });
          }
        }
      }
    }

    if (r1Bottom <= r2.top) {
      const hOverlapLeft = Math.max(r1.left, r2.left);
      const hOverlapRight = Math.min(r1Right, r2Right);
      if (hOverlapRight > hOverlapLeft) {
        const distance = r2.top - r1Bottom;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          const key = this.getSpacingPairKey(itemA.obj, itemB.obj, false);
          if (!addedPairs.has(key)) {
            addedPairs.add(key);
            out.push({
              distance,
              x1: (hOverlapLeft + hOverlapRight) / 2,
              y1: r1Bottom,
              x2: (hOverlapLeft + hOverlapRight) / 2,
              y2: r2.top,
              isHorizontal: false,
              obj1: itemA.obj,
              obj2: itemB.obj,
              gapRect: { left: hOverlapLeft, top: r1Bottom, width: hOverlapRight - hOverlapLeft, height: distance }
            });
          }
        }
      }
    }

    if (r2Bottom <= r1.top) {
      const hOverlapLeft = Math.max(r1.left, r2.left);
      const hOverlapRight = Math.min(r1Right, r2Right);
      if (hOverlapRight > hOverlapLeft) {
        const distance = r1.top - r2Bottom;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          const key = this.getSpacingPairKey(itemA.obj, itemB.obj, false);
          if (!addedPairs.has(key)) {
            addedPairs.add(key);
            out.push({
              distance,
              x1: (hOverlapLeft + hOverlapRight) / 2,
              y1: r2Bottom,
              x2: (hOverlapLeft + hOverlapRight) / 2,
              y2: r1.top,
              isHorizontal: false,
              obj1: itemB.obj,
              obj2: itemA.obj,
              gapRect: { left: hOverlapLeft, top: r2Bottom, width: hOverlapRight - hOverlapLeft, height: distance }
            });
          }
        }
      }
    }
  }

  /** 2026-09-13 chenweihua：静物两两间距，拖拽开始算一次 */
  private buildStaticGaps(items: { obj: FabricObject; rect: any }[]): SpacingInfo[] {
    const out: SpacingInfo[] = [];
    const addedPairs = new Set<string>();
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        this.collectGapsForPair(items[i], items[j], out, addedPairs);
      }
    }
    return out;
  }

  // 检查尺寸自动吸附
  private checkSizeSnapping(activeObj: FabricObject) {
    if (!this.cachedTargetObjects) return;

    const activeRect = activeObj.getBoundingRect();
    const activeHeight = Math.round(activeRect.height);
    const activeWidth = Math.round(activeRect.width);

    this.cachedTargetObjects.forEach(item => {
      const obj = item.obj;
      const rect = item.rect;
      const objHeight = Math.round(rect.height);
      const objWidth = Math.round(rect.width);

      // 检查高度吸附（像素差1-2像素时自动吸附）
      const heightDiff = Math.abs(activeHeight - objHeight);
      if (heightDiff > 0 && heightDiff <= 2 && activeHeight > 0 && objHeight > 0) {
        // 自动调整高度到目标高度
        const scaleY = (objHeight / activeObj.height!) * activeObj.scaleY!;
        activeObj.set({
          scaleY
        });
        activeObj.setCoords();
        return; // 吸附后退出，避免多次吸附
      }

      // 检查宽度吸附（像素差1-2像素时自动吸附）
      const widthDiff = Math.abs(activeWidth - objWidth);
      if (widthDiff > 0 && widthDiff <= 2 && activeWidth > 0 && objWidth > 0) {
        // 自动调整宽度到目标宽度
        const scaleX = (objWidth / activeObj.width!) * activeObj.scaleX!;
        activeObj.set({
          scaleX
        });
        activeObj.setCoords();
        // 吸附后退出，避免多次吸附
      }
    });
  }

  private onObjectModified(e: any) {
    // 清除拖动开始时保存的边界信息
    this._dragStartInfo = null;

    // 对象修改后（释放鼠标或键盘移动后）
    const isMouseMove = this.lastMoveEvent && this.lastMoveEvent.target === e.target;

    if (isMouseMove) {
      // 鼠标移动：检测是否需要恢复到稳定位置
      let shouldRestore = false;
      let restorePosition = null;

      // 优先使用吸附位置（如果有相同间距）
      if (this.snapPosition && this.activeObject === e.target) {
        const currentLeft = e.target.left || 0;
        const currentTop = e.target.top || 0;
        const offsetLeft = Math.abs(currentLeft - this.snapPosition.left);
        const offsetTop = Math.abs(currentTop - this.snapPosition.top);

        if (offsetLeft <= this.snapTolerance || offsetTop <= this.snapTolerance) {
          shouldRestore = true;
          restorePosition = this.snapPosition;
        }
      }

      // 如果没有吸附位置，使用稳定位置（防止抖动）
      if (!shouldRestore && this.stablePosition && this.activeObject === e.target) {
        const currentLeft = e.target.left || 0;
        const currentTop = e.target.top || 0;
        const currentTime = Date.now();

        // 检测当前位置是否偏离稳定位置
        const offsetLeft = Math.abs(currentLeft - this.stablePosition.left);
        const offsetTop = Math.abs(currentTop - this.stablePosition.top);

        // 如果稳定位置保持了一段时间，且当前位置偏离，则恢复
        if (currentTime - this.lastStableTime < 200 && (offsetLeft > 2 || offsetTop > 2)) {
          shouldRestore = true;
          restorePosition = this.stablePosition;
        }
      }

      // 恢复到目标位置
      if (shouldRestore && restorePosition) {
        e.target.set({
          left: restorePosition.left,
          top: restorePosition.top
        });
        e.target.setCoords();
        // 20260317-陈伟华-标记待渲染，用 calculate 统一渲染，减少重复渲染
        this._pendingRender = true;
      }

      // 在释放鼠标时也进行高度吸附
      this.checkHeightSnapping(e.target);

      this.calculate(e);
      // 延迟清除，让用户看到最终间距
      this.delayedClear();
    } else {
      // 键盘移动或其他修改：显示间距
      this.invalidateStaticCache();
      this.activeObject = e.target;
      this.calculate(e);
      this.delayedClear();
    }

    // 清除鼠标移动记录
    this.lastMoveEvent = null;
  }

  private onMouseUp() {
    dragSnapCoordinator.clear();
    // 鼠标释放后延迟清除
    this.delayedClear();
  }

  private delayedClear() {
    if (this.clearTimer !== null) {
      clearTimeout(this.clearTimer);
    }
    this.clearTimer = window.setTimeout(() => {
      this.clear();
      this.clearTimer = null;
    }, 800); // 800ms 后清除，让用户看最终间距
  }

  private onSelectionChange(e: any) {
    // 选择变化时清空缓存和显示，准备下次移动
    this.invalidateStaticCache();
    this.clear();
  }

  // 20260317-陈伟华-计算间距/对齐的核心方法- isScaling表示是否是缩放操作，scalingCorner传递缩放的控制点
  // 性能：使用缓存的目标对象、限制检测范围、使用requestAnimationFrame节流
  // options.skipEdgeAlignments：缩放时用 RAF 调用时传 true，保留同上次已计算好的边对齐，避免重复计算和清空
  private calculate(
    e: any,
    isScaling: boolean = false,
    scalingCorner?: string,
    options?: { skipEdgeAlignments?: boolean }
  ) {
    if (!this.enabled) return;

    this.spacings = [];
    this.sizeAlignments = []; // 清空尺寸对齐
    if (!options?.skipEdgeAlignments) this.edgeAlignments = []; // 缩放 RAF 路径不清空，用同步计算好的
    const activeObj = e.target;
    if (!activeObj) return;

    // 2026-09-13 chenweihua：静物 AABB 只在缓存建立时取一次；拖动帧不再对静物 getBoundingRect
    this.ensureScaleCache(activeObj);

    const beforeLen = this.cachedTargetObjects!.length;
    this.cachedTargetObjects = this.cachedTargetObjects!.filter(item => {
      try {
        return item.obj && item.obj.canvas !== undefined;
      } catch {
        return false;
      }
    });
    if (this.cachedTargetObjects.length !== beforeLen) {
      this.rebuildStaticGapsFromCache();
    }

    if (this.cachedTargetObjects.length === 0) return;
    if (!this.staticGapsCache || !this.objIndexMapCache) {
      this.rebuildStaticGapsFromCache();
    }

    const activeRect = activeObj.getBoundingRect();
    const aLeft = activeRect.left;
    const aTop = activeRect.top;
    const aRight = aLeft + (activeRect.width ?? 0);
    const aBottom = aTop + (activeRect.height ?? 0);

    // 20260318-陈伟华-功能1：计算当前移动元素与上下左右所有有重叠的元素之间的间距（保留原功能）
    for (const { obj: otherObj, rect: r } of this.cachedTargetObjects) {
      const oLeft = r.left;
      const oTop = r.top;
      const oRight = oLeft + (r.width ?? 0);
      const oBottom = oTop + (r.height ?? 0);

      // 垂直重叠区间（用于水平间距）
      const vOverlapTop = Math.max(aTop, oTop);
      const vOverlapBottom = Math.min(aBottom, oBottom);
      const hasVerticalOverlap = vOverlapBottom > vOverlapTop;
      const midY = hasVerticalOverlap ? (vOverlapTop + vOverlapBottom) / 2 : (aTop + aBottom) / 2;

      // 水平重叠区间（用于垂直间距）
      const hOverlapLeft = Math.max(aLeft, oLeft);
      const hOverlapRight = Math.min(aRight, oRight);
      const hasHorizontalOverlap = hOverlapRight > hOverlapLeft;
      const midX = hasHorizontalOverlap ? (hOverlapLeft + hOverlapRight) / 2 : (aLeft + aRight) / 2;

      // 左方：其他元素在活动元素左边
      if (oRight <= aLeft && hasVerticalOverlap) {
        const distance = aLeft - oRight;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          this.spacings.push({
            distance,
            x1: oRight,
            y1: midY,
            x2: aLeft,
            y2: midY,
            isHorizontal: true,
            obj1: otherObj,
            obj2: activeObj,
            gapRect: { left: oRight, top: vOverlapTop, width: distance, height: vOverlapBottom - vOverlapTop }
          });
        }
      }
      // 右方：其他元素在活动元素右边
      if (oLeft >= aRight && hasVerticalOverlap) {
        const distance = oLeft - aRight;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          this.spacings.push({
            distance,
            x1: aRight,
            y1: midY,
            x2: oLeft,
            y2: midY,
            isHorizontal: true,
            obj1: activeObj,
            obj2: otherObj,
            gapRect: { left: aRight, top: vOverlapTop, width: distance, height: vOverlapBottom - vOverlapTop }
          });
        }
      }
      // 上方：其他元素在活动元素上边
      if (oBottom <= aTop && hasHorizontalOverlap) {
        const distance = aTop - oBottom;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          this.spacings.push({
            distance,
            x1: midX,
            y1: oBottom,
            x2: midX,
            y2: aTop,
            isHorizontal: false,
            obj1: otherObj,
            obj2: activeObj,
            gapRect: { left: hOverlapLeft, top: oBottom, width: hOverlapRight - hOverlapLeft, height: distance }
          });
        }
      }
      // 下方：其他元素在活动元素下边
      if (oTop >= aBottom && hasHorizontalOverlap) {
        const distance = oTop - aBottom;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          this.spacings.push({
            distance,
            x1: midX,
            y1: aBottom,
            x2: midX,
            y2: oTop,
            isHorizontal: false,
            obj1: activeObj,
            obj2: otherObj,
            gapRect: { left: hOverlapLeft, top: aBottom, width: hOverlapRight - hOverlapLeft, height: distance }
          });
        }
      }
    }

    // 2026-09-13 chenweihua：功能2 增量——静物间距用缓存；活动相关已在上段；合并后同间距分组与全量扫描等价
    const addedPairs = new Set<string>();
    this.spacings.forEach(s => {
      addedPairs.add(this.getSpacingPairKey(s.obj1, s.obj2, s.isHorizontal));
    });
    if (this.staticGapsCache) {
      for (const g of this.staticGapsCache) {
        const key = this.getSpacingPairKey(g.obj1, g.obj2, g.isHorizontal);
        if (addedPairs.has(key)) continue;
        addedPairs.add(key);
        this.spacings.push(g);
      }
    }

    // 20260318-陈伟华-对同一对象对同一方向只保留一条间距线（中心线），避免左/中/右出现三条线
    const seenPairKeys = new Set<string>();
    this.spacings = this.spacings.filter(s => {
      const key = this.getSpacingPairKey(s.obj1, s.obj2, s.isHorizontal);
      if (seenPairKeys.has(key)) return false;
      seenPairKeys.add(key);
      return true;
    });

    // 统计所有间距中出现次数>=2的距离值，标记为相等间距
    const allSpacingDistances = this.spacings.map(s => Math.round(s.distance));
    const distanceCounts = new Map<number, number>();
    allSpacingDistances.forEach(dist => {
      if (dist > 0 && dist < 5000) {
        distanceCounts.set(dist, (distanceCounts.get(dist) || 0) + 1);
      }
    });
    const equalDistances = new Set<number>();
    distanceCounts.forEach((count, distance) => {
      if (count >= 2) equalDistances.add(distance);
    });
    this.spacings.forEach(spacing => {
      spacing.isEqualDistance = equalDistances.has(Math.round(spacing.distance));
    });

    // 不再限制显示数量，显示所有检测到的间距
    // if (this.spacings.length > this.maxSpacingsToShow) {
    //   this.spacings.sort((a, b) => a.distance - b.distance)
    //   this.spacings = this.spacings.slice(0, this.maxSpacingsToShow)
    // }

    // 计算尺寸对齐和边缘对齐（仅在调整大小时）
    if (isScaling) {
      this.calculateSizeAlignments(activeObj, activeRect);
      if (!options?.skipEdgeAlignments) this.calculateEdgeAlignments(activeObj, activeRect, scalingCorner);
    } else {
      // 移动时也要计算边缘对齐（检测所有边）
      this.calculateEdgeAlignmentDuringMove(activeObj);
    }

    // 20260317-陈伟华-新增，检测元素与工作区边缘的对齐和距离
    this.checkWorkSpaceAlignment(activeObj);

    // 检测并应用间距吸附
    this.applySpacingSnap(activeObj, allSpacingDistances);

    // 检测高度相近的元素对
    this.calculateHeightAlignments(activeObj, activeRect);

    // 20260317-陈伟华-优化：只在有实际内容或待渲染时渲染，减少不必要的渲染
    if (
      this._pendingRender ||
      this.spacings.length > 0 ||
      this.sizeAlignments.length > 0 ||
      this.heightAlignments.length > 0 ||
      this.edgeAlignments.length > 0
    ) {
      this.canvas.requestRenderAll();
      this._pendingRender = false; // 20260317-陈伟华-渲染后清除标记
    }
  }

  private applySpacingSnap(activeObj: FabricObject, allDistances: number[]) {
    if (allDistances.length < 2) return;

    // 优化：使用简单位计数而不是数组
    const distanceCounts = new Map<number, number>();
    allDistances.forEach(dist => {
      const rounded = Math.round(dist);
      distanceCounts.set(rounded, (distanceCounts.get(rounded) || 0) + 1);
    });

    // 找到最常见的间距值（有多个相同间距）
    let targetDistance: number | null = null;
    let maxCount = 0;

    for (const [distance, count] of distanceCounts) {
      if (count > 1 && count > maxCount) {
        maxCount = count;
        targetDistance = distance;
      }
    }

    // 如果找到相同间距，微调对象位置使其对齐到更精确的间距
    if (targetDistance !== null && this.spacings.length > 0) {
      const firstSpacing = this.spacings.find(
        s => Math.abs(Math.round(s.distance) - targetDistance!) <= this.snapTolerance
      );

      if (firstSpacing) {
        const currentDist = firstSpacing.distance;
        const offset = targetDistance - currentDist;

        if (Math.abs(offset) > 0.5 && Math.abs(offset) <= this.snapTolerance) {
          const newLeft = firstSpacing.isHorizontal ? (activeObj.left || 0) + offset : null;
          const newTop = firstSpacing.isHorizontal ? null : (activeObj.top || 0) + offset;

          // 2026-09-13 chenweihua：等间距吸附只提案，优先级低于对象对齐
          dragSnapCoordinator.proposeLeftTop(newLeft, newTop, 'spacing', activeObj);
          this.isSnapping = true;
          this.snapPosition = {
            left: newLeft ?? (activeObj.left || 0),
            top: newTop ?? (activeObj.top || 0)
          };
        }
      }
    } else {
      // 没有找到相同间距，清除吸附位置
      this.snapPosition = null;
    }
  }

  private clear() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.scaleRafId !== null) {
      cancelAnimationFrame(this.scaleRafId);
      this.scaleRafId = null;
    }
    this.lastScaleEvent = null;
    this.lastScaleCorner = undefined;
    if (this.clearTimer !== null) {
      clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }
    this.spacings = [];
    this.sizeAlignments = []; // 也要清空尺寸对齐
    this.heightAlignments = []; // 清空高度对齐
    this.edgeAlignments = []; // 清空边缘对齐
    this.workSpaceAlignments = []; // 20260317-陈伟华-清空工作区边缘对齐
    this.needsUpdate = false;
    this.lastMoveEvent = null;
    this.snapPosition = null;
    this.stablePosition = null;
    this.activeObject = null;
    this.isSnapping = false;
    this.lastStableTime = 0;
  }

  // 20260318-陈伟华-仅在 before:render 时清空上一帧绘制的间距/对齐线层，避免在 after:render 中 clearRect 抹掉 Fabric 刚画的选中区域导致间距不显示
  private _clearSpacingLayer() {
    if (!this._spacingDirty) return;
    this._spacingDirty = false;
    this.canvas.clearContext(this.canvas.getTopContext());
  }

  private render() {
    if (!this.enabled || this.isRendering) return;

    const hasContent =
      this.spacings.length > 0 ||
      this.sizeAlignments.length > 0 ||
      this.edgeAlignments.length > 0 ||
      this.workSpaceAlignments.length > 0 ||
      this.heightAlignments.length > 0;
    // 有待显示内容时必须每帧都画，否则 before:render 已清空上一帧，节流会导致本帧不画 间距数字不显示
    const now = Date.now();
    if (!hasContent && now - this.lastRenderTime < this.renderThrottle) return;
    this.lastRenderTime = now;
    this.isRendering = true;

    const ctx = this.canvas.getTopContext();
    const vpt = this.canvas.viewportTransform;
    if (!vpt) {
      this.isRendering = false;
      return;
    }

    ctx.save();
    // 20260318-陈伟华-不再在这里 clearRect，避免抹掉 Fabric 选中区域；清空逻辑已移至 before:render 的 _clearSpacingLayer

    // 同时渲染尺寸对齐线、通用间距线和高度对齐
    if (this.sizeAlignments.length > 0) {
      this.renderSizeAlignments(ctx, vpt);
    }
    if (this.spacings.length > 0) {
      // 渲染通用间距线
      this.renderSpacings(ctx, vpt);
    }
    if (this.edgeAlignments.length > 0) {
      this.renderEdgeAlignments(ctx, vpt);
    }
    // 20260317-陈伟华-新增，渲染工作区边界对齐信息
    if (this.workSpaceAlignments.length > 0) {
      this.renderWorkSpaceAlignments(ctx, vpt);
    }
    if (this.heightAlignments.length > 0) {
      // 渲染高度对齐高亮
      this.renderHeightAlignments(ctx, vpt);
    }
    // 20260318-陈伟华-每帧有绘制内容，标记 dirty，下一帧 before:render 时再清空，保持选中区域与间距层不互斥
    if (
      this.spacings.length > 0 ||
      this.sizeAlignments.length > 0 ||
      this.edgeAlignments.length > 0 ||
      this.workSpaceAlignments.length > 0 ||
      this.heightAlignments.length > 0
    ) {
      this._spacingDirty = true;
    }

    ctx.restore();
    this.isRendering = false;
  }

  // 20260318-陈伟华-渲染间距线：每条都显示数值；相同间距（含 2个 及以上）全部用参考线格式。紫色条填充数值，明显示标记；移动元素间距用蓝色
  // 20260318-陈伟华-渲染间距线：每条都显示数值；相同间距（含 2个 及以上）全部用参考线格式。紫色条填充数值，明显示标记；移动元素间距用蓝色
  private renderSpacings(ctx: CanvasRenderingContext2D, vpt: any) {
    const spacingsToRender = this.spacings;

    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 20260318-陈伟华-判断是否是移动元素与其他元素的间距
    const activeObj = this.activeObject;

    // 20260318-陈伟华-获取所有对象用于计算颜色索引
    const allObjects = this.canvas.getObjects();
    // 20260318-陈伟华-同一间隔只画一条线（中心线）：用几何位置去重，避免对象引用/索引不一致时仍出多条线
    const drawnGeoKeys = new Set<string>();

    spacingsToRender.forEach(spacing => {
      const spacingMidX = (spacing.x1 + spacing.x2) / 2;
      const spacingMidY = (spacing.y1 + spacing.y2) / 2;
      const spacingDist = Math.round(Number(spacing.distance));
      const geoKey = `${spacing.isHorizontal ? 'H' : 'V'}_${Math.round(spacingMidX)}_${Math.round(spacingMidY)}_${spacingDist}`;
      if (drawnGeoKeys.has(geoKey)) return;
      drawnGeoKeys.add(geoKey);
      const p1 = util.transformPoint(new Point(spacing.x1, spacing.y1), vpt);
      const p2 = util.transformPoint(new Point(spacing.x2, spacing.y2), vpt);
      const isEqualDistance = spacing.isEqualDistance || false;
      // 20260318-陈伟华-判断是否是移动元素与其他元素的间距
      const isActiveSpacing = activeObj && (spacing.obj1 === activeObj || spacing.obj2 === activeObj);
      // 20260318-陈伟华-根据类型选择颜色：移动元素间距用不同颜色区分（无背景），工作区相同间距根据距离值分配不同灰色
      let mainColor = this.normalColor;
      let bgColor = 'transparent';
      let lineWidth = 1;
      let fontSize = '12px Arial';
      let textColor = '#333333';

      if (isEqualDistance) {
        // 20260318-陈伟华-根据距离值（45px、50px、60px等）分配不同颜色，同一距离值显示相同颜色
        const distKey = Math.round(spacing.distance);
        const colorIndex = distKey % this.equalSpacingColors.length;
        const colorPair = this.equalSpacingColors[colorIndex];
        mainColor = colorPair.color;
        bgColor = colorPair.bg;
        lineWidth = 2;
        fontSize = 'bold 14px Arial';
        textColor = colorPair.color;
      }

      // 20260327-陈伟华-优先保留 isEqualDistance 的专属配色（同一距离值全用统一颜色+条带），
      // 仅对「非等距」的移动中间间距才用 activeSpacingColors 区分
      if (isActiveSpacing && !isEqualDistance) {
        // 移动元素间距（非等距）：用不同颜色区分不同元素（根据对象索引取色）
        const otherObj = spacing.obj1 === activeObj ? spacing.obj2 : spacing.obj1;
        const colorIndex = allObjects.indexOf(otherObj) % this.activeSpacingColors.length;
        mainColor = this.activeSpacingColors[colorIndex];
        bgColor = 'transparent';
        lineWidth = 2;
        fontSize = 'bold 14px Arial';
        textColor = mainColor;
      }
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.sqrt(dx * dx + dy * dy);

      // 20260318-陈伟华-相同间距（isEqualDistance）绘制底色填充：不只填充不加边，避免出现"上下边+中心线"三条线
      if (isEqualDistance) {
        const gapRect = spacing.gapRect;
        const hasValidGapRect = gapRect && gapRect.width > 0 && gapRect.height > 0;
        if (hasValidGapRect && gapRect) {
          const r = gapRect;
          const tl = util.transformPoint(new Point(r.left, r.top), vpt);
          const br = util.transformPoint(new Point(r.left + r.width, r.top + r.height), vpt);
          const w = br.x - tl.x;
          const h = br.y - tl.y;
          if (w > 0 && h > 0) {
            ctx.fillStyle = bgColor;
            ctx.fillRect(tl.x, tl.y, w, h);
          }
        } else {
          // 无 gapRect 时用条带
          const bandHalf = len >= 1 ? 8 : 4;
          const perpX = len >= 1 ? (-dy / len) * bandHalf : 0;
          const perpY = len >= 1 ? (dx / len) * bandHalf : 0;
          ctx.fillStyle = bgColor;
          ctx.beginPath();
          ctx.moveTo(p1.x + perpX, p1.y + perpY);
          ctx.lineTo(p2.x + perpX, p2.y + perpY);
          ctx.lineTo(p2.x - perpX, p2.y - perpY);
          ctx.lineTo(p1.x - perpX, p1.y - perpY);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 20260318-陈伟华-间距线：细线、不加端点
      ctx.strokeStyle = mainColor;
      ctx.lineWidth = lineWidth;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // 数值标签：法线标签方向略偏移到间距外侧，避免压元素边框造成"压的是谁呀"的困惑；统一白底深圆角框，明确是数量信息
      const labelOffset = 16;
      const perpNormX = len >= 1 ? -dy / len : 0;
      const perpNormY = len >= 1 ? dx / len : 0;
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const labelX = midX + perpNormX * labelOffset;
      const labelY = midY + perpNormY * labelOffset;

      const dist = Number(spacing.distance);
      const text = `${Number.isFinite(dist) ? Math.round(dist) : 0}px`;
      ctx.font = fontSize;
      const textWidth = ctx.measureText(text).width;
      const pad = 6;
      const h = 18;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
      ctx.fillRect(labelX - textWidth / 2 - pad, labelY - h / 2, textWidth + pad * 2, h);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(labelX - textWidth / 2 - pad, labelY - h / 2, textWidth + pad * 2, h);
      // 20260318-陈伟华-文字颜色用对应的主题色
      ctx.fillStyle = textColor;
      ctx.fillText(text, labelX, labelY);
    });
  }

  // 渲染高度对齐高亮
  private renderHeightAlignments(ctx: CanvasRenderingContext2D, vpt: any) {
    if (this.heightAlignments.length === 0) return;

    ctx.save();

    // 为每个高度对齐的元素对绘制高亮区域
    this.heightAlignments.forEach((alignment: HeightAlignmentInfo) => {
      const activeHeight = Math.round(alignment.rect1.height);
      const targetHeight = Math.round(alignment.rect2.height);
      const heightDiff = Math.abs(activeHeight - targetHeight);

      // 根据高度差异设置不同的样式
      if (heightDiff === 0) {
        // 完全相等：淡红色
        ctx.fillStyle = 'rgba(181, 243, 255, 0.35)';
        ctx.strokeStyle = '#FF69B4';
      } else if (heightDiff === 1) {
        // 相差1像素：黄色提示
        ctx.fillStyle = 'rgba(255, 235, 59, 0.15)'; // 黄色半透明
        ctx.strokeStyle = '#FFC107'; // 黄色
      } else if (heightDiff === 2) {
        // 相差2像素：橙色强提示
        ctx.fillStyle = 'rgba(255, 152, 0, 0.2)'; // 橙色半透明
        ctx.strokeStyle = '#FF9800'; // 橙色
      } else {
        // 相差3像素：淡黄色提示
        ctx.fillStyle = 'rgba(255, 193, 7, 0.15)'; // 淡黄色半透明
        ctx.strokeStyle = '#FFC107'; // 淡黄色
      }

      ctx.lineWidth = heightDiff === 2 ? 3 : 2; // 相差2像素时用更粗的线
      ctx.setLineDash([5, 3]); // 虚线边框

      // 高亮活动元素（正在移动的）
      const p1_1 = util.transformPoint(new Point(alignment.rect1.left, alignment.rect1.top), vpt);
      const p1_2 = util.transformPoint(
        new Point(alignment.rect1.left + alignment.rect1.width, alignment.rect1.top + alignment.rect1.height),
        vpt
      );

      ctx.fillRect(p1_1.x, p1_1.y, p1_2.x - p1_1.x, p1_2.y - p1_1.y);
      ctx.strokeRect(p1_1.x, p1_1.y, p1_2.x - p1_1.x, p1_2.y - p1_1.y);

      // 高亮目标对象（固定的，用更淡的颜色）
      if (heightDiff === 0) {
        ctx.fillStyle = 'rgba(255, 182, 193, 0.1)';
      } else if (heightDiff === 1) {
        ctx.fillStyle = 'rgba(255, 235, 59, 0.08)';
      } else if (heightDiff === 2) {
        ctx.fillStyle = 'rgba(255, 152, 0, 0.1)'; // 橙色更明显
      } else {
        ctx.fillStyle = 'rgba(255, 193, 7, 0.08)';
      }

      const p2_1 = util.transformPoint(new Point(alignment.rect2.left, alignment.rect2.top), vpt);
      const p2_2 = util.transformPoint(
        new Point(alignment.rect2.left + alignment.rect2.width, alignment.rect2.top + alignment.rect2.height),
        vpt
      );

      ctx.fillRect(p2_1.x, p2_1.y, p2_2.x - p2_1.x, p2_2.y - p2_1.y);
      ctx.strokeRect(p2_1.x, p2_1.y, p2_2.x - p2_1.x, p2_2.y - p2_1.y);

      // 在两个元素之间显示高度信息
      const midX = (p1_1.x + p2_2.x) / 2;
      const midY = Math.min(p1_1.y, p2_1.y) - 15; // 在元素上边显示
      ctx.font = heightDiff === 2 ? 'bold 16px Arial' : 'bold 14px Arial'; // 相差2像素时字体更大
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let text: string;
      if (heightDiff === 0) {
        text = `高度: ${alignment.height}px`;
      } else {
        text = `高度差 ${heightDiff}px (可吸附)`;
      }

      const textWidth = ctx.measureText(text).width;

      // 文字背景
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.fillRect(midX - textWidth / 2 - 5, midY - 9, textWidth + 10, 18);

      // 文字边框
      ctx.strokeStyle = heightDiff === 0 ? '#FF69B4' : heightDiff === 2 ? '#FF9800' : '#FFC107';
      ctx.lineWidth = heightDiff === 2 ? 2 : 1; // 相差2像素时边框更粗
      ctx.strokeRect(midX - textWidth / 2 - 5, midY - 9, textWidth + 10, 18);

      // 文字内容
      ctx.fillStyle = heightDiff === 0 ? '#FF1493' : heightDiff === 2 ? '#FF5722' : '#FF9800';
      ctx.fillText(text, midX, midY);
    });

    ctx.restore();
  }

  public get enabled(): boolean {
    return this._enabled;
  }

  // 检测高度相近的元素对
  private calculateHeightAlignments(activeObj: FabricObject, activeRect: any) {
    if (!this.cachedTargetObjects) return;

    this.heightAlignments = []; // 清空之前的高度对齐
    const activeHeight = Math.round(activeRect.height);

    // 检测所有与活动对象高度相近的其他对象（相差3像素内）
    this.cachedTargetObjects.forEach(item => {
      const obj = item.obj;
      const rect = item.rect;
      const objHeight = Math.round(rect.height);

      // 高度相近（相差像素内）- 用于吸附提示
      const heightDiff = Math.abs(activeHeight - objHeight);
      if (heightDiff <= 3 && activeHeight > 0 && objHeight > 0) {
        this.heightAlignments.push({
          obj1: activeObj,
          obj2: obj,
          height: objHeight, // 使用目标对象的高度作为参考
          rect1: activeRect,
          rect2: rect
        });
      }
    });
  }

  // 应用高度吸附
  private applyHeightSnap(activeObj: FabricObject, targetObj: FabricObject, targetHeight: number) {
    const currentHeight = Math.round(activeObj.getBoundingRect().height);
    const heightDiff = targetHeight - currentHeight;

    // 只在像素差1-3像素时进行吸附
    if (Math.abs(heightDiff) >= 1 && Math.abs(heightDiff) <= 3) {
      // 计算需要的scaleY来达到目标高度
      const scaleY = targetHeight / activeObj.height!;

      // 应用吸附
      activeObj.set({
        scaleY
      });
      activeObj.setCoords();

      // 标记正在吸附
      this.isSnapping = true;
    }
  }

  public set enabled(value: boolean) {
    this._enabled = value;
    if (!value) {
      this.clear();
    }
  }

  public dispose(): void {
    super.dispose();
    this.canvas.off(this.canvasEvents);
    window.removeEventListener('keydown', this.keydownHandler);
  }

  // 计算尺寸对齐
  private calculateSizeAlignments(activeObj: FabricObject, activeRect: any) {
    if (!this.cachedTargetObjects) return;

    const activeHeight = Math.round(activeRect.height);
    const activeWidth = Math.round(activeRect.width);

    this.cachedTargetObjects.forEach(item => {
      const obj = item.obj;
      const rect = item.rect;
      const objHeight = Math.round(rect.height);
      const objWidth = Math.round(rect.width);

      // 检查高度对齐（高度接近但未对齐，3-5像素时显示提示）
      const heightDiff = Math.abs(activeHeight - objHeight);
      if (heightDiff >= 3 && heightDiff <= 5 && activeHeight > 0 && objHeight > 0) {
        // 只显示中间一条线带数值
        this.sizeAlignments.push({
          type: 'height',
          value: heightDiff,
          targetObj: activeObj,
          alignObj: obj,
          line: {
            x1: Math.min(activeRect.left, rect.left),
            y1: activeRect.top + activeRect.height / 2,
            x2: Math.max(activeRect.left + activeRect.width, rect.left + rect.width),
            y2: activeRect.top + activeRect.height / 2
          }
        });
      }

      // 检查宽度对齐（宽度接近但未对齐，3-5像素时显示提示）
      const widthDiff = Math.abs(activeWidth - objWidth);
      if (widthDiff >= 3 && widthDiff <= 5 && activeWidth > 0 && objWidth > 0) {
        // 只显示中间一条线带数值
        this.sizeAlignments.push({
          type: 'width',
          value: widthDiff,
          targetObj: activeObj,
          alignObj: obj,
          line: {
            x1: activeRect.left + activeRect.width / 2,
            y1: Math.min(activeRect.top, rect.top),
            x2: activeRect.left + activeRect.width / 2,
            y2: Math.max(activeRect.top + activeRect.height, rect.top + rect.height)
          }
        });
      }
    });
  }

  // 计算缩放边缘对齐（在缩放时调用）
  // 20260317-陈伟华-计算缩放边缘对齐（在缩放时调用）- 当拖动元素边与其他元素边在一条线上时显示对齐线并吸附
  // 原理：检测被拖动边（左右或上下）的坐标是否接近其他元素对应的边坐标，接近时自动吸附到0px
  // 视觉反馈：未对齐时显示虚线，对齐后（0px）显示实线
  // 性能：使用Set去重、提前返回避免无效计算
  private calculateEdgeAlignments(activeObj: FabricObject, activeRect: any, corner?: string) {
    // 20260317-陈伟华-前置检查：当无corner或缓存对象时直接返回
    if (!corner || !this.cachedTargetObjects) return;
    const tolerance = 2; // 偏差值（像素），在此范围内视为接近并自动吸附
    const edges: { orientation: 'vertical' | 'horizontal'; value: number }[] = [];

    // 20260318-陈伟华-根据corner只检测对应的边，避免其他边共线导致位置意外变化
    // mr(右中)：只检测右边，固定左边缘
    // ml(左中)：只检测左边，固定右边缘
    // mt(上中)：只检测上边，固定下边缘
    // mb(下中)：只检测下边，固定上边缘
    // 四角拖动：检测两个对应的边
    if (corner === 'mr' || corner === 'mtr') {
      // 只检测右边
      edges.push({ orientation: 'vertical', value: activeRect.left + activeRect.width });
    } else if (corner === 'ml') {
      // 只检测左边
      edges.push({ orientation: 'vertical', value: activeRect.left });
    } else if (corner === 'mt') {
      // 只检测上边
      edges.push({ orientation: 'horizontal', value: activeRect.top });
    } else if (corner === 'mb') {
      // 只检测下边
      edges.push({ orientation: 'horizontal', value: activeRect.top + activeRect.height });
    } else {
      // 四角拖动或其他情况：检测所有边
      if (corner.includes('l')) {
        edges.push({ orientation: 'vertical', value: activeRect.left });
      }
      if (corner.includes('r')) {
        edges.push({ orientation: 'vertical', value: activeRect.left + activeRect.width });
      }
      if (corner.includes('t')) {
        edges.push({ orientation: 'horizontal', value: activeRect.top });
      }
      if (corner.includes('b')) {
        edges.push({ orientation: 'horizontal', value: activeRect.top + activeRect.height });
      }
    }
    if (edges.length === 0) return;

    // 20260317-陈伟华-去重key，避免重复添加相同对齐线
    const uniqueKeys = new Set<string>();
    const verticalMatches: { diff: number; coord: number }[] = [];
    const horizontalMatches: { diff: number; coord: number }[] = [];

    this.cachedTargetObjects.forEach(item => {
      const rect = item.rect;
      edges.forEach(edge => {
        if (edge.orientation === 'vertical') {
          // 20260317-陈伟华-检测纵向边（对象的左右边缘）是否与活动对象的边缘对齐
          const candidates = [rect.left, rect.left + rect.width];
          candidates.forEach(candidate => {
            const diff = candidate - edge.value;
            if (Math.abs(diff) <= tolerance) {
              const key = `v:${candidate}:${rect.top}-${rect.left + rect.width}`;
              if (uniqueKeys.has(key)) return;
              uniqueKeys.add(key);
              const y1 = Math.min(activeRect.top, rect.top) - 4;
              const y2 = Math.max(activeRect.top + activeRect.height, rect.top + rect.height) + 4;
              // 20260317-陈伟华-先添加为虚线（未对齐），只有吸附后才真在一条线上才显示实线
              this.edgeAlignments.push({
                orientation: 'vertical',
                coord: candidate,
                x1: candidate,
                y1,
                x2: candidate,
                y2,
                targetObj: activeObj,
                alignObj: item.obj,
                isSnapped: false
              });
              verticalMatches.push({ diff, coord: candidate });
            }
          });
        } else {
          // 20260317-陈伟华-检测水平边（对象的上下边缘）是否与活动对象的边缘对齐
          const candidates = [rect.top, rect.top + rect.height];
          candidates.forEach(candidate => {
            const diff = candidate - edge.value;
            if (Math.abs(diff) <= tolerance) {
              const key = `h:${candidate}:${rect.left}-${rect.left + rect.width}`;
              if (uniqueKeys.has(key)) return;
              uniqueKeys.add(key);
              const x1 = Math.min(activeRect.left, rect.left) - 4;
              const x2 = Math.max(activeRect.left + activeRect.width, rect.left + rect.width) + 4;
              // 20260317-陈伟华-先添加为虚线（未对齐），只有吸附后才真在一条线上才显示实线
              this.edgeAlignments.push({
                orientation: 'horizontal',
                coord: candidate,
                x1,
                y1: candidate,
                x2,
                y2: candidate,
                targetObj: activeObj,
                alignObj: item.obj,
                isSnapped: false
              });
              horizontalMatches.push({ diff, coord: candidate });
            }
          });
        }
      });
    });

    // 20260317-陈伟华-自动吸附：虚线实线出现即在偏差内，强制吸附到0px；用几像素判断哪条边靠近对齐线，只动该边、对边绝不
    // ========== DEBUG LOG（关闭以减少开销）==========
    const DEBUG = (..._args: any[]) => {};
    const _corner = (this.canvas as any)._currentTransform?.corner ?? 'unknown';

    // 根据 corner 判断拖动方向，而不是依赖 originX/originY
    // mr(右中) / mtr(右中，旋转) -> 固定左边缘，移动右边
    // ml(左中) -> 固定右边缘，移动左边
    // mt(上中) / mb(下中) -> 垂直方向同理
    const isDraggingRight = _corner === 'mr' || _corner === 'mtr';
    const isDraggingLeft = _corner === 'ml';
    const isDraggingTop = _corner === 'mt';
    const isDraggingBottom = _corner === 'mb';

    DEBUG('[EDGE-SNAP] corner=%s, isDraggingRight=%s, isDraggingLeft=%s', _corner, isDraggingRight, isDraggingLeft);

    // 每次都用最新的 boundingRect，不用传入的旧值
    const latestRect = activeObj.getBoundingRect();
    // 边界盒坐标（从最新的 activeRect 获取）
    const currentLeft = latestRect.left;
    const currentRight = latestRect.left + latestRect.width;
    const currentTop = latestRect.top;
    const currentBottom = latestRect.top + latestRect.height;
    // 原始尺寸
    const objWidth = (activeObj as any).width ?? latestRect.width;
    const objHeight = (activeObj as any).height ?? latestRect.height;

    // 关键：在拖动开始时保存原始边界，作为固定点，之后每帧都用这个固定值，避免边界不断异变
    // 用 _dragStartInfo 保存每帧的 currentLeft/currentRight 会导致边界不断异变
    // 正确做法：保存起始边界作为固定点，之后能用这个点计算
    if (!this._dragStartInfo) {
      this._dragStartInfo = {
        left: currentLeft,
        right: currentRight,
        top: currentTop,
        bottom: currentBottom
      };
    }
    const startLeft = this._dragStartInfo.left;
    const startRight = this._dragStartInfo.right;
    const startTop = this._dragStartInfo.top;
    const startBottom = this._dragStartInfo.bottom;

    DEBUG(
      '[EDGE-SNAP] START: objWidth=%s, objHeight=%s, currentLeft=%s, currentRight=%s, startLeft=%s, originX=%s',
      objWidth,
      objHeight,
      currentLeft,
      currentRight,
      startLeft,
      (activeObj as any).originX
    );
    // 直接从对象属性获取 center 点时的主坐标
    const objCenterY = activeObj.top;
    const objCenterX = activeObj.left;

    // DEBUG('[EDGE-SNAP] ====== START ======')
    // DEBUG('[EDGE-SNAP] corner=%s, originX=%s, originY=%s', _corner, originX, originY)
    // DEBUG('[EDGE-SNAP] BEFORE: left=%s, top=%s, scaleX=%s, scaleY=%s, objWidth=%s, objHeight=%s',
    //   activeObj.left, activeObj.top, activeObj.scaleX, activeObj.scaleY, objWidth, objHeight)
    // DEBUG('[EDGE-SNAP] BOUNDS(from getBoundingRect): left=%s, top=%s, width=%s, height=%s',
    //   currentLeft, currentRight, currentTop, currentBottom)
    // 用 boundingRect 验证
    // const beforeBounds = activeObj.getBoundingRect()
    // DEBUG('[EDGE-SNAP] BOUNDS(from getBoundingRect): left=%s, top=%s, width=%s, height=%s',
    //   beforeBounds.left, beforeBounds.top, beforeBounds.width, beforeBounds.height)
    // =================================

    // 垂直：选最小diff的那条对齐线，几像素判断是对齐左边还是右边
    if (verticalMatches.length > 0 && objWidth > 0) {
      const best = verticalMatches.reduce((prev, curr) => (Math.abs(curr.diff) < Math.abs(prev.diff) ? curr : prev));
      // DEBUG('[EDGE-SNAP] VERTICAL best: diff=%s, coord=%s', best.diff, best.coord)
      if (Math.abs(best.diff) > 0) {
        const snapLeft = Math.abs(best.coord - currentLeft) <= Math.abs(best.coord - currentRight);
        // DEBUG('[EDGE-SNAP] VERTICAL snapLeft=%s (leftDist=%s, rightDist=%s)',
        //   snapLeft, Math.abs(best.coord - currentLeft), Math.abs(best.coord - currentRight))
        DEBUG('[EDGE-SNAP] SNAP %s->%s isDraggingLeft=%s', _corner, best.coord.toFixed(1), isDraggingLeft);
        const updates: Record<string, number> = {};

        // 根据 corner 判断拖动方向
        // ml(拖动左边)，originX='right'，右边固定不变，左边移动
        // mr(拖动右边)，originX='left'，左边固定不变，右边移动
        // 关键：originX='left' 时 left=左边框坐标，originX='right' 时 left=右边框坐标
        // fabric.js 会自动保持边框不动，所以我们只需要调整 scaleX，不需要修改 left
        if (isDraggingLeft) {
          const nearTolerance = 4;
          const isNear = Math.abs(currentLeft - best.coord) <= nearTolerance;
          const shouldSnap = isNear && currentLeft > best.coord;
          if (!shouldSnap) {
            // 不吸附，不处理
          } else {
            const targetLeft = best.coord;
            const newWidth = startRight - targetLeft;
            if (newWidth <= 0) return;
            const newScaleX = newWidth / objWidth;
            const originX = (activeObj as any).originX || 'left';
            if (originX === 'right') {
              updates.left = startRight;
            } else if (originX === 'left') {
              updates.left = targetLeft;
            } else {
              updates.left = startRight - (objWidth * newScaleX) / 2;
            }
            updates.scaleX = newScaleX;
          }
        } else if (isDraggingRight) {
          const nearTolerance = 4;
          const isNear = Math.abs(currentRight - best.coord) <= nearTolerance;
          const shouldSnap = isNear && currentRight < best.coord;
          if (!shouldSnap) {
            // 不吸附，不处理
          } else {
            // 之初动量开始
            const targetRight = best.coord;
            const shouldSkipUpdates = !shouldSnap; // 超过阈值（已过吸附线），不再吸附，右边自拉动
            // const shouldSnapRight = currentRight <= best.coord + pastSnapTolerance
            // const targetRight = shouldSnapRight ? best.coord : currentRight
            const newWidth = targetRight - startLeft;
            if (newWidth <= 0) return;
            const newScaleX = newWidth / objWidth;
            const originX = (activeObj as any).originX || 'left';
            if (originX === 'left') {
              updates.left = startLeft;
            } else if (originX === 'right') {
              updates.left = targetRight;
            } else {
              updates.left = startLeft + (objWidth * newScaleX) / 2;
            }
            updates.scaleX = newScaleX;
          }
        } else {
          // 其他情况（四角拖动或center origin）：根据几像素判断吸附，保持边框不动
          if (snapLeft) {
            // 吸附左边：左边框到 best.coord，保持右边 currentRight 不动
            const newWidth = currentRight - best.coord;
            if (newWidth <= 0) return;
            const newScaleX = newWidth / objWidth;
            // 保持右边不动：left + objWidth * scaleX / 2 = currentRight
            // => left = currentRight - objWidth * scaleX / 2
            const fixedLeft = currentRight - (objWidth * newScaleX) / 2;
            updates.left = fixedLeft;
            updates.scaleX = newScaleX;
            DEBUG(
              '[EDGE-SNAP] CENTER-SNAP-LEFT: newWidth=%s, newScaleX=%s, fixedLeft=%s',
              newWidth,
              newScaleX,
              fixedLeft
            );
          } else {
            // 吸附右边：右边框到 best.coord，保持左边 currentLeft 不动
            const newWidth = best.coord - currentLeft;
            if (newWidth <= 0) return;
            const newScaleX = newWidth / objWidth;
            // 保持左边不动：left + objWidth * scaleX / 2 = currentLeft
            // => left = currentLeft - objWidth * scaleX / 2
            const fixedLeft = currentLeft - (objWidth * newScaleX) / 2;
            updates.left = fixedLeft;
            updates.scaleX = newScaleX;
            DEBUG(
              '[EDGE-SNAP] CENTER-SNAP-RIGHT: newWidth=%s, newScaleX=%s, fixedLeft=%s',
              newWidth,
              newScaleX,
              fixedLeft
            );
          }
        }
        activeObj.set(updates);
        activeObj.setCoords();
        this._pendingRender = true;
      }
    }

    // 水平：几像素判断是吸附上边还是下边，根据 corner 判断拖动方向，确保边框绝对不动
    if (horizontalMatches.length > 0 && objHeight > 0) {
      const best = horizontalMatches.reduce((prev, curr) => (Math.abs(curr.diff) < Math.abs(prev.diff) ? curr : prev));
      // DEBUG('[EDGE-SNAP] HORIZONTAL best: diff=%s, coord=%s', best.diff, best.coord)
      if (Math.abs(best.diff) > 0) {
        const snapTop = Math.abs(best.coord - currentTop) <= Math.abs(best.coord - currentBottom);
        DEBUG('[EDGE-SNAP] SNAP %s->%s isDraggingTop=%s', _corner, best.coord.toFixed(1), isDraggingTop);
        const updates: Record<string, number> = {};

        // 根据 corner 判断拖动方向
        // mt(拖动上边)，originY='bottom'，下边框固定不动，上边移动
        // mb(拖动下边)，originY='top'，上边框固定不动，下边移动
        // 关键：originY='bottom' 时 top=下边框坐标，originY='top' 时 top=上边框坐标
        if (isDraggingTop) {
          // 拖动上边框：下边框固定 startBottom；上边（被拖的边）仅接近对齐线时吸附，拖过线后完全自拉不动
          const nearTolerance = 4;
          const isNear = Math.abs(currentTop - best.coord) <= nearTolerance;
          // 只有在上边从下往上接近对齐线时才吸附（currentTop < best.coord 表示在下）
          const shouldSnap = isNear && currentTop < best.coord;
          if (!shouldSnap) {
            // 不吸附时，不处理，让 fabric.js 正常处理
          } else {
            const targetTop = best.coord;
            const newHeight = startBottom - targetTop;
            if (newHeight <= 0) return;
            const newScaleY = newHeight / objHeight;
            const originY = (activeObj as any).originY || 'top';
            if (originY === 'bottom') {
              updates.top = startBottom;
            } else if (originY === 'top') {
              updates.top = targetTop;
            } else {
              updates.top = startBottom - (objHeight * newScaleY) / 2;
            }
            updates.scaleY = newScaleY;
          }
          DEBUG('[EDGE-SNAP] TOP-DRAG: shouldSnap=%s', shouldSnap);
        } else if (isDraggingBottom) {
          // 拖动下边框：上边框固定 startTop；下边（被拖的边）仅接近对齐线时吸附，拖过线后完全自拉不动
          const nearTolerance = 4;
          const isNear = Math.abs(currentBottom - best.coord) <= nearTolerance;
          // 只有在下边从下往上接近对齐线时才吸附（currentBottom > best.coord 表示在下）
          const shouldSnap = isNear && currentBottom > best.coord;
          if (!shouldSnap) {
            // 不吸附时，不处理，让 fabric.js 正常处理
          } else {
            const targetBottom = best.coord;
            const newHeight = targetBottom - startTop;
            if (newHeight <= 0) return;
            const newScaleY = newHeight / objHeight;
            const originY = (activeObj as any).originY || 'top';
            if (originY === 'top') {
              updates.top = startTop;
            } else if (originY === 'bottom') {
              updates.top = targetBottom;
            } else {
              updates.top = startTop + (objHeight * newScaleY) / 2;
            }
            updates.scaleY = newScaleY;
          }
          DEBUG('[EDGE-SNAP] BOTTOM-DRAG: shouldSnap=%s', shouldSnap);
        } else {
          // 其他情况（四角拖动或center origin）：根据几像素判断吸附，保持边框不动
          if (snapTop) {
            // 吸附上边：上边框到 best.coord，保持下边框 startBottom 不动
            const newHeight = startBottom - best.coord;
            if (newHeight <= 0) return;
            const newScaleY = newHeight / objHeight;
            const fixedTop = startBottom - (objHeight * newScaleY) / 2;
            updates.top = fixedTop;
            updates.scaleY = newScaleY;
            DEBUG(
              '[EDGE-SNAP] CENTER-SNAP-TOP: newHeight=%s, newScaleY=%s, fixedTop=%s',
              newHeight,
              newScaleY,
              fixedTop
            );
          } else {
            // 吸附下边：下边框到 best.coord，保持上边框 startTop 不动
            const newHeight = best.coord - startTop;
            if (newHeight <= 0) return;
            const newScaleY = newHeight / objHeight;
            const fixedTop = startTop - (objHeight * newScaleY) / 2;
            updates.top = fixedTop;
            updates.scaleY = newScaleY;
            DEBUG(
              '[EDGE-SNAP] CENTER-SNAP-BOTTOM: newHeight=%s, newScaleY=%s, fixedTop=%s',
              newHeight,
              newScaleY,
              fixedTop
            );
          }
        }
        activeObj.set(updates);
        activeObj.setCoords();
        this._pendingRender = true;

        // // ========== DEBUG LOG ==========
        // // 验证设置后的边界
        // const afterBounds = activeObj.getBoundingRect()
        // DEBUG('[EDGE-SNAP] AFTER obj: left=%s, top=%s, scaleX=%s, scaleY=%s',
        //   activeObj.left, activeObj.top, activeObj.scaleX, activeObj.scaleY)
        // DEBUG('[EDGE-SNAP] AFTER bounds: left=%s, top=%s, width=%s, height=%s',
        //   afterBounds.left, afterBounds.top, afterBounds.width, afterBounds.height)
        // DEBUG('[EDGE-SNAP] TOP-MOVED? beforeTop=%s, afterTop=%s, delta=%s',
        //   beforeBounds.top, afterBounds.top, afterBounds.top - beforeBounds.top)
        // DEBUG('[EDGE-SNAP] ====== END ======')
        // ================================
      }
    } else {
      // DEBUG('[EDGE-SNAP] No horizontal matches, skip snap')
    }

    // 20260317-陈伟华-只有吸附后真正在一条线上（边缘为0px）时才显示实线
    // 逻辑：获取吸附后的边界，检查是否与对齐线的坐标完全相等
    // 使用小容差（0.1px）来判断"等于0"，考虑浮点精度问题
    const snappedRect = activeObj.getBoundingRect();
    const zeroTolerance = 0.1; // 0.1px内视为1px（考虑浮点精度问题）

    this.edgeAlignments.forEach(a => {
      if (a.orientation === 'vertical') {
        // 检查吸附后是否真正在垂直对齐线上（左边缘或右边与coord完全相等）
        const currentLeft = snappedRect.left;
        const currentRight = snappedRect.left + snappedRect.width;
        // 只有当对象的左边缘或右边与对齐线的坐标在0.1px内时才显示实线
        const leftOnLine = Math.abs(a.coord - currentLeft) <= zeroTolerance;
        const rightOnLine = Math.abs(a.coord - currentRight) <= zeroTolerance;
        a.isSnapped = leftOnLine || rightOnLine;
      } else {
        // 检查吸附后是否真正在水平对齐线上（上边缘或下边与coord完全相等）
        const currentTop = snappedRect.top;
        const currentBottom = snappedRect.top + snappedRect.height;
        // 只有当对象的上边缘或下边与对齐线的坐标在0.1px内时才显示实线
        const topOnLine = Math.abs(a.coord - currentTop) <= zeroTolerance;
        const bottomOnLine = Math.abs(a.coord - currentBottom) <= zeroTolerance;
        a.isSnapped = topOnLine || bottomOnLine;
      }
    });
  }

  /** 吸附后物体已移动，用当前 rect 更新边缘对齐线的端点，避免线画在旧位置产生色差 */
  private refreshEdgeAlignmentLineGeometry(activeObj: FabricObject) {
    if (this.edgeAlignments.length === 0) return;
    const newRect = activeObj.getBoundingRect();
    this.edgeAlignments.forEach(a => {
      const other = this.cachedTargetObjects?.find(item => item.obj === a.alignObj);
      const otherRect = other?.rect ?? (a.alignObj as FabricObject).getBoundingRect?.();
      if (!otherRect) return;
      if (a.orientation === 'vertical') {
        a.y1 = Math.min(newRect.top, otherRect.top) - 4;
        a.y2 = Math.max(newRect.top + newRect.height, otherRect.top + (otherRect.height || 0)) + 4;
      } else {
        a.x1 = Math.min(newRect.left, otherRect.left) - 4;
        a.x2 = Math.max(newRect.left + newRect.width, otherRect.left + (otherRect.width || 0)) + 4;
      }
    });
  }

  // 移动时计算边缘对齐 - 优化版本，用于显示对齐线，并自动吸附
  // 20260317-陈伟华-修复：添加自动吸附逻辑，让用户在拖动一边与另一元素一边对齐时自动吸附到0px
  private calculateEdgeAlignmentDuringMove(activeObj: FabricObject, shouldRender: boolean = true) {
    if (!this.cachedTargetObjects) return;

    const activeRect = activeObj.getBoundingRect();
    const tolerance = 2;
    const zeroTolerance = 0.1;
    const uniqueKeys = new Set<string>();

    // 清空之前的边缘对齐
    this.edgeAlignments = [];

    // 20260317-陈伟华-新增，记录需要吸附的偏移量（记录最小偏移，优先吸附最近的边）
    let snapOffsetX = 0;
    let snapOffsetY = 0;
    let hasVerticalSnap = false;
    let hasHorizontalSnap = false;
    let minAbsOffsetX = Infinity;
    let minAbsOffsetY = Infinity;

    // 检测所有边缘的对齐
    const activeEdges = [
      { orientation: 'vertical' as const, value: activeRect.left, edge: 'left' },
      { orientation: 'vertical' as const, value: activeRect.left + activeRect.width, edge: 'right' },
      { orientation: 'horizontal' as const, value: activeRect.top, edge: 'top' },
      { orientation: 'horizontal' as const, value: activeRect.top + activeRect.height, edge: 'bottom' }
    ];

    activeEdges.forEach(edge => {
      this.cachedTargetObjects!.forEach(item => {
        const rect = item.rect;
        if (edge.orientation === 'vertical') {
          const candidates = [rect.left, rect.left + rect.width];
          candidates.forEach(candidate => {
            const diff = candidate - edge.value;
            // 20260317-陈伟华-优化：在偏差范围内（2px）就进行吸附，而非仅显示对齐线
            if (Math.abs(diff) <= tolerance) {
              const key = `v:${candidate}:${rect.top}`;
              if (uniqueKeys.has(key)) return;
              uniqueKeys.add(key);

              const y1 = Math.min(activeRect.top, rect.top) - 4;
              const y2 = Math.max(activeRect.top + activeRect.height, rect.top + rect.height) + 4;

              // 20260317-陈伟华-检测是否已对齐（偏移为0）
              const currentLeft = activeRect.left;
              const currentRight = activeRect.left + activeRect.width;
              const leftOnLine = Math.abs(candidate - currentLeft) <= zeroTolerance;
              const rightOnLine = Math.abs(candidate - currentRight) <= zeroTolerance;
              const isSnapped = leftOnLine || rightOnLine;

              // 20260317-陈伟华-如果还未对齐且在偏差范围内，计算吸附偏移量（保存最小偏移，优先吸附最近的边）
              if (!isSnapped && Math.abs(diff) > zeroTolerance) {
                if (Math.abs(diff) < minAbsOffsetX) {
                  minAbsOffsetX = Math.abs(diff);
                  snapOffsetX = diff;
                  hasVerticalSnap = true;
                }
              }

              this.edgeAlignments.push({
                orientation: 'vertical',
                coord: candidate,
                x1: candidate,
                y1,
                x2: candidate,
                y2,
                targetObj: activeObj,
                alignObj: item.obj,
                isSnapped
              });
            }
          });
        } else {
          const candidates = [rect.top, rect.top + rect.height];
          candidates.forEach(candidate => {
            const diff = candidate - edge.value;
            // 20260317-陈伟华-优化：在偏差范围内（2px）就进行吸附，而非仅显示对齐线
            if (Math.abs(diff) <= tolerance) {
              const key = `h:${candidate}:${rect.left}`;
              if (uniqueKeys.has(key)) return;
              uniqueKeys.add(key);

              const x1 = Math.min(activeRect.left, rect.left) - 4;
              const x2 = Math.max(activeRect.left + activeRect.width, rect.left + rect.width) + 4;

              // 20260317-陈伟华-检测是否已对齐（偏移为0）
              const currentTop = activeRect.top;
              const currentBottom = activeRect.top + activeRect.height;
              const topOnLine = Math.abs(candidate - currentTop) <= zeroTolerance;
              const bottomOnLine = Math.abs(candidate - currentBottom) <= zeroTolerance;
              const isSnapped = topOnLine || bottomOnLine;

              // 20260317-陈伟华-如果还未对齐且在偏差范围内，计算吸附偏移量（保存最小偏移，优先吸附最近的边）
              if (!isSnapped && Math.abs(diff) > zeroTolerance) {
                if (Math.abs(diff) < minAbsOffsetY) {
                  minAbsOffsetY = Math.abs(diff);
                  snapOffsetY = diff;
                  hasHorizontalSnap = true;
                }
              }

              this.edgeAlignments.push({
                orientation: 'horizontal',
                coord: candidate,
                x1,
                y1: candidate,
                x2,
                y2: candidate,
                targetObj: activeObj,
                alignObj: item.obj,
                isSnapped
              });
            }
          });
        }
      });
    });

    // 2026-09-13 chenweihua：边对齐与 Guide 同级优先级，只提案不直接 set
    if (hasVerticalSnap && snapOffsetX !== 0) {
      dragSnapCoordinator.proposeX((activeObj.left || 0) + snapOffsetX, 'guide', activeObj);
    }
    if (hasHorizontalSnap && snapOffsetY !== 0) {
      dragSnapCoordinator.proposeY((activeObj.top || 0) + snapOffsetY, 'guide', activeObj);
    }

    // 如果有吸附操作，标记待渲染
    if (hasVerticalSnap || hasHorizontalSnap) {
      this._pendingRender = true;
    }

    // 如果需要渲染，这里不做，由calculate统一渲染
  }

  // 渲染尺寸对齐线
  private renderSizeAlignments(ctx: CanvasRenderingContext2D, vpt: any) {
    if (this.sizeAlignments.length === 0) return;

    ctx.save();
    ctx.strokeStyle = '#FF9800'; // 橙色
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 3]);

    // 直接渲染每条线，现在每条线都带数值
    this.sizeAlignments.forEach((alignment: SizeAlignmentInfo) => {
      const p1 = util.transformPoint(new Point(alignment.line.x1, alignment.line.y1), vpt);
      const p2 = util.transformPoint(new Point(alignment.line.x2, alignment.line.y2), vpt);

      // 绘制线段
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // 显示数值标签
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const text = `-${alignment.value}px`;

      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const textWidth = ctx.measureText(text).width;

      // 标签向上偏移，避免被线段压住
      const labelOffset = 20;
      ctx.fillStyle = 'rgba(255, 152, 0, 0.1)'; // 橙色背景
      ctx.fillRect(midX - textWidth / 2 - 4, midY - labelOffset - 8, textWidth + 8, 16);

      ctx.fillStyle = '#FF9800'; // 橙色文字
      ctx.fillText(text, midX, midY - labelOffset);
    });

    ctx.restore();
  }

  // 20260317-陈伟华-渲染缩放边缘对齐线 - 未对齐显示蓝色虚线，已对齐显示蓝色实线
  // 20260318-陈伟华-边缘对齐线只画线不加端点，避免与间距线端点冲突 边界清色（对齐线表对齐偏0）
  private renderEdgeAlignments(ctx: CanvasRenderingContext2D, vpt: any) {
    if (this.edgeAlignments.length === 0) return;

    ctx.save();
    ctx.strokeStyle = '#03A9F4'; // 蓝色对齐线
    ctx.lineWidth = 2;

    this.edgeAlignments.forEach(alignment => {
      ctx.setLineDash(alignment.isSnapped ? [] : [6, 2]);

      const p1 = util.transformPoint(new Point(alignment.x1, alignment.y1), vpt);
      const p2 = util.transformPoint(new Point(alignment.x2, alignment.y2), vpt);

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    });

    ctx.restore();
  }

  // 20260317-陈伟华-新增，渲染工作区边界对齐信息 - 显示元素在工作区中间时，边到工作区边缘的距离
  // 性能：使用Canvas状态保存恢复、提前返回避免无效绘制
  private renderWorkSpaceAlignments(ctx: CanvasRenderingContext2D, vpt: any) {
    if (this.workSpaceAlignments.length === 0) return;

    ctx.save();
    ctx.strokeStyle = '#2196F3'; // 蓝色对齐线
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 2]); // 虚线

    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    this.workSpaceAlignments.forEach(alignment => {
      const p1 = util.transformPoint(new Point(alignment.x1, alignment.y1), vpt);
      const p2 = util.transformPoint(new Point(alignment.x2, alignment.y2), vpt);

      // 绘制对齐线
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // 计算中点坐标
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;

      // 显示距离数值（20260317-陈伟华-修复 NaNpx：若 distance 非数则显示 0）
      const dist = Number(alignment.distance);
      const text = `${Number.isFinite(dist) ? Math.round(dist) : 0}px`;

      // 文字背景
      const textWidth = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.fillRect(midX - textWidth / 2 - 4, midY - 8, textWidth + 8, 16);

      // 文字边框
      ctx.strokeStyle = '#2196F3';
      ctx.lineWidth = 1;
      ctx.strokeRect(midX - textWidth / 2 - 4, midY - 8, textWidth + 8, 16);

      // 文字内容
      ctx.fillStyle = '#2196F3';
      ctx.fillText(text, midX, midY);
    });

    ctx.restore();
  }
}
