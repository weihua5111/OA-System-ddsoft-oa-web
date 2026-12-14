/**
 * 20260917-chenweihua
 * 吸附决议层：把「参考线 / 等间距 / 网格」三种来源收敛成一个结果。
 *
 * 依赖：types/geometry.ts、types/schema.ts（ViewState）、core/align.ts、core/spacing.ts、core/constants.ts
 * 被依赖：composables/useSnapEngine.ts
 * 约束：
 *   1. 网格与智能参考线互斥（文档 09 §2.6）：两者同时生效会出现
 *      「参考线说对齐了、网格说没对齐」的视觉矛盾。开网格时只做网格，不出参考线。
 *   2. 阈值一律按「屏幕像素 ÷ zoom」换算到世界坐标 ——
 *      缩放到 800% 时 6 世界像素只有 0.75 屏幕像素，根本吸不住；
 *      缩到 5% 时 6 世界像素等于 120 屏幕像素，会把远处对象也吸过来。
 *   3. 本文件只做决议，不做 IO、不碰 DOM、不读 store ——
 *      偏好开关由调用方以参数传入，保证这部分逻辑可单测。
 */

import type { GapMark, GuideLine, Rect } from '../types/geometry';
import type { ViewState } from '../types/schema';
import { findBestAlign, snapPositionsOf, solveEdge } from './align';
import type { buildAlignIndex } from './align';
import { SNAP_MIN_FREE_SCREEN, SNAP_THRESHOLD_SCREEN } from './constants';
import { resolveMoveSpacing } from './spacing';
import type { SpacingIndex } from './spacing';

/** 参考线候选集的类型直接由构造函数派生，避免手写一份与实现不同步 */
export type AlignIndex = ReturnType<typeof buildAlignIndex>;

export interface SnapOptions {
  /** 活动对象未经修正的包围盒（多选时是外框） */
  box: Rect;
  /** 参考线候选集（buildAlignIndex 的结果） */
  alignIndex: AlignIndex;
  /** 等间距索引（buildSpacingIndex 的结果）；网格模式下不会用到 */
  spacingIndex: SpacingIndex | null;
  /** 当前视图，用于把屏幕像素阈值换算成世界坐标 */
  view: ViewState;
  /** 是否启用智能参考线（偏好） */
  guideEnabled: boolean;
  /** 是否启用网格吸附（偏好）。开启后参考线整体让位 */
  gridEnabled: boolean;
  /** 活动对象所属编组。同组邻居不标间距。20260921-chenweihua */
  spacingGroupId?: string | null;
  /** 索引按整页候选全量建，这里按 id 排除选中/被拖的。20260922-chenweihua */
  spacingExcludeIds?: ReadonlySet<string> | null;
  /** 网格间距（世界坐标） */
  gridSize: number;
  /**
   * 参考线判定阈值（世界坐标）的覆盖值，缺省用 SNAP_THRESHOLD_SCREEN / zoom。
   *
   * 供吸附滞回传入「已吸附时更宽的释放阈值」——见 core/snapSticky.ts。
   * 按轴分开是因为两轴的粘滞状态独立：X 吸住时只该放宽 X 的阈值，
   * 若两轴共用一个值，Y 会被顺带放宽并错误地吸上。20261006-chenweihua
   */
  thresholdOverride?: { x?: number; y?: number };
}

export interface SnapDecision {
  /** 叠加到原始位移上的修正量（世界坐标） */
  dx: number;
  dy: number;
  /** 需要绘制的参考线。网格模式下恒为空 */
  lines: GuideLine[];
  /** 需要绘制的等间距标记 */
  gaps: GapMark[];
  /**
   * 本帧 X / Y 轴是否因参考线而吸住。
   *
   * 存在的理由：dx 是 align.dx + spacing.dx 的和，混了等间距的修正量。
   * 吸附滞回要判「这一轴是不是被参考线吸住的」才能决定要不要放宽下一帧阈值，
   * 若拿 dx 是否非零来判断，只发生等间距吸附的那一帧也会被误判为吸住 ——
   * 用户没打算对齐参考线，对象却在下一帧被更宽的阈值吸上。20261006-chenweihua
   */
  heldX?: boolean;
  heldY?: boolean;
}

/** 判断「这条边有没有动」的容差。resize 每帧由库重算，会有浮点噪声 */
const RESIZE_EPSILON = 0.01;

/** 把某个坐标吸附到最近的网格线。网格吸附不看阈值：贴格是硬规则，否则网格就名不副实 */
function snapToGridValue(value: number, size: number): number {
  if (!(size > 0)) return value;
  return Math.round(value / size) * size;
}

