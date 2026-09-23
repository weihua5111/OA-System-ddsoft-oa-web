/**
 * 画笔工具态笔刷（下一笔用色/粗细/平滑）。
 * 意图：落库与面板改选中笔迹时同步，避免 beginPen 永远默认色。
 * 20260923-chenweihua
 */

import { PEN_DEFAULT_COLOR, PEN_DEFAULT_WIDTH } from './penStroke';

let color = PEN_DEFAULT_COLOR;
let width = PEN_DEFAULT_WIDTH;
let smoothing = 0.5;

export function getPenBrush(): { color: string; width: number; smoothing: number } {
  return { color, width, smoothing };
}

export function setPenBrush(next: { color?: string; width?: number; smoothing?: number }): void {
  if (typeof next.color === 'string' && next.color) color = next.color;
  if (typeof next.width === 'number' && Number.isFinite(next.width)) {
    width = Math.min(40, Math.max(1, next.width));
  }
  if (typeof next.smoothing === 'number' && Number.isFinite(next.smoothing)) {
    smoothing = Math.min(1, Math.max(0, next.smoothing));
  }
}
