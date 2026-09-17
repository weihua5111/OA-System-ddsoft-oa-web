/**
 * 20260917-chenweihua
 * 等间距检测（纯算法，不依赖 Vue 与 DOM）。
 *
 * 依赖：types/geometry.ts、types/schema.ts（NodeBox）、core/constants.ts
 * 被依赖：core/snap.ts、composables/useSnapEngine.ts
 * 约束：
 *   1. **相邻配对在建索引时算一次**（buildSpacingIndex），每帧只算「与被拖对象相关」的那几个。
 *      全局 O(n²) 扫描在 2000 节点下是 400 万次比较，每帧都算必卡（文档 09 §3.2）。
 *   2. 等距判定用容差（GAP_TOLERANCE），不用严格相等 —— 手拖不可能精确到整数，
 *      严格相等几乎永不触发，Figma 判定的是「看起来相等」。
 *   3. **X 轴与 Y 轴的间距不串组**：水平方向的一对只在 xs 里找邻居，
 *      否则一个「为了水平等距而摆放」的竖向对象会被误标记。
 */

import type { Axis, GapMark, Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { GAP_MIN_DISPLAY, GAP_NEIGHBOR_LIMIT, GAP_TOLERANCE } from './constants';

/** 相邻静态对的间距信息。拖拽开始时算好，整个手势内只读 */
export interface StaticPair {
  axis: Axis;
  /** 间距段起点（沿 axis 方向的文档坐标） */
  from: number;
  /** 间距段终点 */
  to: number;
  /** 垂直于 axis 的标注位置 */
  cross: number;
  gap: number;
}

/** 等间距索引：静态对象的排序快照与相邻配对，两者都是在拖拽起手时算一次 */
export interface SpacingIndex {
  xs: NodeBox[];
  ys: NodeBox[];
  pairs: StaticPair[];
}

/** 每段等间距最多展示 6 个，再多屏幕上全是数字，反而看不清（文档 09 §3.4） */
const MAX_MARKS = 6;

/** 取矩形在轴上的起止 */
function spanOf(box: NodeBox, axis: Axis): { start: number; end: number } {
  return axis === 'x' ? { start: box.left, end: box.left + box.width } : { start: box.top, end: box.top + box.height };
}

/** 取矩形在垂直于轴方向上的中心，用作标注线的位置 */
function crossOf(box: NodeBox, axis: Axis): number {
  return axis === 'x' ? box.top + box.height / 2 : box.left + box.width / 2;
}

/** 两个盒子在垂直方向上的中点，标注画在这里最贴近视觉重心 */
function midCross(a: NodeBox, b: NodeBox, axis: Axis): number {
  return (crossOf(a, axis) + crossOf(b, axis)) / 2;
}

/**
 * 构造等间距索引。
 *
 * 排序一次、配对一次：拖拽期间对象集合不变（拖拽不增删对象），
 * 所以这份快照在整个手势里都有效 —— 这是性能的关键。
 */
export function buildSpacingIndex(nodes: NodeBox[]): SpacingIndex {
  const xs = [...nodes].sort((a, b) => a.left - b.left);
  const ys = [...nodes].sort((a, b) => a.top - b.top);

  const pairs: StaticPair[] = [];
  collectPairs(xs, 'x', pairs);
  collectPairs(ys, 'y', pairs);
  return { xs, ys, pairs };
}

/**
 * 收集同轴上相邻对象的间距。
 *
 * 只看**相邻**的一对：中间隔着第三个对象的两个对象，它们的间距不是视觉上的「空隙」，
 * 标出来会让用户误以为可以直接对齐到那一格。
 */
function collectPairs(sorted: NodeBox[], axis: Axis, out: StaticPair[]): void {
  for (let i = 0; i + 1 < sorted.length; i += 1) {
    const left = sorted[i];
    const right = sorted[i + 1];
    const from = spanOf(left, axis).end;
    const to = spanOf(right, axis).start;
    // 太窄的缝隙不标：贴边的对象之间那点空隙没有对齐价值，标出来反而干扰
    if (to - from >= GAP_MIN_DISPLAY) {
      out.push({ axis, from, to, cross: midCross(left, right, axis), gap: to - from });
    }
  }
}

/** 找紧邻活动对象的前一个与后一个对象（在该轴上不重叠、且是最近的那个） */
function nearestNeighbors(
  sorted: NodeBox[],
  moving: { start: number; end: number },
  axis: Axis
): { prev: NodeBox | null; next: NodeBox | null } {
  let prev: NodeBox | null = null;
  let next: NodeBox | null = null;
  for (const box of sorted) {
    const span = spanOf(box, axis);
    if (span.end <= moving.start) {
      if (!prev || span.end > spanOf(prev, axis).end) prev = box;
    } else if (span.start >= moving.end && !next) {
      // 数组已按起点升序，第一个满足的就是最近的右侧邻居，可以立即收手
      next = box;
      break;
    }
  }
  return { prev, next };
}

function isNear(a: number, b: number): boolean {
  return Math.abs(a - b) <= GAP_TOLERANCE;
}

/**
 * 每帧检测等间距。
 *
 * 两级检测（文档 09 §3.2）：
 *   L1 局部 —— 活动对象与左右（上下）最近邻居的间距是否相等，覆盖绝大多数实际使用；
 *   L2 邻域 —— 静态 Pair 里是否存在与活动对象间距相等的另一对，让用户看到「页面上还有同样宽的一道缝」。
 */
export function detectSpacing(options: { index: SpacingIndex; box: Rect }): GapMark[] {
  const moving = { id: '', ...options.box };
  const related = [...detectAxis(options, moving, 'x'), ...detectAxis(options, moving, 'y')];
  const marks = [...related, ...matchStaticPairs(options.index.pairs, related)];

  // 超出上限时保留间距最小的一段：大间距到处都有，小间距才是用户真正想对齐的
  return marks.sort((a, b) => a.gap - b.gap).slice(0, MAX_MARKS);
}

/** 单轴的 L1 局部检测：活动对象两侧间距是否相等 */
function detectAxis(options: { index: SpacingIndex; box: Rect }, moving: NodeBox, axis: Axis): GapMark[] {
  const sorted = axis === 'x' ? options.index.xs : options.index.ys;
  if (sorted.length === 0) return [];

  const span = spanOf(moving, axis);
  const { prev, next } = nearestNeighbors(sorted, span, axis);
  if (!prev || !next) return [];

  const before = span.start - spanOf(prev, axis).end;
  const after = spanOf(next, axis).start - span.end;
  if (before < GAP_MIN_DISPLAY || after < GAP_MIN_DISPLAY) return [];
  if (!isNear(before, after)) return [];

  return [
    {
      axis,
      from: spanOf(prev, axis).end,
      to: span.start,
      cross: midCross(prev, moving, axis),
      gap: before,
      related: true
    },
    {
      axis,
      from: span.end,
      to: spanOf(next, axis).start,
      cross: midCross(moving, next, axis),
      gap: after,
      related: true
    }
  ];
}

/**
 * L2 邻域检测：把与活动对象间距相等的其它静态对也标出来。
 *
 * 只比 GAP_NEIGHBOR_LIMIT 对以内 —— 远处的对象即使间距相同，用户也看不到，
 * 标出来只会让满屏都是数字（文档 09 §3.2「不做全局 O(n²) 扫描」）。
 */
function matchStaticPairs(pairs: StaticPair[], related: GapMark[]): GapMark[] {
  const references = related.map(mark => mark.gap);
  if (references.length === 0) return [];

  return pairs
    .slice(0, GAP_NEIGHBOR_LIMIT)
    .filter(pair => references.some(gap => isNear(gap, pair.gap)))
    .map(pair => ({ ...pair, related: false }));
}
