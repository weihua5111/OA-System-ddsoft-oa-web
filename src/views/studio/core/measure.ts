/**
 * Alt 悬停量测内核（纯函数）。
 *
 * 依赖：types/geometry.ts
 * 被依赖：composables/useMeasureHover.ts
 * 约束：
 *   1. 只产出 GapMark[]，不写 document、不碰 Vue —— 绘制复用 overlayPainter.drawGaps。
 *   2. 全部标记带 dashed:true，与拖拽等距实线区分（文档 16 Q4）。
 *   3. 有选区：量「选区并集 ↔ 悬停对象」间距 + 悬停对象尺寸；
 *      无选区：量「悬停对象尺寸 + 到页面原点」(文档 16 Q5)。
 *
 * 20260918-chenweihua
 */

import type { GapMark, Rect } from '../types/geometry';

export interface MeasureInput {
  /** 选区并集；无选中为 null */
  reference: Rect | null;
  /** 悬停命中对象；无命中为 null（此时不画任何标记） */
  target: Rect | null;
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

/** 目标对象的宽高尺寸标记 */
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

/** 无选区时：目标到页面原点 (0,0) 的偏移 */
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
 * target 为空 → 空数组（松 Alt / 未命中时由调用方 clear）。
 * 若 target 与 reference 是同一框（悬停落在选区自身），只画尺寸，不画自对自间距。
 */
export function computeMeasure(input: MeasureInput): GapMark[] {
  const { reference, target } = input;
  if (!target) return [];

  const marks = sizeMarks(target);
  if (!reference) {
    marks.push(...originMarks(target));
    return marks;
  }

  // 同一框：尺寸已够，再加间距会得到 0 或负段
  const sameBox =
    reference.left === target.left &&
    reference.top === target.top &&
    reference.width === target.width &&
    reference.height === target.height;
  if (!sameBox) marks.push(...spacingMarks(reference, target));
  return marks;
}
