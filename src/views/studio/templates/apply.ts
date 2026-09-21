/**
 * 把模板插入当前页：视口中心落点、排连线、一条「插入模板」撤销。
 * 20260919-chenweihua
 */

import { layoutConnector } from '../core/connector/route';
import type { ContainerSize } from '../core/coords';
import type { ViewState } from '../types/schema';
import type { BoardTemplate } from './catalog';

/** 与 miro applyTemplate 同口径：视口中心偏左上约 700×400。 */
export function templateOrigin(view: ViewState, size: ContainerSize): { left: number; top: number } {
  const zoom = view.zoom > 0 ? view.zoom : 1;
  const worldW = size.width > 0 ? size.width / zoom : 1400;
  const worldH = size.height > 0 ? size.height / zoom : 800;
  const worldLeft = -view.x / zoom;
  const worldTop = -view.y / zoom;
  return {
    left: Math.round(worldLeft + worldW / 2 - 700),
    top: Math.round(worldTop + worldH / 2 - 400)
  };
}

/** 对 build 出的节点就地 layout 连线（尚未入页）。 */
export function layoutTemplateConnectors(nodes: ReturnType<BoardTemplate['build']>): void {
  const byId = new Map(nodes.map(item => [item.id, item]));
  for (const node of nodes) {
    if (node.type === 'connector') layoutConnector(node, byId);
  }
}

/** 节点包围盒；空列表返回 null。 */
export function nodesBounds(nodes: { left: number; top: number; width: number; height: number }[]): {
  left: number;
  top: number;
  width: number;
  height: number;
} | null {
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
