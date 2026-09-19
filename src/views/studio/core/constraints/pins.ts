/**
 * 约束销钉交互（Figma 式）：点边销 / 中心 / 缩放，映射到 5 档约束。
 * 纯函数，面板与单测共用。
 * 20260918-chenweihua
 */

import type { Constraints } from '../../types/layout';

export type HPin = 'left' | 'right' | 'center' | 'scale';
export type VPin = 'top' | 'bottom' | 'center' | 'scale';

/** 水平销钉亮灭态（用于九宫格回显） */
export function hPinState(h: Constraints['horizontal']): {
  left: boolean;
  right: boolean;
  center: boolean;
  scale: boolean;
} {
  return {
    left: h === 'left' || h === 'leftRight',
    right: h === 'right' || h === 'leftRight',
    center: h === 'center',
    scale: h === 'scale'
  };
}

export function vPinState(v: Constraints['vertical']): {
  top: boolean;
  bottom: boolean;
  center: boolean;
  scale: boolean;
} {
  return {
    top: v === 'top' || v === 'topBottom',
    bottom: v === 'bottom' || v === 'topBottom',
    center: v === 'center',
    scale: v === 'scale'
  };
}

/**
 * 点水平销：边销互组、中心/缩放互斥。
 * leftRight 再点左 → 只留右；再点右 → 只留左。
 */
export function toggleHorizontalPin(current: Constraints['horizontal'], pin: HPin): Constraints['horizontal'] {
  if (pin === 'scale') return current === 'scale' ? 'left' : 'scale';
  if (pin === 'center') return current === 'center' ? 'left' : 'center';
  if (pin === 'left') {
    if (current === 'left') return 'left';
    if (current === 'leftRight') return 'right';
    if (current === 'right') return 'leftRight';
    return 'left';
  }
  // right
  if (current === 'right') return 'right';
  if (current === 'leftRight') return 'left';
  if (current === 'left') return 'leftRight';
  return 'right';
}

export function toggleVerticalPin(current: Constraints['vertical'], pin: VPin): Constraints['vertical'] {
  if (pin === 'scale') return current === 'scale' ? 'top' : 'scale';
  if (pin === 'center') return current === 'center' ? 'top' : 'center';
  if (pin === 'top') {
    if (current === 'top') return 'top';
    if (current === 'topBottom') return 'bottom';
    if (current === 'bottom') return 'topBottom';
    return 'top';
  }
  // bottom
  if (current === 'bottom') return 'bottom';
  if (current === 'topBottom') return 'top';
  if (current === 'top') return 'topBottom';
  return 'bottom';
}
