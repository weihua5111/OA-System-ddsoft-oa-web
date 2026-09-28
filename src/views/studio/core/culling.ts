/**
 * 20260922-chenweihua
 *
 * L4 视口裁剪（文档 11 §7.17 D19.2 / D19.4）：画布只渲染「视口内 + 缓冲带」的节点。
 *
 * 坐标口径（与 core/coords.ts 保持一致）：
 *   节点 left/top/width/height 均为画布世界坐标（DomNode 的 ancestorClipPath 直接
 *   拿子节点 left/top 减父节点 left/top 可佐证），屏幕 → 世界 = (screen - view) / zoom，
 *   因此视口世界矩形可由 view（屏幕偏移）与 size（视口屏幕尺寸）反推。
 *
 * 判定规则：
 *   1. 节点矩形与视口世界矩形（含缓冲带）相交才渲染。父容器在视口外、子节点在
 *      视口内时，子节点仍要渲染 —— 父子坐标独立，直接按自身矩形判定即可。
 *   2. 交互中的节点（选中 / 拖拽 / 矢量编辑 / 框选命中）即使视口外也强制保留：
 *      否则拖出视口时 DOM 被卸载，useBatchDrag 的 nodeRegistry.get 拿不到元素，
 *      批量移动的几何就断了。这就是 keep 参数的来源。
 *   3. 本模块只做纯计算，不碰 DOM；filter 保序，不改变 zIndex 层叠顺序。
 *   4. 20260923-chenweihua（P2-T38-01）：节点数 < VIEWPORT_CULL_THRESHOLD 跳过视口求交。
 *   5. 20260924-chenweihua（P2-T38-01 二刀）：可选 SpatialIndex 粗筛，平移帧从 O(n) 降到
 *      O(视口格子候选)；索引由调用方在 document.version 变化时重建，勿每帧重建。
 */

import { VIEWPORT_CULL_THRESHOLD } from './constants';
import type { SpatialIndex } from './spatial';

/** 视口「可见区域 + 缓冲带」的世界矩形 */
export interface WorldViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 视口状态：view.x / view.y 为视口相对画布原点的屏幕像素偏移 */
export interface ViewportLike {
  x: number;
  y: number;
  zoom: number;
}

/** 视口屏幕尺寸 */
export interface SizeLike {
  width: number;
  height: number;
}

/** 有世界矩形的节点（ComponentSchema 满足该形状） */
export interface RectNodeLike {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CullOptions {
  /** 覆盖默认 VIEWPORT_CULL_THRESHOLD；单测可传 0 强制走求交 */
  minCount?: number;
  /**
   * 已建好的空间索引（与 nodes 同源快照）。
   * 有则先 query 视口再精判；无则线性扫。20260924-chenweihua
   */
  index?: SpatialIndex;
}

/**
 * 缓冲带（屏幕像素）。
 * 平移 / 缩放落定前，视口边缘外提前渲染这一圈节点，画面不会露白边。
 * 240px ≈ 鼠标快速平移一帧的常规位移，足够视觉缓冲且不会过量渲染。
 */
export const CULL_BUFFER_PX = 240;

/**
 * 反推「视口 + 缓冲带」的世界矩形。
 * zoom 非法（<=0）时按 1 处理，避免除零把矩形炸成 Infinity。
 * 视口尺寸未就绪（0×0，画布挂载前的首帧）时返回「无限大」矩形：
 * 此时无从裁剪，全部节点放行，等 ResizeObserver 写入真实尺寸后再收敛。
 */
export function viewportWorldRect(view: ViewportLike, size: SizeLike, bufferPx = CULL_BUFFER_PX): WorldViewportRect {
  if (size.width <= 0 || size.height <= 0) {
    return { left: -Infinity, top: -Infinity, width: Infinity, height: Infinity };
  }
  const zoom = view.zoom > 0 ? view.zoom : 1;
  return {
    left: (-view.x - bufferPx) / zoom,
    top: (-view.y - bufferPx) / zoom,
    width: (size.width + bufferPx * 2) / zoom,
    height: (size.height + bufferPx * 2) / zoom
  };
}

/** 两个轴对齐矩形是否相交（面积 > 0 才算；相接 / 相切不渲染） */
export function rectsIntersect(a: WorldViewportRect, b: WorldViewportRect): boolean {
  return a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
}

/**
 * 单个节点是否应渲染：与世界视口矩形相交，或 id 在保活集里。
 * 父子链不影响判定（坐标独立，见文件头规则 1）。
 */
export function shouldRenderNode(node: RectNodeLike, worldRect: WorldViewportRect, keep: ReadonlySet<string>): boolean {
  if (keep.has(node.id)) return true;
  return rectsIntersect(node, worldRect);
}

/**
 * 批量裁剪：按原序（zIndex 序）筛出应渲染节点。
 * predicate 为可选的前置过滤（如 hidden 剔除），与相交判定在同一趟遍历内完成，
 * 避免 hidden 节点白白参与相交计算。keep 为空且矩形覆盖全画布时尽量走廉价的
 * 快速返回，避免大画布整档拷贝。
 */
export function cullVisibleNodes<T extends RectNodeLike>(
  nodes: readonly T[],
  worldRect: WorldViewportRect,
  keep: ReadonlySet<string>,
  canvas: SizeLike,
  predicate?: (node: T) => boolean,
  options?: CullOptions
): T[] {
  const minCount = options?.minCount ?? VIEWPORT_CULL_THRESHOLD;
  // 小文档全量挂载更快：省视口求交。20260923-chenweihua（P2-T38-01）
  if (nodes.length < minCount) {
    if (!predicate) return nodes as T[];
    return nodes.filter(predicate);
  }
  // 缓冲带已完整包住整个画布且无谓词（无 hidden 等前置过滤）：视口比画布大，
  // 裁剪没有意义，直接全部放行，避免大画布整档判定。
  if (!predicate && keep.size === 0) {
    const coversCanvas =
      worldRect.left <= 0 &&
      worldRect.top <= 0 &&
      worldRect.left + worldRect.width >= canvas.width &&
      worldRect.top + worldRect.height >= canvas.height;
    if (coversCanvas) return nodes as T[];
  }

  const index = options?.index;
  // 空间粗筛：视口有限时才有意义；Infinity 视口走线性。20260924-chenweihua
  if (
    index &&
    index.size > 0 &&
    Number.isFinite(worldRect.left) &&
    Number.isFinite(worldRect.top) &&
    Number.isFinite(worldRect.width) &&
    Number.isFinite(worldRect.height)
  ) {
    const candidate = new Set(
      index.query({
        left: worldRect.left,
        top: worldRect.top,
        width: worldRect.width,
        height: worldRect.height
      })
    );
    for (const id of keep) candidate.add(id);
    return nodes.filter(node => {
      if (!candidate.has(node.id)) return false;
      if (predicate && !predicate(node)) return false;
      return shouldRenderNode(node, worldRect, keep);
    });
  }

  return nodes.filter(node => {
    if (predicate && !predicate(node)) return false;
    return shouldRenderNode(node, worldRect, keep);
  });
}
