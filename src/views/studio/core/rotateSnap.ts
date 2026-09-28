/**
 * 旋转角度吸附（文档 11 §7.1 2.28 / 04 ROTATE_STEP）。
 *
 * 意图：按住 Shift 旋转时落到最近步进角，与 Figma「Shift → 15°」一致。
 * 20260924-chenweihua
 */

import { ROTATE_SNAP_STEP } from './constants';

/**
 * 将角度吸附到最近步进，结果归一到 [0, 360)。
 * step≤0 或非有限角：原样返回。
 */
export function snapRotateDegrees(angle: number, step: number = ROTATE_SNAP_STEP): number {
  if (!Number.isFinite(angle) || !(step > 0)) return angle;
  const snapped = Math.round(angle / step) * step;
  return ((snapped % 360) + 360) % 360;
}
