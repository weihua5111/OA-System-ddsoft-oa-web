/**
 * 迷你地图纯函数：内容∪视口包围盒、世界↔小图像素。
 * 对齐 miro minimap.js 的 bounds / transform / jump。
 * 20260919-chenweihua
 */

import type { ContainerSize } from '../coords';
import type { ViewState } from '../../types/schema';

export interface WorldRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MinimapXform {
  scale: number;
  ox: number;
  oy: number;
}

/** 当前视口在世界坐标下的矩形。 */
export function worldViewport(view: ViewState, size: ContainerSize): WorldRect {
  const zoom = view.zoom > 0 ? view.zoom : 1;
  return {
    left: -view.x / zoom,
    top: -view.y / zoom,
    width: Math.max(1, size.width / zoom),
    height: Math.max(1, size.height / zoom)
  };
}

/** 节点包围盒。空列表返回 null。 */
export function contentBounds(
  nodes: readonly { left: number; top: number; width: number; height: number }[]
): WorldRect | null {
  if (nodes.length === 0) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const node of nodes) {
    minX = Math.min(minX, node.left);
    minY = Math.min(minY, node.top);
    maxX = Math.max(maxX, node.left + node.width);
    maxY = Math.max(maxY, node.top + node.height);
  }
  return {
    left: minX,
    top: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY)
  };
}

/** 视野 = 内容 ∪ 视口，视口框始终落在小图里。 */
export function unionBounds(content: WorldRect | null, viewport: WorldRect): WorldRect {
  if (!content) return viewport;
  const left = Math.min(content.left, viewport.left);
  const top = Math.min(content.top, viewport.top);
  const right = Math.max(content.left + content.width, viewport.left + viewport.width);
  const bottom = Math.max(content.top + content.height, viewport.top + viewport.height);
  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top)
  };
}

export function minimapTransform(bounds: WorldRect, width: number, height: number, pad = 8): MinimapXform {
  const innerW = Math.max(1, width - pad * 2);
  const innerH = Math.max(1, height - pad * 2);
  const scale = Math.min(innerW / Math.max(bounds.width, 1), innerH / Math.max(bounds.height, 1));
  return {
    scale,
    ox: pad + (innerW - bounds.width * scale) / 2 - bounds.left * scale,
    oy: pad + (innerH - bounds.height * scale) / 2 - bounds.top * scale
  };
}

/** 小图像素 → 世界坐标。 */
export function minimapPointToWorld(px: number, py: number, xform: MinimapXform): { x: number; y: number } {
  const scale = xform.scale > 0 ? xform.scale : 1;
  return { x: (px - xform.ox) / scale, y: (py - xform.oy) / scale };
}
