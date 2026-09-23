/**
 * 把模板插入当前页：视口中心落点、排连线、钳画布、一条「插入模板」撤销。
 * 20260919-chenweihua；T28-08 Canvas2D 钳画布 + 帧垫底。20260923-chenweihua
 */

import { layoutConnector } from '../core/connector/route';
import type { ContainerSize } from '../core/coords';
import { clamp } from '../core/geometry';
import type { ComponentSchema, ViewState } from '../types/schema';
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

/** 节点包围盒；空列表返回 null。连线不参与 AABB（几何由端口重算）。 */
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

/**
 * 同批插入层序：帧垫底 → 实体 → 连线顶层。
 * addComponents 按数组序递增 zIndex，避免帧盖住便签。20260923-chenweihua（T28-08）
 */
export function orderBoardTemplateNodes(nodes: ComponentSchema[]): ComponentSchema[] {
  let hasFrame = false;
  let hasConnector = false;
  for (let i = 0; i < nodes.length; i += 1) {
    const t = nodes[i]!.type;
    if (t === 'frame' || t === 'frameBoard') hasFrame = true;
    else if (t === 'connector') hasConnector = true;
  }
  if (!hasFrame && !hasConnector) return nodes;
  const frames: ComponentSchema[] = [];
  const solids: ComponentSchema[] = [];
  const connectors: ComponentSchema[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (n.type === 'connector') connectors.push(n);
    else if (n.type === 'frame' || n.type === 'frameBoard') frames.push(n);
    else solids.push(n);
  }
  return frames.concat(solids, connectors);
}

/**
 * 平移非连线节点使 AABB 落在画布内；超大贴左上（同 clampToCanvas）。
 * 平移后重 layout 连线。20260923-chenweihua（T28-08）
 */
export function clampTemplateGroupToCanvas(nodes: ComponentSchema[], canvas: ContainerSize): void {
  if (canvas.width <= 0 || canvas.height <= 0) return;
  const solids: ComponentSchema[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    if (nodes[i]!.type !== 'connector') solids.push(nodes[i]!);
  }
  const box = nodesBounds(solids);
  if (!box) return;
  const targetLeft = box.width > canvas.width ? 0 : clamp(box.left, 0, canvas.width - box.width);
  const targetTop = box.height > canvas.height ? 0 : clamp(box.top, 0, canvas.height - box.height);
  const dx = targetLeft - box.left;
  const dy = targetTop - box.top;
  if (dx === 0 && dy === 0) return;
  for (let i = 0; i < solids.length; i += 1) {
    solids[i]!.left += dx;
    solids[i]!.top += dy;
  }
  layoutTemplateConnectors(nodes);
}

/**
 * build → layout → 钳画布 → 层序稳定。Canvas2D / DOM 共用。
 * 落点与点击插入统一：组中心对齐视口中心。20260923-chenweihua
 */
export function prepareBoardTemplate(
  template: BoardTemplate,
  view: ViewState,
  viewportSize: ContainerSize,
  canvas: ContainerSize
): ComponentSchema[] {
  return prepareTemplateAtViewCenter(template.build, view, viewportSize, canvas);
}

/**
 * 任意模板 build（组件预设 / 页面 / 白板）在指定世界坐标落点并钳入画布。
 * 与素材投放同口径：落点=左上角，超出画布则平移贴边。20260923-chenweihua
 */
export function prepareTemplateNodes(
  build: (left: number, top: number) => ComponentSchema[],
  left: number,
  top: number,
  canvas: ContainerSize
): ComponentSchema[] {
  const nodes = build(left, top);
  layoutTemplateConnectors(nodes);
  clampTemplateGroupToCanvas(nodes, canvas);
  return orderBoardTemplateNodes(nodes);
}

/**
 * 视口中心世界坐标。20260923-chenweihua
 */
export function viewportCenterWorld(view: ViewState, size: ContainerSize): { left: number; top: number } {
  const zoom = view.zoom > 0 ? view.zoom : 1;
  const worldW = size.width > 0 ? size.width / zoom : 1400;
  const worldH = size.height > 0 ? size.height / zoom : 800;
  return {
    left: Math.round(-view.x / zoom + worldW / 2),
    top: Math.round(-view.y / zoom + worldH / 2)
  };
}

/** 平移非连线节点；有位移则重 layout 连线。20260923-chenweihua */
function translateTemplateSolids(nodes: ComponentSchema[], dx: number, dy: number): void {
  if (dx === 0 && dy === 0) return;
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]!;
    if (n.type === 'connector') continue;
    n.left += dx;
    n.top += dy;
  }
  layoutTemplateConnectors(nodes);
}

/**
 * 点击插入：单次 build，整组中心对齐视口中心，再钳入画布（不改 zoom）。
 * 20260923-chenweihua
 */
export function prepareTemplateAtViewCenter(
  build: (left: number, top: number) => ComponentSchema[],
  view: ViewState,
  viewportSize: ContainerSize,
  canvas: ContainerSize
): ComponentSchema[] {
  const center = viewportCenterWorld(view, viewportSize);
  const nodes = build(0, 0);
  layoutTemplateConnectors(nodes);
  const solids: ComponentSchema[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    if (nodes[i]!.type !== 'connector') solids.push(nodes[i]!);
  }
  const box = nodesBounds(solids);
  if (box) {
    translateTemplateSolids(
      nodes,
      Math.round(center.left - box.width / 2) - box.left,
      Math.round(center.top - box.height / 2) - box.top
    );
  }
  clampTemplateGroupToCanvas(nodes, canvas);
  return orderBoardTemplateNodes(nodes);
}
