/**
 * 20260922-chenweihua
 * 近乎等高/等宽提示（只显示，不吸附）。
 *
 * 依赖：types/geometry.ts、types/schema.ts
 * 被依赖：core/assistMarks.ts
 * 约束：阈值用世界单位；每轴最多 maxPairs 条；先精确后近似。
 */

import type { GapMark, Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';

const DEFAULT_MAX_PAIRS = 12;

export function detectSizeMatch(options: {
  box: Rect;
  pool: NodeBox[];
  /** 世界坐标阈值（通常 3/zoom） */
  threshold: number;
  maxPairs?: number;
}): GapMark[] {
  const maxPairs = options.maxPairs ?? DEFAULT_MAX_PAIRS;
  const threshold = options.threshold > 0 ? options.threshold : 0;
  const activeH = Math.round(options.box.height);
  const activeW = Math.round(options.box.width);
  if (activeH <= 0 && activeW <= 0) return [];

  const exactH: GapMark[] = [];
  const nearH: GapMark[] = [];
  const exactW: GapMark[] = [];
  const nearW: GapMark[] = [];

  for (const node of options.pool) {
    if (activeH > 0 && node.height > 0) {
      const other = Math.round(node.height);
      const diff = Math.abs(activeH - other);
      if (diff <= threshold) {
        const mark = sizeMark({
          kindAxis: 'height',
          other: node,
          value: other,
          diff
        });
        if (diff === 0) exactH.push(mark);
        else nearH.push(mark);
      }
    }
    if (activeW > 0 && node.width > 0) {
      const other = Math.round(node.width);
      const diff = Math.abs(activeW - other);
      if (diff <= threshold) {
        const mark = sizeMark({
          kindAxis: 'width',
          other: node,
          value: other,
          diff
        });
        if (diff === 0) exactW.push(mark);
        else nearW.push(mark);
      }
    }
    if (exactH.length + nearH.length >= maxPairs && exactW.length + nearW.length >= maxPairs) {
      break;
    }
  }

  return exactH.concat(nearH).slice(0, maxPairs).concat(exactW.concat(nearW).slice(0, maxPairs));
}

function sizeMark(input: { kindAxis: 'height' | 'width'; other: NodeBox; value: number; diff: number }): GapMark {
  const isWidth = input.kindAxis === 'width';
  const label =
    input.diff === 0
      ? `${isWidth ? '宽度' : '高度'}: ${input.value}px`
      : `${isWidth ? '宽度' : '高度'}差 ${input.diff}px`;
  // 文案锚在兄弟盒子外侧，避免盖住选区
  if (isWidth) {
    return {
      axis: 'x',
      from: input.other.left,
      to: input.other.left,
      cross: input.other.top + input.other.height / 2,
      gap: input.value,
      related: false,
      kind: 'size',
      label,
      // tone 在间距上是取色号，这里借来表达「差了多少」：0=精确对齐，绘制层据此换色换粗细
      tone: input.diff
    };
  }
  return {
    axis: 'y',
    from: input.other.top,
    to: input.other.top,
    cross: input.other.left + input.other.width / 2,
    gap: input.value,
    related: false,
    kind: 'size',
    label,
    tone: input.diff
  };
}
