/**
 * 工具点放 / 面板投放 / 拖拽定尺寸创建（纯函数，不写 store）。
 * DOM 与 Canvas2D 共用，避免两套口径漂移。20260923-chenweihua
 * 20260924-chenweihua：createNodeFromRect（D3.13 拖拽绘制）。
 */

import { clampToCanvas, type ContainerSize } from './coords';
import { getMaterial } from '../materials';
import { SHAPE_TO_COMPONENT, type ShapeTypeId, type StudioToolId } from '../stores/tool';
import type { Point, Rect } from '../types/geometry';
import type { ComponentSchema } from '../types/schema';

/** 创建类工具 → 素材 key；非创建类返回 null。 */
export function materialKeyForTool(toolId: StudioToolId, shape: ShapeTypeId): string | null {
  switch (toolId) {
    case 'sticky':
      return 'whiteboard.sticky';
    case 'text':
      return 'basic.text';
    case 'shape':
      return `whiteboard.${SHAPE_TO_COMPONENT[shape]}`;
    case 'table':
      return 'layout.table';
    case 'frame':
      return 'layout.frame';
    case 'image':
      return 'basic.image';
    case 'comment':
      return 'whiteboard.comment';
    default:
      return null;
  }
}

/**
 * 按世界点生成已钳制的节点（未入页）。
 * anchor=center：点击放置；topLeft：面板拖放预览左上角。
 */
export function createPlacedNode(
  materialKey: string,
  world: Point,
  canvas: ContainerSize,
  anchor: 'center' | 'topLeft'
): ComponentSchema | null {
  const material = getMaterial(materialKey);
  if (!material) return null;
  const size = material.defaultSize;
  const raw =
    anchor === 'center'
      ? {
          left: world.x - size.width / 2,
          top: world.y - size.height / 2,
          width: size.width,
          height: size.height
        }
      : { left: world.x, top: world.y, width: size.width, height: size.height };
  const rect = clampToCanvas(raw, canvas);
  return material.create(rect.left, rect.top);
}

/** 按拖出矩形创建节点（宽高覆盖默认尺寸）。20260924-chenweihua（D3.13） */
export function createNodeFromRect(
  materialKey: string,
  rect: Rect,
  canvas: ContainerSize
): ComponentSchema | null {
  const material = getMaterial(materialKey);
  if (!material) return null;
  const clamped = clampToCanvas(
    {
      left: rect.left,
      top: rect.top,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height)
    },
    canvas
  );
  const node = material.create(clamped.left, clamped.top);
  node.width = clamped.width;
  node.height = clamped.height;
  return node;
}
