/**
 * 激光笔轨迹（内存态，不进文档）（P1-T28-04）。
 *
 * 意图：屏幕坐标 + 时间戳；850ms TTL；上限 60 点；只驱动覆盖层。
 * 20260923-chenweihua
 */

export interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

export const LASER_TTL_MS = 850;
export const LASER_MAX_POINTS = 60;
/** 淡出剪枝节流（对齐 miro 40ms，避免每帧清覆盖层）。20260923-chenweihua */
export const LASER_PRUNE_INTERVAL_MS = 40;

/** 追加一点；超上限丢最旧。 */
export function pushLaserPoint(trail: LaserPoint[], x: number, y: number, now: number): void {
  trail.push({ x, y, t: now });
  while (trail.length > LASER_MAX_POINTS) trail.shift();
}

/** 丢掉超时点；返回是否仍有剩余。 */
export function pruneLaserTrail(trail: LaserPoint[], now: number): boolean {
  while (trail.length && now - trail[0]!.t > LASER_TTL_MS) trail.shift();
  return trail.length > 0;
}

/** 覆盖层绘制：越新越亮越粗；globalAlpha 避免每段拼 rgba。20260923-chenweihua */
export function paintLaserTrail(ctx: CanvasRenderingContext2D, trail: readonly LaserPoint[]): void {
  if (trail.length < 2) return;
  const n = trail.length;
  ctx.save();
  ctx.strokeStyle = 'rgb(229,72,77)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < n; i += 1) {
    const a = i / n;
    const p0 = trail[i - 1]!;
    const p1 = trail[i]!;
    ctx.globalAlpha = a * 0.85;
    ctx.lineWidth = 3 * a + 1;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}
