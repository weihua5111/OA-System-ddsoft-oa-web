/**
 * 矢量几何公共类型（文档 07 §1 / M9）。
 * 20260918-chenweihua
 */

import type { Point } from '../../types/geometry';

/** 三次贝塞尔段：P0→P1→P2→P3（绝对坐标） */
export interface CubicSeg {
  p0: Point;
  p1: Point;
  p2: Point;
  p3: Point;
}

export type { Point };
