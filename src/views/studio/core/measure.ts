/**
 * Alt 悬停量测内核（纯函数）。
 *
 * 依赖：types/geometry.ts、core/pageMargin.ts
 * 被依赖：composables/useMeasureHover.ts
 * 约束：
 *   1. 只产出 GapMark[]，不写 document、不碰 Vue —— 绘制复用 overlayPainter.drawGaps。
 *   2. 全部标记带 dashed:true，与拖拽等距实线区分（文档 16 Q4）。
 *   3. 有选区：量「选区并集 ↔ 悬停对象」间距 + 悬停对象尺寸；
 *      悬停落在选区自身或空悬停有选区：量尺寸（若有 target）+ 到画布四边距。
 *      无选区：量「悬停对象尺寸 + 到画布四边」（无 page 时回落到原点偏移）。
 *
 * 20260918-chenweihua
 * 20260922-chenweihua Alt 下恢复画布四边距（选中/移动无 Alt 仍看 SHOW_PAGE_MARGINS）。
 */

import type { GapMark, Rect } from '../types/geometry';
import { pageMarginMarks } from './pageMargin';

export interface MeasureInput {
  /** 选区并集；无选中为 null */
  reference: Rect | null;
  /** 悬停命中对象；无命中为 null（有选区+page 时可仍画四边距） */
  target: Rect | null;
  /** 画布世界矩形；传入则 Alt 量测画四边距 */
  page?: Rect | null;
}

/** 两矩形在垂直于 axis 方向上的重叠中点；无重叠则取两中心均值 */
function crossBetween(a: Rect, b: Rect, axis: 'x' | 'y'): number {
  if (axis === 'x') {
    const top = Math.max(a.top, b.top);
    const bottom = Math.min(a.top + a.height, b.top + b.height);
    if (bottom > top) return (top + bottom) / 2;
    return (a.top + a.height / 2 + b.top + b.height / 2) / 2;
  }
  const left = Math.max(a.left, b.left);
  const right = Math.min(a.left + a.width, b.left + b.width);
  if (right > left) return (left + right) / 2;
  return (a.left + a.width / 2 + b.left + b.width / 2) / 2;
}

function mark(partial: Omit<GapMark, 'related' | 'dashed'>): GapMark {
  return { ...partial, related: true, dashed: true };
}

/** 目标对象的宽高尺寸标记（顶边宽、左边高） */
function sizeMarks(box: Rect): GapMark[] {
  return [
    mark({
      axis: 'x',
      from: box.left,
      to: box.left + box.width,
      cross: box.top,
      gap: box.width
    }),
    mark({
      axis: 'y',
      from: box.top,
      to: box.top + box.height,
      cross: box.left,
      gap: box.height
    })
  ];
}

/**
 * 缩放时框自身四边边长（上下宽、左右高），虚线量测样式。
 * 任意边/角手柄拖动都要实时可见。20260922-chenweihua
 */
export function boxEdgeMarks(box: Rect): GapMark[] {
  if (!(box.width > 0) || !(box.height > 0)) return [];
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  return [
    mark({ axis: 'x', from: box.left, to: right, cross: box.top, gap: box.width }),
    mark({ axis: 'x', from: box.left, to: right, cross: bottom, gap: box.width }),
    mark({ axis: 'y', from: box.top, to: bottom, cross: box.left, gap: box.height }),
    mark({ axis: 'y', from: box.top, to: bottom, cross: right, gap: box.height })
  ];
}

/** 无 page 时：目标到页面原点 (0,0) 的偏移（旧行为兜底） */
function originMarks(box: Rect): GapMark[] {
  const out: GapMark[] = [];
  const midY = box.top + box.height / 2;
  const midX = box.left + box.width / 2;
  if (box.left !== 0) {
    const from = Math.min(0, box.left);
    const to = Math.max(0, box.left);
    out.push(mark({ axis: 'x', from, to, cross: midY, gap: Math.abs(box.left) }));
  }
  if (box.top !== 0) {
    const from = Math.min(0, box.top);
    const to = Math.max(0, box.top);
    out.push(mark({ axis: 'y', from, to, cross: midX, gap: Math.abs(box.top) }));
  }
  return out;
}

/** Alt 四边距：虚线 + kind=page 粉色。20260922-chenweihua */
function dashedPageMargins(box: Rect, page: Rect): GapMark[] {
  return pageMarginMarks(box, page).map(m => ({ ...m, dashed: true }));
}

/**
 * 两框之间的轴间距。
 * 仅在轴上无重叠时产出间距（重叠时间距为负/零，标注无意义）。
 */
function spacingMarks(a: Rect, b: Rect): GapMark[] {
  const out: GapMark[] = [];
  const aRight = a.left + a.width;
  const bRight = b.left + b.width;
  const aBottom = a.top + a.height;
  const bBottom = b.top + b.height;

  if (aRight <= b.left) {
    out.push(
      mark({
        axis: 'x',
        from: aRight,
        to: b.left,
        cross: crossBetween(a, b, 'x'),
        gap: b.left - aRight
      })
    );
  } else if (bRight <= a.left) {
    out.push(
      mark({
        axis: 'x',
        from: bRight,
        to: a.left,
        cross: crossBetween(a, b, 'x'),
        gap: a.left - bRight
      })
    );
  }

  if (aBottom <= b.top) {
    out.push(
      mark({
        axis: 'y',
        from: aBottom,
        to: b.top,
        cross: crossBetween(a, b, 'y'),
        gap: b.top - aBottom
      })
    );
  } else if (bBottom <= a.top) {
    out.push(
      mark({
        axis: 'y',
        from: bBottom,
        to: a.top,
        cross: crossBetween(a, b, 'y'),
        gap: a.top - bBottom
      })
    );
  }

  return out;
}

/**
 * 计算一帧量测标记。
 * target 为空且有 reference+page → 选区到画布四边（Alt 空悬停 / 刚按下 Alt）。
 * 同框：尺寸 + 四边距。异框：尺寸 + 两框间距。
 */
export function computeMeasure(input: MeasureInput): GapMark[] {
  const { reference, target, page } = input;
  if (!target) {
    if (reference && page) return dashedPageMargins(reference, page);
    return [];
  }

  const marks = sizeMarks(target);
  if (!reference) {
    if (page) marks.push(...dashedPageMargins(target, page));
    else marks.push(...originMarks(target));
    return marks;
  }

  const sameBox =
    reference.left === target.left &&
    reference.top === target.top &&
    reference.width === target.width &&
    reference.height === target.height;
  if (sameBox) {
    if (page) marks.push(...dashedPageMargins(target, page));
    return marks;
  }
  marks.push(...spacingMarks(reference, target));
  return marks;
}