/**
 * 按「相邻吸附位的间距」收窄本帧阈值，保证捕获带之间留得出可停区间。20261214-chenweihua
 *
 * @param options.positions 该轴上的全部吸附落点（升序去重，见 align.ts 的 snapPositionsOf）
 * @param options.raw 活动对象未经修正的起边坐标
 * @param options.threshold 本帧想用的阈值（进入或释放阈值，世界坐标）
 * @param options.minFree 相邻吸附位之间必须留出的自由区宽度（世界坐标）
 * @returns 收窄后的阈值；0 表示这一帧该轴不吸附
 *
 * 规则：先找离 raw 最近的落点（也就是本来会吸上的那条），再把它左右「间隔不足 minFree」
 * 的邻居并成同一簇（几条线几乎重合时不能让它们互相挤掉吸附能力），
 * 最后用簇边界到最近的外侧落点的间距收窄阈值：cap = (间距 - minFree) / 2。
 *
 * 为什么是「离 raw 最近的那个落点」而不是全局最小间距：全局收窄会让远处一对挨得很近的线
 * 把整条轴的吸附都废掉；只看本帧要吸的那一条，既保证它不与邻居重叠，又不影响别处。
 *
 * 为什么不直接「只保留最近的一个候选」：那只是换一条线吸，中间照样停不住；
 * 真正要保证的是「两个捕获带之间存在能停下来的位置」。
 */
export function capThresholdBySpacing(options: {
  positions: number[];
  raw: number;
  threshold: number;
  minFree: number;
}): number {
  const { positions, raw, threshold, minFree } = options;
  if (!(threshold > 0) || positions.length === 0) return threshold;

  let nearest = 0;
  for (let i = 1; i < positions.length; i += 1) {
    if (Math.abs(positions[i] - raw) < Math.abs(positions[nearest] - raw)) nearest = i;
  }

  let left = nearest;
  while (left > 0 && positions[left] - positions[left - 1] < minFree) left -= 1;
  let right = nearest;
  while (right < positions.length - 1 && positions[right + 1] - positions[right] < minFree) right += 1;

  let cap = threshold;
  if (left > 0) cap = Math.min(cap, (positions[left] - positions[left - 1] - minFree) / 2);
  if (right < positions.length - 1) cap = Math.min(cap, (positions[right + 1] - positions[right] - minFree) / 2);
  return cap > 0 ? cap : 0;
}

/**
 * es-drager 的缩放手柄方位。取值来自库内部的 `side`（如 'top-left'），
 * 这里不做映射，直接沿用，少一层心智转换。
 */
export type ResizeSide =
  'top' | 'top-right' | 'right' | 'bottom-right' | 'bottom' | 'bottom-left' | 'left' | 'top-left';

export interface ResizeSnapOptions {
  /** 被抓的手柄方位，决定哪条边在动、哪条边被锚定 */
  side: ResizeSide;
  /** resize 提议出的新盒子 */
  box: Rect;
  alignIndex: AlignIndex;
  view: ViewState;
  guideEnabled: boolean;
  gridEnabled: boolean;
  gridSize: number;
  /** 最小尺寸。吸附结果不得把宽高压到它以下，否则会出现负尺寸节点 */
  minSize?: number;
}

export interface ResizeDecision {
  /** 分别是叠加到 left / top / width / height 上的修正量（世界坐标） */
  dLeft: number;
  dTop: number;
  dWidth: number;
  dHeight: number;
  lines: GuideLine[];
}

/**
 * 单轴反推被抓的是起边还是末边。
 *
 * @param farFixed 末边是否被锚定。锚定即说明抓的是起边
 * @param names [起边名, 末边名]，如 ['left', 'right']
 */
function inferAxisEdge(farFixed: boolean, names: [string, string]): string {
  return farFixed ? names[0] : names[1];
}

/**
 * 由「resize 起始盒 → 当前提议盒」反推抓的是哪条边。
 *
 * es-drager 的 `resize` 事件只给新的 left/top/width/height，不给手柄方位，
 * 而吸附必须知道「哪条边在动、哪条被锚定」。与其去 DOM 上读 `.es-drager-dot[data-side]`，
 * 不如用纯几何反推：被锚定的那条边坐标不变，动的那条会变。
 * 这样推导是纯函数、可单测，也不依赖库内部 DOM 结构。
 *
 * @returns null 表示该轴没有变化（理论上不该出现，调用方按「不吸附」处理）
 */
