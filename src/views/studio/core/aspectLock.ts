/**
 * 固定宽高比（aspectLock）纯函数。
 *
 * 意图：缩放吸附 / 面板改一边尺寸后，把盒子拉回锁定比，且锚定边不动。
 * 与 sizeH/sizeV 的 hug·fill 无关；画布侧另由 es-drager equalProportion 承担实时手势。
 * 20260922-chenweihua
 */

import type { Rect } from '../types/geometry';
import type { ResizeSide } from './snap';

/** 与 DomNode / es-drager min 对齐，避免比例修正把节点压穿最小尺寸 */
export const ASPECT_MIN_SIZE = 8;

/** 当前盒子宽高比；宽或高非正时无法锁定 */
export function aspectRatioOf(box: Pick<Rect, 'width' | 'height'>): number | null {
  if (!(box.width > 0) || !(box.height > 0)) return null;
  return box.width / box.height;
}

/**
 * 面板改一边尺寸时，按锁定比例算完整宽高。
 * primary=width → 定宽求高；primary=height → 定高求宽。
 */
export function companionSize(
  primary: 'width' | 'height',
  value: number,
  ratio: number,
  minSize = ASPECT_MIN_SIZE
): { width: number; height: number } {
  const safe = Math.max(minSize, value);
  if (!(ratio > 0) || !Number.isFinite(ratio)) return { width: safe, height: safe };
  if (primary === 'width') {
    return { width: safe, height: Math.max(minSize, safe / ratio) };
  }
  return { width: Math.max(minSize, safe * ratio), height: safe };
}

/**
 * 吸附/取整后按起手比例把盒子拉回锁定比。
 *
 * - 角手柄：锚定对边，主导轴取变动更大的一边；
 * - 边手柄：锚定对边，次轴以起手盒中心对称扩展（对齐 es-drager / Figma）。
 */
export function applyAspectLockAfterResize(
  box: Rect,
  start: Rect,
  side: ResizeSide,
  ratio: number,
  minSize = ASPECT_MIN_SIZE
): Rect {
  if (!(ratio > 0) || !Number.isFinite(ratio)) {
    return { left: box.left, top: box.top, width: box.width, height: box.height };
  }

  const moveLeft = side === 'left' || side.endsWith('-left');
  const moveRight = side === 'right' || side.endsWith('-right');
  const moveTop = side === 'top' || side.startsWith('top-');
  const moveBottom = side === 'bottom' || side.startsWith('bottom');
  const movesX = moveLeft || moveRight;
  const movesY = moveTop || moveBottom;

  let primary: 'width' | 'height';
  if (movesX && !movesY) primary = 'width';
  else if (movesY && !movesX) primary = 'height';
  else {
    primary = Math.abs(box.width - start.width) >= Math.abs(box.height - start.height) ? 'width' : 'height';
  }

  // 先取整主导边再推次边，避免宽高各自 round 把比例打歪。20260922-chenweihua
  let width: number;
  let height: number;
  if (primary === 'width') {
    width = Math.max(minSize, Math.round(box.width));
    height = Math.max(minSize, Math.round(width / ratio));
  } else {
    height = Math.max(minSize, Math.round(box.height));
    width = Math.max(minSize, Math.round(height * ratio));
  }

  const anchorRight = start.left + start.width;
  const anchorBottom = start.top + start.height;

  let left: number;
  let top: number;
  if (movesX && movesY) {
    left = moveLeft ? anchorRight - width : start.left;
    top = moveTop ? anchorBottom - height : start.top;
  } else if (movesX) {
    left = moveLeft ? anchorRight - width : start.left;
    top = start.top + (start.height - height) / 2;
  } else {
    top = moveTop ? anchorBottom - height : start.top;
    left = start.left + (start.width - width) / 2;
  }

  return { left: Math.round(left), top: Math.round(top), width, height };
}
