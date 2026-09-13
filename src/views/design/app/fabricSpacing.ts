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
  /**
   * 2026-09-14 chenweihua：calculate 落盘时的活动元素 AABB。
   * after:render 用实时 AABB 与之做差，O(辅助线) 平移对齐，杜绝粉框/间距线落后真元素。
   */
  private overlayBasisRect: { left: number; top: number; width: number; height: number } | null = null;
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
  /** 2026-09-14 chenweihua：当前缩放手势角点 */
  private _scaleCorner: string | null = null;
  /** 缩放固定边漂移告警阈值（px） */
  private static readonly SCALE_FIXED_EDGE_EPS = 0.5;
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
      // 2026-09-14 chenweihua：中边用 changeWidth/Height 触发的是 resizing，必须同源钉三边
      'object:resizing': this.onObjectScaling.bind(this),
      'object:modified': this.onObjectModified.bind(this),
      // 2026-09-14 chenweihua：缩放开始前锁 coordinator、记下固定边 AABB
      'before:transform': this.onBeforeTransformScaleGuard.bind(this),
      'mouse:down': this.onMouseDownCaptureStart.bind(this),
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

    // 2026-09-14 chenweihua：移动中禁止 Shift 直接改 scaleY（会整块跳）；高度吸附仅作显示由 calculate 处理
    if (e.shiftKey) {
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

    // 2026-09-14 chenweihua：移动中禁止在此直接 set scale/left（会与 Fabric 拖拽+coordinator 抢位 → 跳动）
    // 高度/间距吸附改由 calculate → dragSnapCoordinator 一帧决议；此处只刷新边对齐缓存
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
    const corner = e.transform?.corner ?? (this.canvas as any)._currentTransform?.corner ?? this._scaleCorner;

    dragSnapCoordinator.setScalingLock(true);

    const before = {
      left: activeObj.left,
      top: activeObj.top,
      scaleX: activeObj.scaleX,
      scaleY: activeObj.scaleY
    };
    const beforeBounds = activeObj.getBoundingRect();

    // 若尚未记下起始 AABB，禁止用已缩放帧兜底钉边（会钉错）；仅记日志
    if (!this._dragStartInfo) {
      console.warn('[SCALE-GUARD] missing start bounds on scaling frame', { corner, before, beforeBounds });
    } else {
      this.enforceFixedEdgesDuringScale(activeObj, corner, this._dragStartInfo);
    }

    const afterPin = activeObj.getBoundingRect();
    console.log('[SCALE-GUARD] scaling frame', {
      corner,
      before,
      beforeBounds: {
        left: beforeBounds.left,
        top: beforeBounds.top,
        width: beforeBounds.width,
        height: beforeBounds.height
      },
      start: this._dragStartInfo,
      afterPin: {
        left: afterPin.left,
        top: afterPin.top,
        width: afterPin.width,
        height: afterPin.height
      },
      objLeftTop: { left: activeObj.left, top: activeObj.top }
    });

    // 只画对齐线，不改 scale
    this.ensureScaleCache(activeObj);
    if (this.cachedTargetObjects && this.cachedTargetObjects.length > 0) {
      this.edgeAlignments = [];
      const activeRect = activeObj.getBoundingRect();
      this.calculateEdgeAlignments(activeObj, activeRect, corner);
      this.refreshEdgeAlignmentLineGeometry(activeObj);
      this.spacings = [];
      this.sizeAlignments = [];
      this.heightAlignments = [];
      this.workSpaceAlignments = [];
      const live = activeObj.getBoundingRect();
      this.overlayBasisRect = {
        left: live.left,
        top: live.top,
        width: live.width ?? 0,
        height: live.height ?? 0
      };
      this._pendingRender = true;
    }
  }

  /**
   * 2026-09-14 chenweihua：拖中边时另外三边绝对不动；拖角时对角固定。
   * 中边：锁死对边 + 两条垂直边（恢复另一轴尺寸 + 钉 AABB）。
   */
  private enforceFixedEdgesDuringScale(
    activeObj: FabricObject,
    corner: string | undefined,
    start: { left: number; right: number; top: number; bottom: number }
  ) {
    if (!corner || corner === 'mtr') return;

    const isMidH = corner === 'ml' || corner === 'mr';
    const isMidV = corner === 'mt' || corner === 'mb';
    const startW = start.right - start.left;
    const startH = start.bottom - start.top;

    // —— 中边：只允许一条边动，其余三边钉死 ——
    if (isMidH || isMidV) {
      let r = activeObj.getBoundingRect();

      if (isMidH) {
        // 改宽：高度、顶、底必须等于起始值
        const liveH = r.height || 1;
        if (Math.abs(liveH - startH) > 1e-4) {
          const factor = startH / liveH;
          activeObj.set({ scaleY: (activeObj.scaleY || 1) * factor });
          activeObj.setCoords();
          r = activeObj.getBoundingRect();
          console.warn('[SCALE-GUARD] mid-H restore height', { corner, liveH, startH, factor });
        }
        let dx = 0;
        const dy = start.top - r.top;
        if (corner === 'mr') dx = start.left - r.left;
        else dx = start.right - (r.left + r.width);
        if (dx !== 0 || dy !== 0) {
          if (Math.abs(dx) > FabricSpacing.SCALE_FIXED_EDGE_EPS || Math.abs(dy) > FabricSpacing.SCALE_FIXED_EDGE_EPS) {
            console.warn('[SCALE-GUARD] mid-H pin 3 edges', { corner, dx, dy, start, live: r });
          }
          activeObj.set({
            left: (activeObj.left || 0) + dx,
            top: (activeObj.top || 0) + dy
          });
          activeObj.setCoords();
        }
      } else {
        // 改高：宽度、左、右必须等于起始值
        const liveW = r.width || 1;
        if (Math.abs(liveW - startW) > 1e-4) {
          const factor = startW / liveW;
          activeObj.set({ scaleX: (activeObj.scaleX || 1) * factor });
          activeObj.setCoords();
          r = activeObj.getBoundingRect();
          console.warn('[SCALE-GUARD] mid-V restore width', { corner, liveW, startW, factor });
        }
        const dx = start.left - r.left;
        let dy = 0;
        if (corner === 'mb') dy = start.top - r.top;
        else dy = start.bottom - (r.top + r.height);
        if (dx !== 0 || dy !== 0) {
          if (Math.abs(dx) > FabricSpacing.SCALE_FIXED_EDGE_EPS || Math.abs(dy) > FabricSpacing.SCALE_FIXED_EDGE_EPS) {
            console.warn('[SCALE-GUARD] mid-V pin 3 edges', { corner, dx, dy, start, live: r });
          }
          activeObj.set({
            left: (activeObj.left || 0) + dx,
            top: (activeObj.top || 0) + dy
          });
          activeObj.setCoords();
        }
      }

      const final = activeObj.getBoundingRect();
      const okL = Math.abs(final.left - start.left) <= FabricSpacing.SCALE_FIXED_EDGE_EPS;
      const okR = Math.abs(final.left + final.width - start.right) <= FabricSpacing.SCALE_FIXED_EDGE_EPS;
      const okT = Math.abs(final.top - start.top) <= FabricSpacing.SCALE_FIXED_EDGE_EPS;
      const okB = Math.abs(final.top + final.height - start.bottom) <= FabricSpacing.SCALE_FIXED_EDGE_EPS;
      const fixedOk =
        corner === 'mr'
          ? okL && okT && okB
          : corner === 'ml'
            ? okR && okT && okB
            : corner === 'mb'
              ? okT && okL && okR
              : okB && okL && okR;
      if (!fixedOk) {
        console.error('[SCALE-GUARD] mid-edge 3-side lock FAILED', {
          corner,
          start,
          final: { left: final.left, top: final.top, width: final.width, height: final.height },
          checks: { okL, okR, okT, okB }
        });
      } else {
        console.log('[SCALE-GUARD] mid-edge 3-side lock OK', { corner });
      }
      return;
    }

    // —— 四角：只动被拖角，对角（另两边交点）绝对钉死；禁止整块平移 ——
    const dragR = corner === 'tr' || corner === 'br';
    const dragL = corner === 'tl' || corner === 'bl';
    const dragT = corner === 'tl' || corner === 'tr';
    const dragB = corner === 'bl' || corner === 'br';

    const r = activeObj.getBoundingRect();
    let dx = 0;
    let dy = 0;
    // 对角固定：br→钉左上；bl→钉右上；tr→钉左下；tl→钉右下
    if (dragR) dx = start.left - r.left;
    else if (dragL) dx = start.right - (r.left + r.width);
    if (dragB) dy = start.top - r.top;
    else if (dragT) dy = start.bottom - (r.top + r.height);

    if (dx !== 0 || dy !== 0) {
      if (Math.abs(dx) > FabricSpacing.SCALE_FIXED_EDGE_EPS || Math.abs(dy) > FabricSpacing.SCALE_FIXED_EDGE_EPS) {
        console.warn('[SCALE-GUARD] corner pin opposite', { corner, dx, dy, start, live: r });
      }
      activeObj.set({
        left: (activeObj.left || 0) + dx,
        top: (activeObj.top || 0) + dy
      });
      activeObj.setCoords();
    }

    const final = activeObj.getBoundingRect();
    const okL = Math.abs(final.left - start.left) <= FabricSpacing.SCALE_FIXED_EDGE_EPS;
    const okR = Math.abs(final.left + final.width - start.right) <= FabricSpacing.SCALE_FIXED_EDGE_EPS;
    const okT = Math.abs(final.top - start.top) <= FabricSpacing.SCALE_FIXED_EDGE_EPS;
    const okB = Math.abs(final.top + final.height - start.bottom) <= FabricSpacing.SCALE_FIXED_EDGE_EPS;
    const cornerOk =
      corner === 'br'
        ? okL && okT
        : corner === 'bl'
          ? okR && okT
          : corner === 'tr'
            ? okL && okB
            : corner === 'tl'
              ? okR && okB
              : true;
    if (!cornerOk) {
      console.error('[SCALE-GUARD] corner opposite lock FAILED', {
        corner,
        start,
        final: { left: final.left, top: final.top, width: final.width, height: final.height },
        checks: { okL, okR, okT, okB }
      });
    } else {
      console.log('[SCALE-GUARD] corner opposite lock OK', { corner });
    }
  }

  /** 2026-09-14 chenweihua：缩放手势真正开始前（尚未改尺寸）记下 AABB 并锁 coordinator */
  private onBeforeTransformScaleGuard(e: any) {
    const corner = e?.transform?.corner as string | undefined;
    if (!corner || corner === 'mtr') return;
    const target = e?.target;
    if (!target?.getBoundingRect) return;

    const rect = target.getBoundingRect();
    this._scaleCorner = corner;
    this._dragStartInfo = {
      left: rect.left,
      right: rect.left + (rect.width ?? 0),
      top: rect.top,
      bottom: rect.top + (rect.height ?? 0)
    };
    dragSnapCoordinator.setScalingLock(true);
    console.log('[SCALE-GUARD] before:transform capture', {
      corner,
      id: target.id,
      start: this._dragStartInfo,
      left: target.left,
      top: target.top
    });
  }

  /** 2026-09-14 chenweihua：按下时预记 AABB（before:transform 会覆盖为更准的值） */
  private onMouseDownCaptureStart(e: any) {
    const target = e?.target;
    if (!target || target === this.canvas) {
      return;
    }
    const rect = target.getBoundingRect?.();
    if (!rect) return;
    this._dragStartInfo = {
      left: rect.left,
      right: rect.left + (rect.width ?? 0),
      top: rect.top,
      bottom: rect.top + (rect.height ?? 0)
    };
    console.log('[SCALE-GUARD] mouse:down preload start', this._dragStartInfo);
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
    this._scaleCorner = null;
    dragSnapCoordinator.setScalingLock(false);
    console.log('[SCALE-GUARD] object:modified unlock');

    // 对象修改后（释放鼠标或键盘移动后）
    const isMouseMove = this.lastMoveEvent && this.lastMoveEvent.target === e.target;

    if (isMouseMove) {
      // 2026-09-14 chenweihua：松手钉回移动中最后合法位置，再只算显示、不再吸附改位
      dragSnapCoordinator.settleRelease(e.target);
      this.snapPosition = null;
      this.stablePosition = null;
      this.calculate(e, false, undefined, { skipPositionSnap: true });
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
    dragSnapCoordinator.settleRelease();
    this._dragStartInfo = null;
    this._scaleCorner = null;
    dragSnapCoordinator.setScalingLock(false);
    console.log('[SCALE-GUARD] mouse:up unlock');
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
  // options.skipPositionSnap：松手后只算显示、不提案/不改 left/top（2026-09-14 chenweihua）
  private calculate(
    e: any,
    isScaling: boolean = false,
    scalingCorner?: string,
    options?: { skipEdgeAlignments?: boolean; skipPositionSnap?: boolean }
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

    // 2026-09-14 chenweihua：功能1——当前元素四向只取「最近一个」有重叠投影的邻居（更远的不算不画）；静物同间距见下段，不砍
    type NearestGap = SpacingInfo;
    let nearestLeft: NearestGap | null = null;
    let nearestRight: NearestGap | null = null;
    let nearestTop: NearestGap | null = null;
    let nearestBottom: NearestGap | null = null;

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
          if (!nearestLeft || distance < nearestLeft.distance) {
            nearestLeft = {
              distance,
              x1: oRight,
              y1: midY,
              x2: aLeft,
              y2: midY,
              isHorizontal: true,
              obj1: otherObj,
              obj2: activeObj,
              gapRect: { left: oRight, top: vOverlapTop, width: distance, height: vOverlapBottom - vOverlapTop }
            };
          }
        }
      }
      // 右方：其他元素在活动元素右边
      if (oLeft >= aRight && hasVerticalOverlap) {
        const distance = oLeft - aRight;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          if (!nearestRight || distance < nearestRight.distance) {
            nearestRight = {
              distance,
              x1: aRight,
              y1: midY,
              x2: oLeft,
              y2: midY,
              isHorizontal: true,
              obj1: activeObj,
              obj2: otherObj,
              gapRect: { left: aRight, top: vOverlapTop, width: distance, height: vOverlapBottom - vOverlapTop }
            };
          }
        }
      }
      // 上方：其他元素在活动元素上边
      if (oBottom <= aTop && hasHorizontalOverlap) {
        const distance = aTop - oBottom;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          if (!nearestTop || distance < nearestTop.distance) {
            nearestTop = {
              distance,
              x1: midX,
              y1: oBottom,
              x2: midX,
              y2: aTop,
              isHorizontal: false,
              obj1: otherObj,
              obj2: activeObj,
              gapRect: { left: hOverlapLeft, top: oBottom, width: hOverlapRight - hOverlapLeft, height: distance }
            };
          }
        }
      }
      // 下方：其他元素在活动元素下边
      if (oTop >= aBottom && hasHorizontalOverlap) {
        const distance = oTop - aBottom;
        if (Number.isFinite(distance) && distance > 0 && distance < 5000) {
          if (!nearestBottom || distance < nearestBottom.distance) {
            nearestBottom = {
              distance,
              x1: midX,
              y1: aBottom,
              x2: midX,
              y2: oTop,
              isHorizontal: false,
              obj1: activeObj,
              obj2: otherObj,
              gapRect: { left: hOverlapLeft, top: aBottom, width: hOverlapRight - hOverlapLeft, height: distance }
            };
          }
        }
      }
    }

    if (nearestLeft) this.spacings.push(nearestLeft);
    if (nearestRight) this.spacings.push(nearestRight);
    if (nearestTop) this.spacings.push(nearestTop);
    if (nearestBottom) this.spacings.push(nearestBottom);

    // 2026-09-13 chenweihua：功能2 增量——静物间距用缓存（同间距同色仍靠全量静物间隙+活动最近间隙合并分组）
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
    } else if (!options?.skipPositionSnap) {
      // 移动中：边对齐 + 等间距吸附可改位；松手路径 skipPositionSnap 跳过，避免释放跳位
      this.calculateEdgeAlignmentDuringMove(activeObj);
    }

    // 20260317-陈伟华-新增，检测元素与工作区边缘的对齐和距离
    this.checkWorkSpaceAlignment(activeObj);

    // 检测并应用间距吸附
    if (!options?.skipPositionSnap) {
      this.applySpacingSnap(activeObj, allSpacingDistances);
    }

    // 检测高度相近的元素对
    this.calculateHeightAlignments(activeObj, activeRect);

    // 2026-09-14 chenweihua：记录本帧计算所用 AABB，供绘制前与真元素对齐
    this.overlayBasisRect = {
      left: activeRect.left,
      top: activeRect.top,
      width: activeRect.width ?? 0,
      height: activeRect.height ?? 0
    };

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
    this.overlayBasisRect = null;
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

  /**
   * 2026-09-14 chenweihua：绘制前把辅助层对齐到活动元素当前 AABB。
   * 移动：O(辅助线条数) 平移；缩放：重绑活动侧端点。绝不重跑 O(n) calculate。
   */
  private syncOverlayToLiveActive() {
    const active = this.activeObject;
    if (!active) return;
    const has =
      this.spacings.length > 0 ||
      this.sizeAlignments.length > 0 ||
      this.heightAlignments.length > 0 ||
      this.edgeAlignments.length > 0 ||
      this.workSpaceAlignments.length > 0;
    if (!has) return;

    const live = active.getBoundingRect();
    const liveLeft = live.left;
    const liveTop = live.top;
    const liveW = live.width ?? 0;
    const liveH = live.height ?? 0;
    const basis = this.overlayBasisRect;

    if (
      basis &&
      Math.abs(basis.left - liveLeft) < 0.01 &&
      Math.abs(basis.top - liveTop) < 0.01 &&
      Math.abs(basis.width - liveW) < 0.01 &&
      Math.abs(basis.height - liveH) < 0.01
    ) {
      return;
    }

    const dx = basis ? liveLeft - basis.left : 0;
    const dy = basis ? liveTop - basis.top : 0;
    const sizeChanged = !basis || Math.abs(basis.width - liveW) > 0.5 || Math.abs(basis.height - liveH) > 0.5;

    // 等高高亮框必须贴真元素（粉虚线落后的根因）
    for (let i = 0; i < this.heightAlignments.length; i++) {
      const h = this.heightAlignments[i];
      if (h.obj1 === active) {
        h.rect1 = { left: liveLeft, top: liveTop, width: liveW, height: liveH };
      }
    }

    if (!sizeChanged && (dx !== 0 || dy !== 0)) {
      this.applyActiveOverlayDelta(active, dx, dy);
    } else if (sizeChanged) {
      this.rebindActiveOverlayGeometry(active, liveLeft, liveTop, liveW, liveH);
    }

    this.overlayBasisRect = { left: liveLeft, top: liveTop, width: liveW, height: liveH };
  }

  /** 2026-09-14 chenweihua：纯平移时修正活动元素相关的间距/尺寸/工作区线 */
  private applyActiveOverlayDelta(active: FabricObject, dx: number, dy: number) {
    for (let i = 0; i < this.spacings.length; i++) {
      const s = this.spacings[i];
      const a1 = s.obj1 === active;
      const a2 = s.obj2 === active;
      if (!a1 && !a2) continue;
      if (s.isHorizontal) {
        if (a1) {
          s.x1 += dx;
          s.y1 += dy;
          s.y2 += dy;
          s.distance = s.x2 - s.x1;
          if (s.gapRect) {
            s.gapRect.left += dx;
            s.gapRect.top += dy;
            s.gapRect.width = s.distance;
          }
        } else {
          s.x2 += dx;
          s.y1 += dy;
          s.y2 += dy;
          s.distance = s.x2 - s.x1;
          if (s.gapRect) {
            s.gapRect.top += dy;
            s.gapRect.width = s.distance;
          }
        }
      } else if (a1) {
        s.y1 += dy;
        s.x1 += dx;
        s.x2 += dx;
        s.distance = s.y2 - s.y1;
        if (s.gapRect) {
          s.gapRect.left += dx;
          s.gapRect.top += dy;
          s.gapRect.height = s.distance;
        }
      } else {
        s.y2 += dy;
        s.x1 += dx;
        s.x2 += dx;
        s.distance = s.y2 - s.y1;
        if (s.gapRect) {
          s.gapRect.left += dx;
          s.gapRect.height = s.distance;
        }
      }
    }

    for (let i = 0; i < this.sizeAlignments.length; i++) {
      const a = this.sizeAlignments[i];
      if (a.targetObj !== active) continue;
      a.line.x1 += dx;
      a.line.y1 += dy;
      a.line.x2 += dx;
      a.line.y2 += dy;
    }

    for (let i = 0; i < this.workSpaceAlignments.length; i++) {
      const w = this.workSpaceAlignments[i];
      if (w.edgeType === 'left') {
        w.x2 += dx;
        w.y1 += dy;
        w.y2 += dy;
        w.coord = w.x2;
        w.distance = w.x2 - w.x1;
      } else if (w.edgeType === 'right') {
        w.x1 += dx;
        w.y1 += dy;
        w.y2 += dy;
        w.coord = w.x1;
        w.distance = w.x2 - w.x1;
      } else if (w.edgeType === 'top') {
        w.y2 += dy;
        w.x1 += dx;
        w.x2 += dx;
        w.coord = w.y2;
        w.distance = w.y2 - w.y1;
      } else {
        w.y1 += dy;
        w.x1 += dx;
        w.x2 += dx;
        w.coord = w.y1;
        w.distance = w.y2 - w.y1;
      }
    }

    if (this.edgeAlignments.length > 0) {
      this.refreshEdgeAlignmentLineGeometry(active);
    }
  }

  /** 2026-09-14 chenweihua：尺寸变化时用实时 AABB + 静物缓存重绑活动侧端点 */
  private rebindActiveOverlayGeometry(active: FabricObject, left: number, top: number, width: number, height: number) {
    const right = left + width;
    const bottom = top + height;
    const cache = this.cachedTargetObjects;

    for (let i = 0; i < this.spacings.length; i++) {
      const s = this.spacings[i];
      if (s.obj1 !== active && s.obj2 !== active) continue;
      const other = s.obj1 === active ? s.obj2 : s.obj1;
      const item = cache?.find(c => c.obj === other);
      if (!item) continue;
      const r = item.rect;
      const oLeft = r.left;
      const oTop = r.top;
      const oRight = oLeft + (r.width ?? 0);
      const oBottom = oTop + (r.height ?? 0);

      if (s.isHorizontal) {
        const vTop = Math.max(top, oTop);
        const vBottom = Math.min(bottom, oBottom);
        const midY = vBottom > vTop ? (vTop + vBottom) / 2 : (top + bottom) / 2;
        if (s.obj2 === active) {
          s.x1 = oRight;
          s.x2 = left;
          s.y1 = midY;
          s.y2 = midY;
          s.distance = left - oRight;
          s.gapRect = { left: oRight, top: vTop, width: s.distance, height: Math.max(0, vBottom - vTop) };
        } else {
          s.x1 = right;
          s.x2 = oLeft;
          s.y1 = midY;
          s.y2 = midY;
          s.distance = oLeft - right;
          s.gapRect = { left: right, top: vTop, width: s.distance, height: Math.max(0, vBottom - vTop) };
        }
      } else {
        const hLeft = Math.max(left, oLeft);
        const hRight = Math.min(right, oRight);
        const midX = hRight > hLeft ? (hLeft + hRight) / 2 : (left + right) / 2;
        if (s.obj2 === active) {
          s.x1 = midX;
          s.x2 = midX;
          s.y1 = oBottom;
          s.y2 = top;
          s.distance = top - oBottom;
          s.gapRect = { left: hLeft, top: oBottom, width: Math.max(0, hRight - hLeft), height: s.distance };
        } else {
          s.x1 = midX;
          s.x2 = midX;
          s.y1 = bottom;
          s.y2 = oTop;
          s.distance = oTop - bottom;
          s.gapRect = { left: hLeft, top: bottom, width: Math.max(0, hRight - hLeft), height: s.distance };
        }
      }
    }

    for (let i = 0; i < this.sizeAlignments.length; i++) {
      const a = this.sizeAlignments[i];
      if (a.targetObj !== active) continue;
      const other = a.alignObj;
      const item = cache?.find(c => c.obj === other);
      if (!item) continue;
      const r = item.rect;
      if (a.type === 'height') {
        a.line.x1 = Math.min(left, r.left);
        a.line.y1 = top + height / 2;
        a.line.x2 = Math.max(right, r.left + (r.width ?? 0));
        a.line.y2 = a.line.y1;
      } else {
        a.line.x1 = left + width / 2;
        a.line.y1 = Math.min(top, r.top);
        a.line.x2 = a.line.x1;
        a.line.y2 = Math.max(bottom, r.top + (r.height ?? 0));
      }
    }

    for (let i = 0; i < this.workSpaceAlignments.length; i++) {
      const w = this.workSpaceAlignments[i];
      const midX = left + width / 2;
      const midY = top + height / 2;
      if (w.edgeType === 'left') {
        w.x2 = left;
        w.y1 = midY;
        w.y2 = midY;
        w.coord = left;
        w.distance = left - w.x1;
      } else if (w.edgeType === 'right') {
        w.x1 = right;
        w.y1 = midY;
        w.y2 = midY;
        w.coord = right;
        w.distance = w.x2 - right;
      } else if (w.edgeType === 'top') {
        w.y2 = top;
        w.x1 = midX;
        w.x2 = midX;
        w.coord = top;
        w.distance = top - w.y1;
      } else {
        w.y1 = bottom;
        w.x1 = midX;
        w.x2 = midX;
        w.coord = bottom;
        w.distance = w.y2 - bottom;
      }
    }

    if (this.edgeAlignments.length > 0) {
      this.refreshEdgeAlignmentLineGeometry(active);
    }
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

    // 2026-09-14 chenweihua：先对齐到真元素再画，保证辅助层与元素同帧
    if (hasContent) {
      this.syncOverlayToLiveActive();
    }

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
    // 2026-09-14 chenweihua：只在真正贴近时吸附/画线，避免远处一下子吸过去
    const tolerance = 4;
    const edges: {
      orientation: 'vertical' | 'horizontal';
      value: number;
      side: 'left' | 'right' | 'top' | 'bottom';
    }[] = [];

    if (corner === 'mr' || corner === 'mtr') {
      edges.push({ orientation: 'vertical', value: activeRect.left + activeRect.width, side: 'right' });
    } else if (corner === 'ml') {
      edges.push({ orientation: 'vertical', value: activeRect.left, side: 'left' });
    } else if (corner === 'mt') {
      edges.push({ orientation: 'horizontal', value: activeRect.top, side: 'top' });
    } else if (corner === 'mb') {
      edges.push({ orientation: 'horizontal', value: activeRect.top + activeRect.height, side: 'bottom' });
    } else {
      if (corner.includes('l')) edges.push({ orientation: 'vertical', value: activeRect.left, side: 'left' });
      if (corner.includes('r'))
        edges.push({ orientation: 'vertical', value: activeRect.left + activeRect.width, side: 'right' });
      if (corner.includes('t') && corner !== 'mtr')
        edges.push({ orientation: 'horizontal', value: activeRect.top, side: 'top' });
      if (corner.includes('b'))
        edges.push({ orientation: 'horizontal', value: activeRect.top + activeRect.height, side: 'bottom' });
    }
    if (edges.length === 0) return;

    const uniqueKeys = new Set<string>();

    this.cachedTargetObjects.forEach(item => {
      const rect = item.rect;
      edges.forEach(edge => {
        if (edge.orientation === 'vertical') {
          const candidates = [rect.left, rect.left + rect.width];
          candidates.forEach(candidate => {
            const diff = candidate - edge.value;
            if (Math.abs(diff) > tolerance) return;
            const key = `v:${candidate}:${rect.top}-${rect.left + rect.width}`;
            if (uniqueKeys.has(key)) return;
            uniqueKeys.add(key);
            const y1 = Math.min(activeRect.top, rect.top) - 4;
            const y2 = Math.max(activeRect.top + activeRect.height, rect.top + rect.height) + 4;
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
          });
        } else {
          const candidates = [rect.top, rect.top + rect.height];
          candidates.forEach(candidate => {
            const diff = candidate - edge.value;
            if (Math.abs(diff) > tolerance) return;
            const key = `h:${candidate}:${rect.left}-${rect.left + rect.width}`;
            if (uniqueKeys.has(key)) return;
            uniqueKeys.add(key);
            const x1 = Math.min(activeRect.left, rect.left) - 4;
            const x2 = Math.max(activeRect.left + activeRect.width, rect.left + rect.width) + 4;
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
          });
        }
      });
    });

    const _corner = corner || (this.canvas as any)._currentTransform?.corner || 'unknown';
    const isDraggingRight = _corner === 'mr' || _corner === 'tr' || _corner === 'br';
    const isDraggingLeft = _corner === 'ml' || _corner === 'tl' || _corner === 'bl';
    const isDraggingTop = _corner === 'mt' || _corner === 'tl' || _corner === 'tr';
    const isDraggingBottom = _corner === 'mb' || _corner === 'bl' || _corner === 'br';

    // 2026-09-14 chenweihua：缩放过程绝对禁止 set scale/left/top。
    // 与 Fabric scalingX/Y + wrapWithFixedAnchor 抢控制必然跳动；此处只画对齐线。
    const liveRect = activeObj.getBoundingRect();
    const zeroTolerance = 0.1;
    this.edgeAlignments.forEach(a => {
      if (a.orientation === 'vertical') {
        const l = liveRect.left;
        const r = liveRect.left + liveRect.width;
        a.isSnapped = Math.abs(a.coord - l) <= zeroTolerance || Math.abs(a.coord - r) <= zeroTolerance;
        if (isDraggingLeft || isDraggingRight) {
          const onDragged =
            (isDraggingLeft && Math.abs(a.coord - l) <= tolerance) ||
            (isDraggingRight && Math.abs(a.coord - r) <= tolerance);
          if (!onDragged) a.isSnapped = false;
        }
      } else {
        const t = liveRect.top;
        const b = liveRect.top + liveRect.height;
        a.isSnapped = Math.abs(a.coord - t) <= zeroTolerance || Math.abs(a.coord - b) <= zeroTolerance;
        if (isDraggingTop || isDraggingBottom) {
          const onDragged =
            (isDraggingTop && Math.abs(a.coord - t) <= tolerance) ||
            (isDraggingBottom && Math.abs(a.coord - b) <= tolerance);
          if (!onDragged) a.isSnapped = false;
        }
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
    const tolerance = 4; // 2026-09-14 chenweihua：与 Guide/软吸附上限一致，靠近才吸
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
