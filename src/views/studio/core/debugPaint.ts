/**
 * 调试覆盖层绘制：空间格子 / 吸附候选 / 视口裁剪框。
 *
 * 20260922-chenweihua
 * 依赖：core/coords.ts、types/geometry.ts、core/spatial.ts
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：屏幕像素绘制；颜色固定半透明，不读 CSS（避免拖拽中 getComputedStyle）。
 *       不依赖 overlayPainter，避免 core ↔ engine 环依赖。
 */

import { worldToLocal } from './coords';
import type { ContainerSize } from './coords';
import type { SpatialDebugCell } from './spatial';
import type { GuideCandidate, Rect } from '../types/geometry';
import type { ViewState } from '../types/schema';

/** 与 overlayPainter.PaintTarget 同形的最小子集 */
export interface DebugPaintTarget {
  ctx: CanvasRenderingContext2D;
  size: ContainerSize;
  view: ViewState;
}

const CELL_STROKE = 'rgba(14, 165, 233, 0.35)';
const CELL_FILL = 'rgba(14, 165, 233, 0.06)';
const CANDIDATE_STROKE = 'rgba(168, 85, 247, 0.45)';
const CULL_STROKE = 'rgba(234, 179, 8, 0.85)';

function crisp(value: number): number {
  return Math.round(value) + 0.5;
}

function rectIntersects(a: Rect, b: Rect): boolean {
  return a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
}

/** 画空间索引非空格子（仅与视口相交的） */
export function drawDebugSpatialCells(
  target: DebugPaintTarget,
  cells: readonly SpatialDebugCell[],
  viewWorld: Rect
): void {
  if (cells.length === 0) return;
  const { ctx, view } = target;
  ctx.save();
  ctx.lineWidth = 1;
  for (const cell of cells) {
    const box: Rect = { left: cell.left, top: cell.top, width: cell.width, height: cell.height };
    if (!rectIntersects(box, viewWorld)) continue;
    const tl = worldToLocal({ x: box.left, y: box.top }, view);
    const br = worldToLocal({ x: box.left + box.width, y: box.top + box.height }, view);
    const w = br.x - tl.x;
    const h = br.y - tl.y;
    if (w < 2 || h < 2) continue;
    ctx.fillStyle = CELL_FILL;
    ctx.strokeStyle = CELL_STROKE;
    ctx.fillRect(tl.x, tl.y, w, h);
    ctx.strokeRect(crisp(tl.x), crisp(tl.y), w, h);
  }
  ctx.restore();
}

/** 画吸附候选包围盒（会话中全量候选，非仅命中线） */
export function drawDebugSnapCandidates(target: DebugPaintTarget, candidates: readonly GuideCandidate[]): void {
  if (candidates.length === 0) return;
  const { ctx, view } = target;
  ctx.save();
  ctx.strokeStyle = CANDIDATE_STROKE;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  for (const c of candidates) {
    const tl = worldToLocal({ x: c.box.left, y: c.box.top }, view);
    const br = worldToLocal({ x: c.box.left + c.box.width, y: c.box.top + c.box.height }, view);
    ctx.rect(crisp(tl.x), crisp(tl.y), br.x - tl.x, br.y - tl.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** 画视口裁剪世界矩形（含缓冲） */
export function drawDebugCullRect(target: DebugPaintTarget, world: Rect): void {
  const { ctx, view } = target;
  const tl = worldToLocal({ x: world.left, y: world.top }, view);
  const br = worldToLocal({ x: world.left + world.width, y: world.top + world.height }, view);
  ctx.save();
  ctx.strokeStyle = CULL_STROKE;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(crisp(tl.x), crisp(tl.y), br.x - tl.x, br.y - tl.y);
  ctx.setLineDash([]);
  ctx.restore();
}
