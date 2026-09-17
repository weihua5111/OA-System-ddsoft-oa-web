/**
 * 2026-09-14 chenweihua：统一专业吸附策略（移动 / 中边 / 四角 / 网格）
 * Figma 向：靠近即吸、滞回脱粘、边对齐 > 等距 > 网格
 * 开网格时：移动左/上硬贴格；缩放被拖边按半格容差贴格（不受 SNAP_TOLERANCE=6 限制）
 *
 * 2026-09-17 chenweihua：Phase4 容差策略——保持世界坐标固定容差（现网手感）。
 * 不用 SNAP_TOLERANCE/zoom：缩小视图时世界容差变大易误吸，放大时变小又难吸（与 2026-09-14 决议一致）。
 * 屏像素容差若以后要做，须单独试手感后再合入。
 */

export const SNAP_TOLERANCE = 6;
export const SNAP_RELEASE = 10;
export const MAX_SOFT_DELTA = 8;
/** 已吸判定（画实线） */
export const SNAP_ON_LINE = 0.75;

/**
 * 2026-09-17 chenweihua：Spacing「活动最近间隙」查询外扩 / 间隙上限（世界坐标）。
 * 企业实践：近邻够用即可（Moveable 类 maxSnap 距离）；原 5000 在典型页几乎不裁剪、无性能收益。
 * 1500：大组件旁仍能找到最近邻；更远的间隙线/吸附本就少用手感。
 * 仅用于活动最近间隙扫描；Guide 边对齐仍走 LineMap 全候选；静物同间距缓存另用 SNAP_GAP_MAX。
 */
export const SNAP_QUERY_MARGIN = 1500;

/**
 * 2026-09-17 chenweihua：静物两两间隙宽度上限（建缓存时）。与近邻查询半径分离，避免误砍跨页同距统计。
 */
export const SNAP_GAP_MAX = 5000;

/**
 * 2026-09-17 chenweihua：静物 AABB 是否落入活动框外扩 margin（含边重叠）。
 */
export function aabbInQueryMargin(
  aLeft: number,
  aTop: number,
  aRight: number,
  aBottom: number,
  oLeft: number,
  oTop: number,
  oRight: number,
  oBottom: number,
  margin: number = SNAP_QUERY_MARGIN
): boolean {
  return oRight >= aLeft - margin && oLeft <= aRight + margin && oBottom >= aTop - margin && oTop <= aBottom + margin;
}

/**
 * 2026-09-17 chenweihua：移动/对齐用世界坐标容差。
 * zoom 参数预留；当前忽略，始终返回 SNAP_TOLERANCE。
 */
export function worldSnapTolerance(_zoom?: number): number {
  return SNAP_TOLERANCE;
}

export type SnapKind = 'edge' | 'spacing' | 'grid';
export type SnapAxis = 'x' | 'y';

export const SNAP_KIND_PRIORITY: Record<SnapKind, number> = {
  edge: 30,
  spacing: 20,
  grid: 10
};

export type SnapAxisCandidate = {
  axis: SnapAxis;
  /** 目标值：移动为 left/top；缩放为被拖边的世界坐标 */
  value: number;
  kind: SnapKind;
  priority: number;
  /** |当前值 - 目标|，越小越好 */
  delta: number;
};

export type StickyState = {
  x: { value: number; kind: SnapKind } | null;
  y: { value: number; kind: SnapKind } | null;
};

export function createStickyState(): StickyState {
  return { x: null, y: null };
}

/** 进入容差 / 已吸时用释放容差；网格用半格，避免 gridSize>6 时永远吸不上 */
export function withinSnapRange(delta: number, sticky: boolean, kind?: SnapKind, gridSize?: number): boolean {
  if (kind === 'grid' && gridSize && gridSize > 0) {
    const half = Math.max(gridSize / 2, SNAP_TOLERANCE);
    return Math.abs(delta) <= (sticky ? Math.max(half, SNAP_RELEASE) : half);
  }
  const tol = sticky ? SNAP_RELEASE : SNAP_TOLERANCE;
  return Math.abs(delta) <= tol;
}

/**
 * 每轴选最优候选：priority 高优先，同级取 |delta| 更小。
 * 更新 sticky：本帧有赢家则粘住，无则清除该轴。
 */
export function pickBestPerAxis(
  candidates: SnapAxisCandidate[],
  sticky: StickyState,
  gridSize?: number
): { x: SnapAxisCandidate | null; y: SnapAxisCandidate | null } {
  const filterAxis = (axis: SnapAxis) => {
    const stick = sticky[axis];
    const list = candidates.filter(c => {
      if (c.axis !== axis) return false;
      const isSticky = Boolean(stick && stick.kind === c.kind && Math.abs(stick.value - c.value) < 0.5);
      return withinSnapRange(c.delta, isSticky, c.kind, gridSize);
    });
    if (list.length === 0) {
      sticky[axis] = null;
      return null;
    }
    list.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return Math.abs(a.delta) - Math.abs(b.delta);
    });
    const best = list[0];
    sticky[axis] = { value: best.value, kind: best.kind };
    return best;
  };

  return { x: filterAxis('x'), y: filterAxis('y') };
}

export function makeCandidate(axis: SnapAxis, value: number, current: number, kind: SnapKind): SnapAxisCandidate {
  return {
    axis,
    value,
    kind,
    priority: SNAP_KIND_PRIORITY[kind],
    delta: value - current
  };
}
