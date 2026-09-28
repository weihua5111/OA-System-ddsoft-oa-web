/**
 * 自定义旋转原点（文档 11 §7.1 2.29）。
 *
 * 意图：es-drager 仍绕几何中心转 CSS；提交/实时改 left/top，使归一化原点的世界坐标固定。
 * 缺省 0.5/0.5 = 中心，与旧行为一致。20260924-chenweihua
 */

import { rotatePoint } from './geometry';

export interface OriginNorm {
  x: number;
  y: number;
}

export interface OriginBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const DEFAULT_ORIGIN = 0.5;

/** 读节点原点；缺省中心 */
export function resolveOrigin(node: {
  transformOriginX?: number;
  transformOriginY?: number;
}): OriginNorm {
  return {
    x: Number.isFinite(node.transformOriginX) ? (node.transformOriginX as number) : DEFAULT_ORIGIN,
    y: Number.isFinite(node.transformOriginY) ? (node.transformOriginY as number) : DEFAULT_ORIGIN
  };
}

/** 钳到 [0,1]；非法回中心 */
export function clampOrigin(x: number, y: number): OriginNorm {
  const nx = Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : DEFAULT_ORIGIN;
  const ny = Number.isFinite(y) ? Math.min(1, Math.max(0, y)) : DEFAULT_ORIGIN;
  return { x: nx, y: ny };
}

export function isCenterOrigin(origin: OriginNorm): boolean {
  return Math.abs(origin.x - DEFAULT_ORIGIN) < 1e-9 && Math.abs(origin.y - DEFAULT_ORIGIN) < 1e-9;
}

/**
 * 角度从 oldAngle → newAngle 时，平移盒子使世界枢轴不变。
 * 枢轴 = 绕几何中心旋转后的局部原点（与 CSS transform-origin:center 一致）。
 */
export function adjustBoxForRotate(
  box: OriginBox,
  origin: OriginNorm,
  oldAngle: number,
  newAngle: number
): { left: number; top: number } {
  if (oldAngle === newAngle || isCenterOrigin(origin)) {
    return { left: box.left, top: box.top };
  }
  const ox = origin.x * box.width;
  const oy = origin.y * box.height;
  const center = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const local = { x: box.left + ox, y: box.top + oy };
  const p0 = rotatePoint(local, center, oldAngle);
  const p1 = rotatePoint(local, center, newAngle);
  return {
    left: box.left + (p0.x - p1.x),
    top: box.top + (p0.y - p1.y)
  };
}

/** 写回新角度并校正 left/top */
export function applyRotateKeepingOrigin(
  box: OriginBox & { rotate: number },
  origin: OriginNorm,
  newAngle: number
): { left: number; top: number; rotate: number } {
  const adj = adjustBoxForRotate(box, origin, box.rotate ?? 0, newAngle);
  return { left: adj.left, top: adj.top, rotate: newAngle };
}