export function inferResizeSide(start: Rect, next: Rect): ResizeSide | null {
  const leftFixed = Math.abs(next.left - start.left) <= RESIZE_EPSILON;
  const rightFixed = Math.abs(next.left + next.width - (start.left + start.width)) <= RESIZE_EPSILON;
  const topFixed = Math.abs(next.top - start.top) <= RESIZE_EPSILON;
  const bottomFixed = Math.abs(next.top + next.height - (start.top + start.height)) <= RESIZE_EPSILON;

  const movesX = !(leftFixed && rightFixed);
  const movesY = !(topFixed && bottomFixed);
  if (!movesX && !movesY) return null;

  // 末边被锚定就说明抓的是起边，反之亦然
  const horizontal = movesX ? inferAxisEdge(rightFixed, ['left', 'right']) : '';
  const vertical = movesY ? inferAxisEdge(bottomFixed, ['top', 'bottom']) : '';
  if (horizontal && vertical) return `${vertical}-${horizontal}` as ResizeSide;
  return (horizontal || vertical) as ResizeSide;
}

/** 手柄方位是否带动该轴。角手柄同时带动两轴 */
function movesAxis(side: ResizeSide, axis: 'x' | 'y'): boolean {
  if (axis === 'x') return side === 'left' || side === 'right' || side.endsWith('-left') || side.endsWith('-right');
  return side.startsWith('top') || side.startsWith('bottom');
}

/** 该轴上「被抓的那条边」是否位于末边（right / bottom）。false 表示动的是起边 */
function grabsFarEdge(side: ResizeSide, axis: 'x' | 'y'): boolean {
  if (axis === 'x') return side === 'right' || side.endsWith('-right');
  return side.startsWith('bottom');
}

/** 单轴 resize 求解的上下文。参数多于三个，打包成一个对象 */
interface ResizeAxisContext {
  side: ResizeSide;
  box: Rect;
  alignIndex: AlignIndex;
  threshold: number;
  gridEnabled: boolean;
  guideEnabled: boolean;
  gridSize: number;
  minSize: number;
}

interface ResizeAxisResult {
  /** 被抓边应移动的距离 */
  delta: number;
  /** 该轴上命中并需要绘制的参考线 */
  lines: GuideLine[];
}

/**
 * 求单轴上被抓边的吸附量。
 *
 * 尺寸保护收口在这里：尺寸保护优先于吸附 —— 宁可不吸，也不能把节点压成负尺寸。
 * 触发保护时把该轴已收集的参考线一并丢掉，免得画面提示「对齐了」而实际没生效。
 */
function resolveResizeAxis(axis: 'x' | 'y', ctx: ResizeAxisContext): ResizeAxisResult {
  const start = axis === 'x' ? ctx.box.left : ctx.box.top;
  const size = axis === 'x' ? ctx.box.width : ctx.box.height;
  const far = grabsFarEdge(ctx.side, axis);
  const edge = far ? start + size : start;

  let delta = 0;
  const lines: GuideLine[] = [];
  if (ctx.gridEnabled) {
    delta = snapToGridValue(edge, ctx.gridSize) - edge;
  } else if (ctx.guideEnabled) {
    const solved = solveEdge({
      value: edge,
      candidates: ctx.alignIndex,
      axis,
      threshold: ctx.threshold,
      dragBox: ctx.box
    });
    delta = solved.offset;
    lines.push(...solved.lines);
  }

  const nextSize = far ? size + delta : size - delta;
  if (nextSize < ctx.minSize) return { delta: 0, lines: [] };
  return { delta, lines };
}

/**
 * resize 吸附。
 *
 * 与移动吸附的关键差异：resize 时只有被抓的那条边在动，对边被锚定。
 * 把整个盒子的「起边 / 中心 / 末边」都送进求解器会让锚定边也产生偏移，
 * 表现为「拖右边手柄，左边跟着跳」。所以这里走 solveEdge 的单值形式。
 *
 * 网格模式下改为把被抓边贴到最近的网格线（同样只动被抓边）。
 */
