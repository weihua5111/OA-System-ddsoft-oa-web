/**
 * 约束求解：父容器尺寸变化时重算子项几何（文档 07 §2.5）。
 * 纯函数；容器有 autoLayout 时调用方不应对本子树跑约束。
 *
 * 20260918-chenweihua
 */

import type { Constraints } from '../layout/types';

export interface ConstraintBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * 父从 oldSize → newSize 时，按约束得到子项新几何。
 * 子项坐标为相对父的本地坐标（left/top 相对父左上角）。
 */
export function applyConstraints(
  child: ConstraintBox,
  constraints: Constraints,
  oldSize: { width: number; height: number },
  newSize: { width: number; height: number }
): ConstraintBox {
  const w0 = oldSize.width;
  const h0 = oldSize.height;
  const w1 = newSize.width;
  const h1 = newSize.height;
  let { left, top, width, height } = child;

  switch (constraints.horizontal) {
    case 'left':
      break;
    case 'right':
      left += w1 - w0;
      break;
    case 'leftRight': {
      const right0 = w0 - left - width;
      const inner = w1 - left - right0;
      width = Math.max(0, inner);
      break;
    }
    case 'center':
      left += (w1 - w0) / 2;
      break;
    case 'scale':
      if (w0 !== 0) {
        left *= w1 / w0;
        width *= w1 / w0;
      }
      break;
    default:
      break;
  }

  switch (constraints.vertical) {
    case 'top':
      break;
    case 'bottom':
      top += h1 - h0;
      break;
    case 'topBottom': {
      const bottom0 = h0 - top - height;
      const inner = h1 - top - bottom0;
      height = Math.max(0, inner);
      break;
    }
    case 'center':
      top += (h1 - h0) / 2;
      break;
    case 'scale':
      if (h0 !== 0) {
        top *= h1 / h0;
        height *= h1 / h0;
      }
      break;
    default:
      break;
  }

  return { left, top, width, height };
}
