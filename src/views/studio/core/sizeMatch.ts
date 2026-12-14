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

/**
 * 等高/等宽候选索引（优化清单 B4 / P0-3）。
 *
 * 原实现每帧对整池线性扫描两遍（高度一遍、宽度一遍）：25 页项目不算什么，
 * 2000 节点页面在 120Hz 指针下就是每秒 48 万次比较。
 *
 * 这里在**拖拽起手**建一次按 height / width 排序的下标表，之后每帧只做两次
 * 二分范围查询 + 对命中的少量候选做原有分类。索引内容与池绑定（拖拽期池不变），
 * 因此和 useSnapEngine 的「起手建索引、结束清空」生命周期一致。
 */
export interface SizeMatchIndex {
  pool: NodeBox[];
  /** pool 下标，按 height 升序 */
  byHeight: number[];
  /** pool 下标，按 width 升序 */
  byWidth: number[];
}

export function buildSizeMatchIndex(pool: NodeBox[]): SizeMatchIndex {
  const asc = (key: 'height' | 'width') => (a: number, b: number) => pool[a]![key] - pool[b]![key] || a - b;
  return {
    pool,
    byHeight: pool.map((_, index) => index).sort(asc('height')),
    byWidth: pool.map((_, index) => index).sort(asc('width'))
  };
}

/** 取 [center - threshold, center + threshold] 区间内的 pool 下标（两轴） */
function rangeIndices(
  order: readonly number[],
  pool: readonly NodeBox[],
  key: 'height' | 'width',
  center: number,
  threshold: number
): number[] {
  if (order.length === 0) return [];
  const low = center - threshold;
  const high = center + threshold;
  let lo = 0;
  let hi = order.length;
  // 下界：第一个 value >= low
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pool[order[mid]!]![key] < low) lo = mid + 1;
    else hi = mid;
  }
  const out: number[] = [];
  for (let i = lo; i < order.length; i += 1) {
    if (pool[order[i]!]![key] > high) break;
    out.push(order[i]!);
  }
  return out;
}

export function detectSizeMatch(options: {
  box: Rect;
  pool: NodeBox[];
  /** 世界坐标阈值（通常 3/zoom） */
  threshold: number;
  /** 选中/被拖的组件 id：不跟自己比，否则必定判成等高/等宽 */
  excludeIds?: ReadonlySet<string> | null;
  maxPairs?: number;
}): GapMark[] {
  const maxPairs = options.maxPairs ?? DEFAULT_MAX_PAIRS;
  const threshold = options.threshold > 0 ? options.threshold : 0;
  const exclude = options.excludeIds ?? null;
  const activeH = Math.round(options.box.height);
  const activeW = Math.round(options.box.width);
  if (activeH <= 0 && activeW <= 0) return [];

  const exactH: GapMark[] = [];
  const nearH: GapMark[] = [];
  const exactW: GapMark[] = [];
  const nearW: GapMark[] = [];

  for (const node of options.pool) {
    // 池是全量候选，选中/被拖的那几个不能跟自己比——否则必定判成等高/等宽
    if (exclude === null || !exclude.has(node.id)) {
      const h = Math.round(node.height);
      const diffH = Math.abs(activeH - h);
      if (activeH > 0 && node.height > 0 && diffH <= threshold) {
        const mark = sizeMark({ kindAxis: 'height', other: node, value: h, diff: diffH });
        if (diffH === 0) exactH.push(mark);
        else nearH.push(mark);
      }
      const w = Math.round(node.width);
      const diffW = Math.abs(activeW - w);
      if (activeW > 0 && node.width > 0 && diffW <= threshold) {
        const mark = sizeMark({ kindAxis: 'width', other: node, value: w, diff: diffW });
        if (diffW === 0) exactW.push(mark);
        else nearW.push(mark);
      }
    }
    if (exactH.length + nearH.length >= maxPairs && exactW.length + nearW.length >= maxPairs) {
      break;
    }
  }

  return exactH.concat(nearH).slice(0, maxPairs).concat(exactW.concat(nearW).slice(0, maxPairs));
}

/**
 * 与 detectSizeMatch 逐条等价，只是候选来自索引区间查询。
 *
 * 输出顺序刻意保持「池序 + 先精确后近似」：候选按下标升序回放，与原全池线性扫描
 * 的遍历顺序一致，因此截断到 maxPairs 时选中的也是同样的那几条。
 */
export function detectSizeMatchFromIndex(options: {
  index: SizeMatchIndex;
  box: Rect;
  threshold: number;
  excludeIds?: ReadonlySet<string> | null;
  maxPairs?: number;
}): GapMark[] {
  const maxPairs = options.maxPairs ?? DEFAULT_MAX_PAIRS;
  const threshold = options.threshold > 0 ? options.threshold : 0;
  const exclude = options.excludeIds ?? null;
  const activeH = Math.round(options.box.height);
  const activeW = Math.round(options.box.width);
  if (activeH <= 0 && activeW <= 0) return [];

  const { pool, byHeight, byWidth } = options.index;
  const candidates = new Set<number>();
  if (activeH > 0 && threshold >= 0) {
    for (const index of rangeIndices(byHeight, pool, 'height', activeH, threshold)) candidates.add(index);
  }
  if (activeW > 0 && threshold >= 0) {
    for (const index of rangeIndices(byWidth, pool, 'width', activeW, threshold)) candidates.add(index);
  }
  if (candidates.size === 0) return [];
  const ordered = [...candidates].sort((a, b) => a - b);

  const exactH: GapMark[] = [];
  const nearH: GapMark[] = [];
  const exactW: GapMark[] = [];
  const nearW: GapMark[] = [];

  for (const index of ordered) {
    const node = pool[index]!;
    if (exclude === null || !exclude.has(node.id)) {
      const h = Math.round(node.height);
      const diffH = Math.abs(activeH - h);
      if (activeH > 0 && node.height > 0 && diffH <= threshold) {
        const mark = sizeMark({ kindAxis: 'height', other: node, value: h, diff: diffH });
        if (diffH === 0) exactH.push(mark);
        else nearH.push(mark);
      }
      const w = Math.round(node.width);
      const diffW = Math.abs(activeW - w);
      if (activeW > 0 && node.width > 0 && diffW <= threshold) {
        const mark = sizeMark({ kindAxis: 'width', other: node, value: w, diff: diffW });
        if (diffW === 0) exactW.push(mark);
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
