/**
 * 画笔压感渲染纯函数（D3-3.22）：压力数组校验、压力→线宽映射、连续同宽分段。
 *
 * 与视图解耦：DOM（polyline 分段）与 canvas2d（分段 stroke）共用本模块，
 * 保证两引擎对同一 props.pressure 渲染出一致的粗细轮廓。
 *
 * 约定：props.pressure 为「与 points 一一对应」的 0~1 数组（点序与扁平 points[2i] 对齐）；
 * 缺省、长度不符或含非法值 = 固定宽（与旧数据兼容）。
 * 20260930-chenweihua
 */

/** 最低压力下的线宽比例（p=0 时 = base * PEN_MIN_WIDTH_RATIO）。 */
export const PEN_MIN_WIDTH_RATIO = 0.3;

/** 压力→线宽：p=1 满压 = 基准宽；p=0 最细 = 0.3×基准宽；钳制数值防脏数据。 */
export function penWidthForPressure(baseWidth: number, pressure: number): number {
  const p = Math.min(1, Math.max(0, pressure));
  return Math.max(0.5, baseWidth * (PEN_MIN_WIDTH_RATIO + (1 - PEN_MIN_WIDTH_RATIO) * p));
}

/**
 * 校验 props.pressure：必须是长度 === pointCount 的 0~1 数字数组，否则返回 null。
 * pointCount 为采样点数（扁平 points 长度 / 2）。
 */
export function readPenPressures(value: unknown, pointCount: number): number[] | null {
  if (pointCount < 2 || !Array.isArray(value) || value.length !== pointCount) return null;
  for (let i = 0; i < pointCount; i += 1) {
    const v = value[i];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) return null;
  }
  return value as number[];
}

/** 连续同宽分段：每段一个索引区间（start 为段内首个采样点序号，count 为段内点数）。 */
export interface PenWidthSegment {
  start: number;
  count: number;
  width: number;
}

/**
 * 把压力序列按「量化后的线宽」切成连续段，段内线宽恒定。
 * 返回 null 表示整条笔画宽度无变化（等价固定宽，调用方走原渲染路径）。
 * quant 为线宽量化步长（px）；相邻采样线宽差小于半步长会自然合并。
 */
export function buildPenWidthSegments(
  pressures: readonly number[],
  baseWidth: number,
  quant = 0.5
): PenWidthSegment[] | null {
  const n = pressures.length;
  if (n < 2) return null;
  const q = (w: number): number => (quant > 0 ? Math.max(0.5, Math.round(w / quant) * quant) : w);
  let start = 0;
  let width = q(penWidthForPressure(baseWidth, pressures[0]!));
  const segs: PenWidthSegment[] = [];
  for (let i = 1; i < n; i += 1) {
    const w = q(penWidthForPressure(baseWidth, pressures[i]!));
    if (w !== width) {
      segs.push({ start, count: i - start, width });
      start = i;
      width = w;
    }
  }
  segs.push({ start, count: n - start, width });
  return segs.length > 1 ? segs : null;
}
