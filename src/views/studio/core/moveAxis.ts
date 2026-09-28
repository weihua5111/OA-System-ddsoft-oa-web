/**
 * 拖拽移动轴向约束（文档 11 §7.1 2.23）。
 *
 * 意图：按住 Shift 时锁到水平或垂直（主位移轴）；松开 Shift 恢复自由。
 * 手势内首次超过阈值后钉死轴向，避免对角线附近来回跳。
 * 20260924-chenweihua
 */

/** 世界坐标下判定主轴的最小位移（px） */
export const MOVE_AXIS_DECIDE_EPS = 1;

export type MoveAxis = 'x' | 'y';

/** |dx|≥|dy| → 水平，否则垂直 */
export function pickDominantAxis(dx: number, dy: number): MoveAxis {
  return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
}

/**
 * 按轴向归零另一分量。axis 为 null 时原样返回（未钉轴前透传）。
 */
export function constrainMoveDelta(
  dx: number,
  dy: number,
  axis: MoveAxis | null
): { dx: number; dy: number } {
  if (axis === 'x') return { dx, dy: 0 };
  if (axis === 'y') return { dx: 0, dy };
  return { dx, dy };
}

/**
 * 手势内更新钉轴：Shift 关则清；已钉保持；未钉且位移够大则按主轴钉死。
 */
export function resolveMoveAxisLock(
  prev: MoveAxis | null,
  dx: number,
  dy: number,
  shiftHeld: boolean,
  decideEps: number = MOVE_AXIS_DECIDE_EPS
): MoveAxis | null {
  if (!shiftHeld) return null;
  if (prev) return prev;
  if (Math.abs(dx) < decideEps && Math.abs(dy) < decideEps) return null;
  return pickDominantAxis(dx, dy);
}