export function resolveResizeSnap(options: ResizeSnapOptions): ResizeDecision {
  const { box, side, minSize = 1 } = options;
  const ctx: ResizeAxisContext = {
    side,
    box,
    alignIndex: options.alignIndex,
    threshold: SNAP_THRESHOLD_SCREEN / options.view.zoom,
    gridEnabled: options.gridEnabled,
    guideEnabled: options.guideEnabled,
    gridSize: options.gridSize,
    minSize
  };
  const decision: ResizeDecision = { dLeft: 0, dTop: 0, dWidth: 0, dHeight: 0, lines: [] };

  // 抓手柄时只改尺寸；抓起边时位置与尺寸同时反向变化，保证对边原地不动
  function applyAxisDelta(axis: 'x' | 'y', delta: number): void {
    const far = grabsFarEdge(side, axis);
    if (axis === 'x') {
      if (far) {
        decision.dWidth = delta;
      } else {
        decision.dLeft = delta;
        decision.dWidth = -delta;
      }
      return;
    }
    if (far) {
      decision.dHeight = delta;
    } else {
      decision.dTop = delta;
      decision.dHeight = -delta;
    }
  }

  if (movesAxis(side, 'x')) {
    const solved = resolveResizeAxis('x', ctx);
    decision.lines.push(...solved.lines);
    applyAxisDelta('x', solved.delta);
  }
  if (movesAxis(side, 'y')) {
    const solved = resolveResizeAxis('y', ctx);
    decision.lines.push(...solved.lines);
    applyAxisDelta('y', solved.delta);
  }

  return decision;
}

/**
 * 求最终吸附量。
 *
 * 三种来源的优先级（文档 09 §2.5、§2.6）：网格 > 参考线 > 等间距。
 * 等间距在阈值内把活动缝贴到已有的同宽上；这一轴已经被参考线吸住时不再改。
 * 20260921-chenweihua
 */
export function resolveSnap(options: SnapOptions): SnapDecision {
  if (options.gridEnabled) {
    return {
      dx: snapToGridValue(options.box.left, options.gridSize) - options.box.left,
      dy: snapToGridValue(options.box.top, options.gridSize) - options.box.top,
      lines: [],
      gaps: [],
      // 网格吸附不是参考线吸附：网格与参考线互斥（文件头约束 1），故两轴都不标吸住。
      heldX: false,
      heldY: false
    };
  }

  if (!options.guideEnabled) {
    return { dx: 0, dy: 0, lines: [], gaps: [], heldX: false, heldY: false };
  }

  const base = SNAP_THRESHOLD_SCREEN / options.view.zoom;
  // 滞回：已吸附的轴用更宽的释放阈值。按轴分别求解 —— 共用一个值会让
  // 「X 吸住」顺带把 Y 也放宽，Y 于是错误地吸上（表现为横着吸附时纵向也跳）。
  // 不做「阈值相同就走简化路径」的分支：分轴与同值的结果逐位相同，
  // 多一个分支只多一处会漂移的条件判断。20261006-chenweihua
  //
  // 捕获带收窄（20261214-chenweihua）：吸附位靠得太近时两个捕获带会重叠，
  // 对象离开前一条线就落进后一条线的带里 —— 中间停不住，表现为拖动时一帧内瞬移。
  // 这里按「离指针最近的落点与左右邻居的间距」把阈值收窄，保证留得出可停区间。
  const minFree = SNAP_MIN_FREE_SCREEN / (options.view.zoom || 1);
  const wantX = options.thresholdOverride?.x ?? base;
  const wantY = options.thresholdOverride?.y ?? base;
  const align = findBestAlign({
    box: options.box,
    index: options.alignIndex,
    threshold: {
      x: capThresholdBySpacing({
        positions: snapPositionsOf(options.alignIndex, options.box, 'x'),
        raw: options.box.left,
        threshold: wantX,
        minFree
      }),
      y: capThresholdBySpacing({
        positions: snapPositionsOf(options.alignIndex, options.box, 'y'),
        raw: options.box.top,
        threshold: wantY,
        minFree
      })
    }
  });
  const heldX = align.lines.some(line => line.axis === 'x');
  const heldY = align.lines.some(line => line.axis === 'y');
  const left = options.box.left + align.dx;
  const top = options.box.top + align.dy;
  if (!options.spacingIndex) {
    return { dx: align.dx, dy: align.dy, lines: align.lines, gaps: [], heldX, heldY };
  }
  // 对齐后的盒子上一次算完吸附和标记。没吸上就不再扫第二遍邻居。20260922-chenweihua
  // 阈值用基准值：间距是独立的判定源，不参与参考线的滞回 —— 它靠 holdX/holdY
  // 承接「这一轴已经吸住了」的信号（见 spacing.ts），不需要再放宽阈值。
  const spacing = resolveMoveSpacing({
    index: options.spacingIndex,
    box: { ...options.box, left, top },
    groupId: options.spacingGroupId,
    excludeIds: options.spacingExcludeIds,
    threshold: base,
    holdX: heldX,
    holdY: heldY
  });
  return {
    dx: align.dx + spacing.dx,
    dy: align.dy + spacing.dy,
    lines: align.lines,
    gaps: spacing.gaps,
    // 只报参考线的吸住状态，不把间距的修正量算进去（见 SnapDecision.heldX 的说明）
    heldX,
    heldY
  };
}
