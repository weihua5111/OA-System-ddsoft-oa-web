/**
 * 20260917-chenweihua
 * 三个坐标空间之间的换算：世界 ↔ 容器局部 ↔ 客户端。
 *
 * 依赖：types/geometry.ts、types/schema.ts（ViewState）、core/constants.ts、./geometry（clamp/roundTo）
 * 被依赖：composables/useDragFromPanel.ts、engine/dom/CanvasDom.vue、composables/useCanvasZoom.ts
 * 约束：
 *   1. 全部为纯函数，不触碰 DOM 以外的任何状态 —— DOM 容器矩形必须作为参数传入，
 *      函数内部不许 `document.querySelector`，否则单测没法驱动、多画布场景也会串。
 *   2. 「世界坐标」是 Schema 里 left/top/width/height 的坐标系，不随缩放平移变化；
 *      「容器局部」是相对画布视口左上角的屏幕像素；「客户端」是 clientX/clientY。
 *   3. 视口变换固定为 `translate(view.x, view.y) scale(view.zoom)`，即先缩放后平移。
 *      若哪天改成先平移后缩放，本文件所有公式都要重写 —— 改动前先看这条。
 */

import type { Point, Rect } from '../types/geometry';
import type { ViewState } from '../types/schema';
import { MAX_ZOOM, MIN_ZOOM } from './constants';
import { clamp, roundTo } from './geometry';

/** DOM 容器的矩形。只取用到的两个字段，便于单测直接构造字面量 */
export interface ContainerBox {
  left: number;
  top: number;
}

/** 容器可视尺寸，用于 fitRect 计算适配比例 */
export interface ContainerSize {
  width: number;
  height: number;
}

/**
 * 客户端坐标 → 世界坐标。
 *
 * 减去容器矩形是**必须的**：画布不贴着页面左上角（左边有素材面板、上面有顶栏），
 * 漏掉 `- left` 会让投放点整体偏移一个面板宽度，且缩放后更容易被误判成「吸附不准」。
 */
export function clientToWorld(client: Point, box: ContainerBox, view: ViewState): Point {
  return {
    x: (client.x - box.left - view.x) / view.zoom,
    y: (client.y - box.top - view.y) / view.zoom
  };
}

/** 世界坐标 → 容器局部坐标（覆盖层画线用）。与 clientToWorld 互为逆运算 */
export function worldToLocal(world: Point, view: ViewState): Point {
  return {
    x: world.x * view.zoom + view.x,
    y: world.y * view.zoom + view.y
  };
}

/** 世界 X → 容器局部 X（标尺顶轴专用薄封装） */
export function worldToScreenX(worldX: number, view: ViewState): number {
  return worldX * view.zoom + view.x;
}

/** 世界 Y → 容器局部 Y（标尺左轴专用薄封装） */
export function worldToScreenY(worldY: number, view: ViewState): number {
  return worldY * view.zoom + view.y;
}

/** 容器局部 X → 世界 X */
export function screenToWorldX(screenX: number, view: ViewState): number {
  return (screenX - view.x) / view.zoom;
}

/** 容器局部 Y → 世界 Y */
export function screenToWorldY(screenY: number, view: ViewState): number {
  return (screenY - view.y) / view.zoom;
}

/** 世界坐标 → 客户端坐标。逆运算，用于把画布内的点换算给浏览器原生 API */
export function worldToClient(world: Point, box: ContainerBox, view: ViewState): Point {
  const local = worldToLocal(world, view);
  return { x: local.x + box.left, y: local.y + box.top };
}

/**
 * 以某个容器局部点为锚点缩放。
 *
 * 直接改 zoom 会让画面以左上角为原点"离心"，滚轮缩放必须走这里：
 * 锚点在缩放前后必须落在同一个世界坐标上（即用户滚轮指向的位置不动）。
 * 推导：world = (local - x) / zoom 缩放前后相等 → x' = local - (local - x) * (z / zoom)。
 */
export function zoomAt(view: ViewState, anchor: Point, nextZoom: number): ViewState {
  const zoom = roundTo(clamp(nextZoom, MIN_ZOOM, MAX_ZOOM));
  const k = zoom / view.zoom;
  return {
    zoom,
    x: anchor.x - (anchor.x - view.x) * k,
    y: anchor.y - (anchor.y - view.y) * k
  };
}

/**
 * 让矩形完整落入视口（居中 + 适配），返回新的视图状态。
 *
 * padding 用屏幕像素：留白应当是恒定的视觉距离，随内容缩放会显得忽大忽小。
 * 尺寸为 0 或负值时退化为 100% 居中，避免除零产生 Infinity 把画布甩到无穷远。
 */
export function fitRect(rect: Rect, size: ContainerSize, padding = 48): ViewState {
  const usableW = size.width - padding * 2;
  const usableH = size.height - padding * 2;
  if (rect.width <= 0 || rect.height <= 0 || usableW <= 0 || usableH <= 0) {
    return { zoom: 1, x: size.width / 2 - rect.width / 2, y: size.height / 2 - rect.height / 2 };
  }
  const zoom = roundTo(clamp(Math.min(usableW / rect.width, usableH / rect.height), MIN_ZOOM, MAX_ZOOM));
  return {
    zoom,
    x: size.width / 2 - (rect.left + rect.width / 2) * zoom,
    y: size.height / 2 - (rect.top + rect.height / 2) * zoom
  };
}

/**
 * 把矩形约束在画布范围内（需求第 8 条：拖不出画布）。
 *
 * 尺寸超过画布时优先贴左上角 —— 此时"居中"与"贴边"都无从谈起，
 * 贴左上角至少保证左上角可见，用户能立刻看出该缩小画布还是缩小组件。
 */
export function clampToCanvas(rect: Rect, canvas: ContainerSize): Rect {
  const width = Math.min(rect.width, canvas.width);
  const height = Math.min(rect.height, canvas.height);
  return {
    left: clamp(rect.left, 0, Math.max(canvas.width - width, 0)),
    top: clamp(rect.top, 0, Math.max(canvas.height - height, 0)),
    width,
    height
  };
}
