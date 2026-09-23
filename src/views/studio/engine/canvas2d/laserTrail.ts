/**
 * 激光笔轨迹（内存态，不进文档）（P1-T28-04）。
 *
 * 意图：屏幕坐标 + 时间戳；850ms TTL；上限 60 点；只驱动覆盖层。
 * 环形缓冲替代 shift；距离采样降噪。20260923-chenweihua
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
/** 屏幕像素最小采样距。20260923-chenweihua */
export const LASER_MIN_SAMPLE_DIST = 2;

/** 环形缓冲：head=最旧，length=有效点数；物理数组固定上限。 */
export interface LaserTrail {
  buf: LaserPoint[];
  head: number;
  length: number;
}

export function createLaserTrail(): LaserTrail {
  return { buf: [], head: 0, length: 0 };
}

/** 清空轨迹（环缓 O(1)）。20260923-chenweihua */
export function clearLaserTrail(trail: LaserTrail | LaserPoint[]): void {
  if (Array.isArray(trail)) {
    trail.length = 0;
    return;
  }
  trail.head = 0;
  trail.length = 0;
}

function at(trail: LaserTrail, i: number): LaserPoint {
  return trail.buf[(trail.head + i) % LASER_MAX_POINTS]!;
}

/** 距离够远才追加；超上限丢最旧（O(1)）。 */
export function pushLaserPoint(trail: LaserTrail | LaserPoint[], x: number, y: number, now: number): void {
  // 兼容旧数组 API（单测 / 旧调用）：走线性 shift
  if (Array.isArray(trail)) {
    const arr = trail as LaserPoint[];
    const last = arr[arr.length - 1];
    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      if (dx * dx + dy * dy < LASER_MIN_SAMPLE_DIST * LASER_MIN_SAMPLE_DIST) {
        last.x = x;
        last.y = y;
        last.t = now;
        return;
      }
    }
    arr.push({ x, y, t: now });
    while (arr.length > LASER_MAX_POINTS) arr.shift();
    return;
  }
  const ring = trail as LaserTrail;
  if (ring.length > 0) {
    const last = at(ring, ring.length - 1);
    const dx = x - last.x;
    const dy = y - last.y;
    if (dx * dx + dy * dy < LASER_MIN_SAMPLE_DIST * LASER_MIN_SAMPLE_DIST) {
      last.x = x;
      last.y = y;
      last.t = now;
      return;
    }
  }
  const slot = (ring.head + ring.length) % LASER_MAX_POINTS;
  if (ring.buf.length < LASER_MAX_POINTS) {
    ring.buf.push({ x, y, t: now });
    ring.length += 1;
  } else if (ring.length < LASER_MAX_POINTS) {
    ring.buf[slot] = { x, y, t: now };
    ring.length += 1;
  } else {
    // 满：覆盖最旧并推进 head
    ring.buf[ring.head] = { x, y, t: now };
    ring.head = (ring.head + 1) % LASER_MAX_POINTS;
  }
}

/** 丢掉超时点；返回是否仍有剩余。 */
export function pruneLaserTrail(trail: LaserTrail | LaserPoint[], now: number): boolean {
  if (Array.isArray(trail)) {
    const arr = trail as LaserPoint[];
    while (arr.length && now - arr[0]!.t > LASER_TTL_MS) arr.shift();
    return arr.length > 0;
  }
  const ring = trail as LaserTrail;
  while (ring.length && now - at(ring, 0).t > LASER_TTL_MS) {
    ring.head = (ring.head + 1) % LASER_MAX_POINTS;
    ring.length -= 1;
  }
  return ring.length > 0;
}

export function laserTrailLength(trail: LaserTrail | LaserPoint[]): number {
  return Array.isArray(trail) ? trail.length : trail.length;
}

/** 覆盖层绘制：越新越亮越粗。 */
export function paintLaserTrail(ctx: CanvasRenderingContext2D, trail: LaserTrail | readonly LaserPoint[]): void {
  const n = Array.isArray(trail)
    ? (trail as readonly LaserPoint[]).length
    : (trail as LaserTrail).length;
  if (n < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgb(229,72,77)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < n; i += 1) {
    const a = i / n;
    let p0: LaserPoint;
    let p1: LaserPoint;
    if (Array.isArray(trail)) {
      p0 = (trail as readonly LaserPoint[])[i - 1]!;
      p1 = (trail as readonly LaserPoint[])[i]!;
    } else {
      p0 = at(trail as LaserTrail, i - 1);
      p1 = at(trail as LaserTrail, i);
    }
    ctx.globalAlpha = a * 0.85;
    ctx.lineWidth = 3 * a + 1;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}
