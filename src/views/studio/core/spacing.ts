/**
 * 20260917-chenweihua
 * 拖动间距（纯算法，不依赖 Vue 与 DOM）。
 *
 * 依赖：types/geometry.ts、types/schema.ts（NodeBox）、core/constants.ts
 * 被依赖：core/snap.ts、composables/useSnapEngine.ts
 * 约束：
 *   1. 每条缝量相邻：同一行/列（含边贴齐），或对角且夹缝里没有别的对象。隔着别人的不穿过去量。
 *   2. 同宽按取整后的缝宽计，横竖放在一起：出现至少两次就上同一个颜色，不限位置、不限方向。
 *      起手分桶，帧内不再两两扫描。隔着别人的缝仍然不穿过去量。
 *   3. 拖动时，活动缝靠近某个同宽（阈值内）就贴到那个整数缝宽。参考线已经吸住的轴不再改。
 *   4. 连线、画笔不进这个索引（调用方过滤）。
 *   5. 起手建索引：夹缝伸入表按需缓存、from-to 去重分桶、齐边可达用终点二分；语义不变。
 *   6. 索引按整页候选全量建（选中/被拖的也在里面），查询时用 excludeIds 把它们抹掉。
 *      索引因此与选区无关：改选区只重投影，不重建（500 节点实测 55.8ms → 1.1ms）。
 *      代价是「穿过选中对象的那条缝」不再计数——它本来就是被选中对象占着的假缝。
 * 20260922-chenweihua
 */

import type { Axis, GapMark, Rect } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { GAP_MIN_DISPLAY } from './constants';

/**
 * 起手记下的一条相邻缝。拖动期间只读。`a`/`b` 是两端组件 id：查询时按 id 排除选中/被拖的那些。
 * `alts` 是与它同 from-to、同 cross 的等价配对（成对存放）：一条缝常有两对盒子都够得着
 * （对角两侧互为镜像），去重只留一个代表；代表正好是选中对象时改用等价端，缝才不会凭空消失。
 */
interface StaticPair {
  axis: Axis;
  a: string;
  b: string;
  alts?: string[];
  from: number;
  to: number;
  cross: number;
  gap: number;
  band: number;
  bandSize: number;
}

/** 等间距索引。排序和分桶都在拖拽起手做一次。水平与垂直分开存，计数合在一起，同宽用同一个颜色。 */
export interface SpacingIndex {
  xs: NodeBox[];
  ys: NodeBox[];
  /** 取整缝宽 → 同一行上真正相邻的缝 */
  byGapX: Map<number, StaticPair[]>;
  /** 取整缝宽 → 同一列上真正相邻的缝 */
  byGapY: Map<number, StaticPair[]>;
  /** 横竖加在一起的缝宽次数。帧内只读 */
  counts: Map<number, number>;
  /** 起手时横竖合计出现至少两次的相邻缝。帧内只做遮挡过滤。 */
  equalX: GapMark[];
  equalY: GapMark[];
  /** 全部相邻缝的扁平列表（与 byGapX/byGapY 里同一批对象）：按 id 排除后重算同距时遍历它 */
  pairs: StaticPair[];
}

function spanOf(box: NodeBox, axis: Axis): { start: number; end: number } {
  return axis === 'x' ? { start: box.left, end: box.left + box.width } : { start: box.top, end: box.top + box.height };
}

/** 垂直于间距方向的重叠段。边贴齐也算同一行/列；落在对方内部的一条线不算。 */
function overlapOf(a: NodeBox, b: NodeBox, axis: Axis): { start: number; size: number } | null {
  const a0 = axis === 'x' ? a.top : a.left;
  const a1 = axis === 'x' ? a.top + a.height : a.left + a.width;
  const b0 = axis === 'x' ? b.top : b.left;
  const b1 = axis === 'x' ? b.top + b.height : b.left + b.width;
  const start = Math.max(a0, b0);
  const end = Math.min(a1, b1);
  const size = end - start;
  if (size > 0) return { start, size };
  // 一个的终点贴着另一个的起点（含半像素误差）。中间还有空档的不算同一条带
  const flush = Math.abs(a1 - b0) <= 0.5 || Math.abs(b1 - a0) <= 0.5;
  if (!flush) return null;
  return { start: size === 0 ? end : a1 < b0 ? a1 : b1, size: 0 };
}

/**
 * 量缝用的交叉带宽。同行/同列用重叠段；对角则夹缝整段用来判遮挡，绘制落在中线细色块。
 * 20260922-chenweihua
 */
function crossBand(
  a: NodeBox,
  b: NodeBox,
  axis: Axis
): { paint: { start: number; size: number }; clear: { start: number; size: number } } | null {
  const overlap = overlapOf(a, b, axis);
  if (overlap) return { paint: overlap, clear: overlap };
  const a0 = axis === 'x' ? a.top : a.left;
  const a1 = axis === 'x' ? a.top + a.height : a.left + a.width;
  const b0 = axis === 'x' ? b.top : b.left;
  const b1 = axis === 'x' ? b.top + b.height : b.left + b.width;
  if (a1 < b0) {
    const clear = { start: a1, size: b0 - a1 };
    return { paint: { start: a1 + clear.size / 2, size: 0 }, clear };
  }
  if (b1 < a0) {
    const clear = { start: b1, size: a0 - b1 };
    return { paint: { start: b1 + clear.size / 2, size: 0 }, clear };
  }
  return null;
}

/** 一条轴上的预展开表：建索引时把所有盒子的轴向跨度与交叉两端各算一次，配对循环里只读不建对象 */
interface AxisTable {
  n: number;
  start: Float64Array;
  end: Float64Array;
  c0: Float64Array;
  c1: Float64Array;
}

function buildAxisTable(sorted: NodeBox[], axis: Axis): AxisTable {
  const n = sorted.length;
  const table: AxisTable = {
    n,
    start: new Float64Array(n),
    end: new Float64Array(n),
    c0: new Float64Array(n),
    c1: new Float64Array(n)
  };
  for (let i = 0; i < n; i += 1) {
    const box = sorted[i];
    if (axis === 'x') {
      table.start[i] = box.left;
      table.end[i] = box.left + box.width;
      table.c0[i] = box.top;
      table.c1[i] = box.top + box.height;
    } else {
      table.start[i] = box.top;
      table.end[i] = box.top + box.height;
      table.c0[i] = box.left;
      table.c1[i] = box.left + box.width;
    }
  }
  return table;
}

/** 与 overlapOf 同判据，只是不建对象：先看两个盒子有没有共用一条交叉带 */
function sameCrossBand(table: AxisTable, i: number, j: number): boolean {
  const start = Math.max(table.c0[i], table.c0[j]);
  const size = Math.min(table.c1[i], table.c1[j]) - start;
  if (size > 0) return true;
  // 一个的终点贴着另一个的起点（含半像素误差）也算同一条带
  return Math.abs(table.c1[i] - table.c0[j]) <= 0.5 || Math.abs(table.c1[j] - table.c0[i]) <= 0.5;
}

/** 对角情形要判通畅的那段：两个盒子在交叉方向上隔开的那一段 */
function cornerClearBand(table: AxisTable, i: number, j: number): { start: number; size: number } | null {
  if (table.c1[i] < table.c0[j]) return { start: table.c1[i], size: table.c0[j] - table.c1[i] };
  if (table.c1[j] < table.c0[i]) return { start: table.c1[j], size: table.c0[i] - table.c1[j] };
  return null;
}

/**
 * 夹缝矩形里有没有别的盒子。
 * 中间段按排序下标扫；身子伸进夹缝的按需算「越过左缘终点」表，避免起手 O(n²) 全预建。
 * 起手把跨度预展开成定长数组：这里每帧要跑几十万次，靠临时对象解盒子会把 GC 压满。
 * 20260922-chenweihua
 */
function corridorClear(
  table: AxisTable,
  fromIndex: number,
  toIndex: number,
  from: number,
  to: number,
  bandStart: number,
  bandSize: number,
  extenders: ExtenderCache
): boolean {
  const cross0 = bandSize > 0 ? bandStart : bandStart - 0.5;
  const cross1 = bandSize > 0 ? bandStart + bandSize : bandStart + 0.5;
  for (let k = fromIndex + 1; k < toIndex; k += 1) {
    if (table.start[k] < to && table.end[k] > from && table.c0[k] < cross1 && table.c1[k] > cross0) return false;
  }
  const earlier = extenders.forIndex(fromIndex);
  for (let n = 0; n < earlier.length; n += 1) {
    const k = earlier[n];
    if (table.start[k] < to && table.end[k] > from && table.c0[k] < cross1 && table.c1[k] > cross0) return false;
  }
  return true;
}

/** 按需缓存：排在 i 前且轴向终点越过 i 终点的下标。20260922-chenweihua */
interface ExtenderCache {
  forIndex(i: number): number[];
}

function createExtenderCache(sorted: NodeBox[], axis: Axis): ExtenderCache {
  const ends = new Float64Array(sorted.length);
  for (let i = 0; i < sorted.length; i += 1) ends[i] = spanOf(sorted[i], axis).end;
  const memo: (number[] | undefined)[] = Array.from({ length: sorted.length });
  return {
    forIndex(i: number) {
      const hit = memo[i];
      if (hit) return hit;
      const leftEnd = ends[i];
      const list: number[] = [];
      for (let k = 0; k < i; k += 1) {
        if (ends[k] > leftEnd) list.push(k);
      }
      memo[i] = list;
      return list;
    }
  };
}

/** 按轴向终点排序，供对角去重二分找齐边邻居。20260922-chenweihua */
interface EndEntry {
  end: number;
  index: number;
}

function buildEnds(sorted: NodeBox[], axis: Axis): EndEntry[] {
  const ends: EndEntry[] = Array.from({ length: sorted.length });
  for (let i = 0; i < sorted.length; i += 1) {
    ends[i] = { end: spanOf(sorted[i], axis).end, index: i };
  }
  ends.sort((a, b) => a.end - b.end || a.index - b.index);
  return ends;
}

/** 终点落在 from±0.5 的下标；命中回调返回 true 则提前结束。20260922-chenweihua */
function eachEndingNear(ends: EndEntry[], from: number, visit: (index: number) => boolean): boolean {
  const low = from - 0.5;
  const high = from + 0.5;
  let lo = 0;
  let hi = ends.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ends[mid].end < low) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < ends.length && ends[i].end <= high; i += 1) {
    if (visit(ends[i].index)) return true;
  }
  return false;
}

/**
 * 对角缝是否与已有同行缝重复。
 * 齐边对象必须真能量到同一个右侧（夹缝通畅），不能只因纵坐标碰到就判重复。
 * 20260922-chenweihua
 */
function sameBandReachable(
  sorted: NodeBox[],
  table: AxisTable,
  leftIndex: number,
  rightIndex: number,
  axis: Axis,
  extenders: ExtenderCache
): boolean {
  if (rightIndex <= leftIndex) return false;
  const left = sorted[leftIndex];
  const right = sorted[rightIndex];
  const overlap = overlapOf(left, right, axis);
  if (!overlap) return false;
  const from = table.end[leftIndex];
  const to = table.start[rightIndex];
  if (to - from < GAP_MIN_DISPLAY) return false;
  return corridorClear(table, leftIndex, rightIndex, from, to, overlap.start, overlap.size, extenders);
}

function cornerRedundant(
  sorted: NodeBox[],
  table: AxisTable,
  leftIndex: number,
  rightIndex: number,
  axis: Axis,
  from: number,
  ends: EndEntry[],
  extenders: ExtenderCache
): boolean {
  return eachEndingNear(ends, from, index => {
    if (index === leftIndex || index === rightIndex) return false;
    return sameBandReachable(sorted, table, index, rightIndex, axis, extenders);
  });
}

/**
 * 已收录的 from-to 缝。对角去重用，按 from 取整分桶，避免扫全部分桶表。
 * 20260922-chenweihua
 */
interface GapSpanIndex {
  add(pair: StaticPair): void;
  /** 这条 from-to 已经收过就返回 true，顺带把等价端记到同 cross 的代表缝上 */
  absorb(candidate: TwinCandidate): boolean;
}

/** 与某条已收缝同 from-to 的候选：几何一样就只是代表不同 */
interface TwinCandidate {
  from: number;
  to: number;
  cross: number;
  a: string;
  b: string;
}

/** 一条已收录缝的占位：from-to 用于去重，cross 用来认等价配对 */
interface SpanEntry {
  from: number;
  to: number;
  cross: number;
  pair: StaticPair;
}

function createGapSpanIndex(): GapSpanIndex {
  const byFrom = new Map<number, SpanEntry[]>();
  const near = (from: number, to: number, visit: (entry: SpanEntry) => boolean): boolean => {
    const key = Math.round(from);
    for (let k = key - 1; k <= key + 1; k += 1) {
      const bucket = byFrom.get(k);
      if (!bucket) continue;
      for (const span of bucket) {
        if (Math.abs(span.from - from) <= 0.5 && Math.abs(span.to - to) <= 0.5 && visit(span)) return true;
      }
    }
    return false;
  };
  return {
    add(pair: StaticPair) {
      const key = Math.round(pair.from);
      const entry: SpanEntry = { from: pair.from, to: pair.to, cross: pair.cross, pair };
      const bucket = byFrom.get(key);
      if (bucket) bucket.push(entry);
      else byFrom.set(key, [entry]);
    },
    absorb(candidate: TwinCandidate) {
      let seen = false;
      near(candidate.from, candidate.to, span => {
        seen = true;
        if (Math.abs(span.cross - candidate.cross) > 0.5) return false;
        const alts = span.pair.alts ?? [];
        alts.push(candidate.a, candidate.b);
        span.pair.alts = alts;
        return true;
      });
      return seen;
    }
  };
}

/**
 * 构造索引：排序一次，相邻缝（含对角且夹缝为空）按缝宽分桶一次。
 * 拖拽不增删对象，这份快照整个手势都有效。
 */
export function buildSpacingIndex(nodes: NodeBox[]): SpacingIndex {
  const xs = [...nodes].sort((a, b) => a.left - b.left);
  const ys = [...nodes].sort((a, b) => a.top - b.top);
  const byGapX = new Map<number, StaticPair[]>();
  const byGapY = new Map<number, StaticPair[]>();
  collectPairs(xs, 'x', byGapX);
  collectPairs(ys, 'y', byGapY);
  const counts = mergeCounts(byGapX, byGapY);
  return {
    xs,
    ys,
    byGapX,
    byGapY,
    counts,
    equalX: equalMarks(byGapX, counts),
    equalY: equalMarks(byGapY, counts),
    pairs: flattenPairs(byGapX, byGapY)
  };
}

/** 把分桶的相邻缝摊平成一条列表：按 id 过滤后重算同距时只需遍历一次 */
function flattenPairs(byGapX: Map<number, StaticPair[]>, byGapY: Map<number, StaticPair[]>): StaticPair[] {
  const out: StaticPair[] = [];
  const add = (byGap: Map<number, StaticPair[]>) => {
    for (const pairs of byGap.values()) {
      for (const pair of pairs) out.push(pair);
    }
  };
  add(byGapX);
  add(byGapY);
  return out;
}

/** 横竖缝宽次数加在一起。同一数值只要出现两次，方向不同也算同距。 */
function mergeCounts(byGapX: Map<number, StaticPair[]>, byGapY: Map<number, StaticPair[]>): Map<number, number> {
  const counts = new Map<number, number>();
  const add = (byGap: Map<number, StaticPair[]>) => {
    for (const [key, pairs] of byGap) counts.set(key, (counts.get(key) ?? 0) + pairs.length);
  };
  add(byGapX);
  add(byGapY);
  return counts;
}

/** 缝宽在横竖合计里出现至少两次的相邻缝。选中时直接画这份。 */
function equalMarks(byGap: Map<number, StaticPair[]>, counts: Map<number, number>): GapMark[] {
  const out: GapMark[] = [];
  for (const [key, pairs] of byGap) {
    if ((counts.get(key) ?? 0) < 2) continue;
    for (const pair of pairs) out.push({ ...pair, related: false, equal: key });
  }
  return out;
}

/** 选中时要画的同距缝：画布上所有取整后出现至少两次的相邻缝，上下左右都在。 */
export function listEqualGaps(index: SpacingIndex): GapMark[] {
  if (index.equalX.length === 0) return index.equalY;
  if (index.equalY.length === 0) return index.equalX;
  return index.equalX.concat(index.equalY);
}

/** 先收同行/同列，再收对角；对角若与已有 from-to 相同或齐边已能量通则跳过。 */
function collectPairs(sorted: NodeBox[], axis: Axis, byGap: Map<number, StaticPair[]>): void {
  const table = buildAxisTable(sorted, axis);
  const spans = createGapSpanIndex();
  const ends = buildEnds(sorted, axis);
  const extenders = createExtenderCache(sorted, axis);
  collectBandPairs(sorted, table, axis, byGap, spans, extenders);
  collectCornerPairs(sorted, table, axis, byGap, spans, ends, extenders);
}

function collectBandPairs(
  sorted: NodeBox[],
  table: AxisTable,
  axis: Axis,
  byGap: Map<number, StaticPair[]>,
  spans: GapSpanIndex,
  extenders: ExtenderCache
): void {
  for (let i = 0; i < table.n; i += 1) {
    const left = sorted[i];
    const leftEnd = table.end[i];
    for (let j = i + 1; j < table.n; j += 1) {
      // 先不建对象判一次同带：这一层是 O(n²)，绝大多数候选在这里就被否掉
      if (!sameCrossBand(table, i, j)) continue;
      const right = sorted[j];
      const rightStart = table.start[j];
      if (rightStart < leftEnd) {
        if (table.end[j] > leftEnd) break;
        continue;
      }
      if (left.groupId && left.groupId === right.groupId) break;
      const gap = rightStart - leftEnd;
      if (gap < GAP_MIN_DISPLAY) continue;
      const overlap = overlapOf(left, right, axis);
      if (!overlap) continue;
      if (!corridorClear(table, i, j, leftEnd, rightStart, overlap.start, overlap.size, extenders)) continue;
      pushPair(byGap, spans, axis, left, right, leftEnd, rightStart, gap, overlap);
    }
  }
}

function collectCornerPairs(
  sorted: NodeBox[],
  table: AxisTable,
  axis: Axis,
  byGap: Map<number, StaticPair[]>,
  spans: GapSpanIndex,
  ends: EndEntry[],
  extenders: ExtenderCache
): void {
  for (let i = 0; i < table.n; i += 1) {
    const left = sorted[i];
    const leftEnd = table.end[i];
    for (let j = i + 1; j < table.n; j += 1) {
      const right = sorted[j];
      // 同带（含半像素贴齐）的对角交给上一轮，这里只看交叉方向真的隔开的两个盒子
      const clear = sameCrossBand(table, i, j) ? null : cornerClearBand(table, i, j);
      if (!clear) continue;
      const rightStart = table.start[j];
      if (rightStart < leftEnd) continue;
      if (left.groupId && left.groupId === right.groupId) continue;
      const gap = rightStart - leftEnd;
      if (gap < GAP_MIN_DISPLAY) continue;
      if (clear.size > gap) continue;
      // 去重只留一个代表，但要记下等价的另一端：代表被排除时改用等价端，这条缝才不丢
      const twin: TwinCandidate = {
        from: leftEnd,
        to: rightStart,
        cross: clear.start + clear.size / 2,
        a: left.id,
        b: right.id
      };
      if (spans.absorb(twin)) continue;
      // 先判夹缝通畅：挡住的对角不必再做齐边可达（更贵）。20260922-chenweihua
      if (!corridorClear(table, i, j, leftEnd, rightStart, clear.start, clear.size, extenders)) continue;
      if (cornerRedundant(sorted, table, i, j, axis, leftEnd, ends, extenders)) continue;
      // 对角缝画在中线上，宽度 0：crossBand 对这种情形给出的 paint 就是这一段的中点
      pushPair(byGap, spans, axis, left, right, leftEnd, rightStart, gap, {
        start: clear.start + clear.size / 2,
        size: 0
      });
    }
  }
}

function pushPair(
  byGap: Map<number, StaticPair[]>,
  spans: GapSpanIndex,
  axis: Axis,
  left: NodeBox,
  right: NodeBox,
  from: number,
  to: number,
  gap: number,
  band: { start: number; size: number }
): void {
  const pair: StaticPair = {
    axis,
    a: left.id,
    b: right.id,
    from,
    to,
    cross: band.start + band.size / 2,
    gap,
    band: band.start,
    bandSize: band.size
  };
  const key = Math.round(gap);
  const bucket = byGap.get(key);
  if (bucket) bucket.push(pair);
  else byGap.set(key, [pair]);
  spans.add(pair);
}

/**
 * 每帧：被拖对象四周最近的缝，加上画布上所有同宽相邻缝。
 * 同宽按横竖合计：取整后出现至少两次就写入 equal，同一数值同一颜色。
 * 20260921-chenweihua
 */
/**
 * 查询视角：索引是全量建的（含选中/被拖的），这里按 id 把它们的缝抹掉。
 * 好处是索引与选区解耦——改选区不再重建索引，只重分桶。20260922-chenweihua
 */
interface SpacingView {
  counts: Map<number, number>;
  equalX: GapMark[];
  equalY: GapMark[];
  byGapX: Map<number, StaticPair[]>;
  byGapY: Map<number, StaticPair[]>;
}

function projectView(index: SpacingIndex, exclude: ReadonlySet<string>): SpacingView {
  const byGapX = new Map<number, StaticPair[]>();
  const byGapY = new Map<number, StaticPair[]>();
  for (const pair of index.pairs) {
    if (survives(pair, exclude)) {
      const bucket = pair.axis === 'x' ? byGapX : byGapY;
      const key = Math.round(pair.gap);
      const list = bucket.get(key);
      if (list) list.push(pair);
      else bucket.set(key, [pair]);
    }
  }
  const counts = mergeCounts(byGapX, byGapY);
  return { counts, byGapX, byGapY, equalX: equalMarks(byGapX, counts), equalY: equalMarks(byGapY, counts) };
}

/** 两端都在排除集里才真的没这条缝；代表被排除了就换等价端——同一条缝常常有两对盒子都够得着 */
function survives(pair: StaticPair, exclude: ReadonlySet<string>): boolean {
  if (!exclude.has(pair.a) && !exclude.has(pair.b)) return true;
  const alts = pair.alts;
  if (!alts) return false;
  for (let i = 0; i + 1 < alts.length; i += 2) {
    if (!exclude.has(alts[i]) && !exclude.has(alts[i + 1])) return true;
  }
  return false;
}

/** 没有排除项就直接用原索引，省一次投影 */
function viewOf(index: SpacingIndex, exclude?: ReadonlySet<string> | null): SpacingView {
  if (!exclude || exclude.size === 0) return index;
  return projectView(index, exclude);
}

export function detectSpacing(options: {
  index: SpacingIndex;
  box: Rect;
  groupId?: string | null;
  /** 选中/被拖的组件 id：它们的缝不参与，索引本身不用重建 */
  excludeIds?: ReadonlySet<string> | null;
}): GapMark[] {
  const exclude = options.excludeIds ?? null;
  const moving = movingBox(options.box, options.groupId);
  const query: LiveQuery = { moving, exclude };
  const live = detectAxis(options.index, 'x', query).concat(detectAxis(options.index, 'y', query));
  return finishGaps(live, viewOf(options.index, exclude), moving);
}

/**
 * 移动一帧的间距：先在对齐后的盒子上算吸附，没吸上就复用这次邻居扫描画标记。
 * 吸上了再按最终位置扫一次，标签显示的是吸稳后的缝宽。
 * 20260922-chenweihua
 */
export function resolveMoveSpacing(options: {
  index: SpacingIndex;
  box: Rect;
  groupId?: string | null;
  threshold: number;
  holdX?: boolean;
  holdY?: boolean;
  excludeIds?: ReadonlySet<string> | null;
}): { dx: number; dy: number; gaps: GapMark[] } {
  const exclude = options.excludeIds ?? null;
  const view = viewOf(options.index, exclude);
  const moving = movingBox(options.box, options.groupId);
  const query: LiveQuery = { moving, exclude };
  const liveX = detectAxis(options.index, 'x', query);
  const liveY = detectAxis(options.index, 'y', query);
  const dx = options.holdX ? 0 : axisSnap(liveX, moving, { counts: view.counts, threshold: options.threshold });
  const dy = options.holdY ? 0 : axisSnap(liveY, moving, { counts: view.counts, threshold: options.threshold });

  if (dx === 0 && dy === 0) {
    return { dx: 0, dy: 0, gaps: finishGaps(liveX.concat(liveY), view, moving) };
  }

  const final = movingBox(
    {
      left: options.box.left + dx,
      top: options.box.top + dy,
      width: options.box.width,
      height: options.box.height
    },
    options.groupId
  );
  const after: LiveQuery = { moving: final, exclude };
  const live = detectAxis(options.index, 'x', after).concat(detectAxis(options.index, 'y', after));
  return { dx, dy, gaps: finishGaps(live, view, final) };
}

/** 活动缝上色，再挂上画布里已有的同宽缝。view 可能是原索引，也可能是按 id 排除后的投影 */
function finishGaps(live: GapMark[], view: SpacingView, moving: NodeBox): GapMark[] {
  const matched = colorLive(live, view.counts);
  const extras: GapMark[] = [];
  appendEqual(extras, { marks: view.equalX, buckets: view.byGapX, matched }, moving);
  appendEqual(extras, { marks: view.equalY, buckets: view.byGapY, matched }, moving);
  return live.concat(extras);
}

/**
 * 活动缝靠近同宽时的修正量。已经等于目标缝宽时修正为 0。
 * 同一轴上两个方向抢不同修正、幅度又一样时不吸，避免来回抖。
 * 20260921-chenweihua
 */
export function snapEqualSpacing(options: {
  index: SpacingIndex;
  box: Rect;
  groupId?: string | null;
  threshold: number;
  excludeIds?: ReadonlySet<string> | null;
}): { dx: number; dy: number } {
  const exclude = options.excludeIds ?? null;
  const moving = movingBox(options.box, options.groupId);
  const counts = viewOf(options.index, exclude).counts;
  const query: LiveQuery = { moving, exclude };
  return {
    dx: axisSnap(detectAxis(options.index, 'x', query), moving, {
      counts,
      threshold: options.threshold
    }),
    dy: axisSnap(detectAxis(options.index, 'y', query), moving, {
      counts,
      threshold: options.threshold
    })
  };
}

function movingBox(box: Rect, groupId?: string | null): NodeBox {
  return {
    id: '',
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    groupId: groupId ?? null
  };
}

/** 活动缝与静物缝横竖加在一起凑满两次才写 equal。返回「静物里还不到两次、靠活动缝才凑上」的键。 */
function colorLive(live: GapMark[], counts: Map<number, number>): Set<number> {
  const active = new Map<number, number>();
  for (const mark of live) {
    const key = Math.round(mark.gap);
    active.set(key, (active.get(key) ?? 0) + 1);
  }
  const matched = new Set<number>();
  for (const [key, count] of active) {
    const staticCount = counts.get(key) ?? 0;
    if (count + staticCount < 2) continue;
    if (staticCount < 2) matched.add(key);
    for (const mark of live) {
      if (Math.round(mark.gap) === key) mark.equal = key;
    }
  }
  return matched;
}

/** 起手已同宽的缝全部带上；再补上这一帧才凑成同宽、静物里只有一条的缝。 */
function appendEqual(
  out: GapMark[],
  source: { marks: GapMark[]; buckets: Map<number, StaticPair[]>; matched: Set<number> },
  moving: NodeBox
): void {
  for (const mark of source.marks) {
    if (!coversMoving(mark, moving)) out.push(mark);
  }
  for (const key of source.matched) {
    const pairs = source.buckets.get(key);
    if (!pairs) continue;
    for (const pair of pairs) {
      if (coversMoving(pair, moving)) continue;
      out.push({ ...pair, related: false, equal: key });
    }
  }
}

function axisSnap(live: GapMark[], moving: NodeBox, snap: { counts: Map<number, number>; threshold: number }): number {
  if (!(snap.threshold > 0) || live.length === 0) return 0;
  const targets = equalTargetKeys(snap.counts, live);
  if (targets.length === 0) return 0;
  const candidates: number[] = [];
  for (const mark of live) {
    const target = nearestKey(mark.gap, targets, snap.threshold);
    if (target === null) continue;
    const delta = gapDelta(mark, moving, target);
    if (Math.abs(delta) < 1e-6) continue;
    candidates.push(delta);
  }
  if (candidates.length === 0) return 0;
  candidates.sort((a, b) => Math.abs(a) - Math.abs(b));
  const bestAbs = Math.abs(candidates[0]);
  const first = candidates[0];
  for (let i = 1; i < candidates.length; i += 1) {
    if (Math.abs(Math.abs(candidates[i]) - bestAbs) > 1e-6) break;
    if (Math.abs(candidates[i] - first) > 1e-6) return 0;
  }
  return first;
}

/** 横竖合计已有两次，或这一帧活动缝凑满两次，这个整数缝宽才能当吸附目标。 */
function equalTargetKeys(counts: Map<number, number>, live: GapMark[]): number[] {
  const active = new Map<number, number>();
  for (const mark of live) {
    const key = Math.round(mark.gap);
    active.set(key, (active.get(key) ?? 0) + 1);
  }
  const keys: number[] = [];
  const seen = new Set<number>();
  for (const [key, staticCount] of counts) {
    if (staticCount + (active.get(key) ?? 0) >= 2) {
      keys.push(key);
      seen.add(key);
    }
  }
  for (const [key, count] of active) {
    if (!seen.has(key) && count >= 2) keys.push(key);
  }
  return keys;
}

function nearestKey(gap: number, keys: number[], threshold: number): number | null {
  let best: number | null = null;
  let bestAbs = Infinity;
  let tied = false;
  for (const key of keys) {
    const distance = Math.abs(key - gap);
    if (distance <= threshold) {
      if (best === null || distance < bestAbs) {
        best = key;
        bestAbs = distance;
        tied = false;
      } else if (distance === bestAbs) {
        tied = true;
      }
    }
  }
  return tied ? null : best;
}

/**
 * 邻居在起点一侧：正向移动会把缝拉大。邻居在终点一侧：正向移动会把缝压小。
 */
function gapDelta(mark: GapMark, moving: NodeBox, target: number): number {
  const span = spanOf(moving, mark.axis);
  const onStart = Math.abs(mark.to - span.start) <= Math.abs(mark.from - span.end);
  return onStart ? target - mark.gap : mark.gap - target;
}

/** 这条静态缝已经被拖对象占住，再画会穿在对象身上 */
function coversMoving(
  pair: { axis: Axis; from: number; to: number; band?: number; bandSize?: number },
  moving: NodeBox
): boolean {
  if (pair.band === undefined || pair.bandSize === undefined) return false;
  const span = spanOf(moving, pair.axis);
  if (pair.from >= span.end || pair.to <= span.start) return false;
  const m0 = pair.axis === 'x' ? moving.top : moving.left;
  const m1 = pair.axis === 'x' ? moving.top + moving.height : moving.left + moving.width;
  return pair.band < m1 && pair.band + pair.bandSize > m0;
}

/** 待判通畅的一条夹缝：轴向区间 [from,to] × 交叉方向带 [start, start+size] */
interface LiveProbe {
  neighborId: string;
  from: number;
  to: number;
  start: number;
  size: number;
}

/** 夹缝里有没有别的静物挡住：只在候选挡路者里查，与查全表等价但快一个量级 */
function blockersClear(blockers: LiveBlocker[], probe: LiveProbe): boolean {
  const cross0 = probe.size > 0 ? probe.start : probe.start - 0.5;
  const cross1 = probe.size > 0 ? probe.start + probe.size : probe.start + 0.5;
  for (const box of blockers) {
    if (box.id === probe.neighborId) continue;
    if (!(box.start < probe.to && box.end > probe.from)) continue;
    if (box.c0 < cross1 && box.c1 > cross0) return false;
  }
  return true;
}

/**
 * 活动对象这一轴上所有通畅邻缝：同行/同列可多个，对角夹缝空也算。
 * 不再只取最近一个——右边叠两个要对各自出线与数值。
 * 20260922-chenweihua
 */
/** 一次查询的输入：活动对象 + 要排除的 id。绑在一起传，省得函数参数超限 */
interface LiveQuery {
  moving: NodeBox;
  exclude: ReadonlySet<string> | null;
}

function detectAxis(index: SpacingIndex, axis: Axis, query: LiveQuery): GapMark[] {
  const sorted = axis === 'x' ? index.xs : index.ys;
  if (sorted.length === 0) return [];

  const { moving } = query;
  const span = spanOf(moving, axis);
  const marks: GapMark[] = [];
  // 挡在夹缝里的只可能是交叉方向与活动对象有重叠的盒子。每个候选都全表扫一遍是
  // O(n²)：500 节点随机布局实测单帧 12.7ms，拖帧直接爆预算。先收一次候选挡路者，
  // 同行/同列分支只在这份里查；对角分支的夹缝可能落在活动对象交叉范围之外，仍查全表。
  // 20260922-chenweihua
  const blockers = buildBlockers(sorted, axis, query);
  const scan: LiveScan = { near: blockers.filter(blocker => blocker.overlaps), all: blockers };
  for (const box of sorted) {
    // 索引是全量建的：选中/被拖的自己不能当邻居，也不能挡自己的缝
    if (sameGroup(moving, box) || (query.exclude !== null && query.exclude.has(box.id))) continue;
    const other = spanOf(box, axis);
    if (other.end <= span.start) {
      tryPushLiveNeighbor(marks, scan, moving, box, axis, other.end, span.start, true);
    } else if (other.start >= span.end) {
      tryPushLiveNeighbor(marks, scan, moving, box, axis, span.end, other.start, false);
    }
  }
  return marks;
}

/** 本帧挡路者：`near` 是与活动对象交叉重叠的那批，`all` 是全表（对角夹缝要用） */
interface LiveScan {
  near: LiveBlocker[];
  all: LiveBlocker[];
}

/**
 * 挡路者的预展开：轴向跨度与交叉方向两端只算一次，候选循环里不再重复解盒子。
 * `overlaps` 记它是否与活动对象在交叉方向有重叠——同行/同列的夹缝带落在活动对象身上，
 * 只有这类盒子挡得住；对角的夹缝可能落在活动对象之外，得查全表。
 */
interface LiveBlocker {
  id: string;
  start: number;
  end: number;
  c0: number;
  c1: number;
  overlaps: boolean;
}

function buildBlockers(sorted: NodeBox[], axis: Axis, query: LiveQuery): LiveBlocker[] {
  const { moving, exclude } = query;
  // 外扩 1px：夹缝带宽度为 0（两端刚好贴齐）时会被撑成 ±0.5，挡路者可能只蹭到这条边
  const m0 = (axis === 'x' ? moving.top : moving.left) - 1;
  const m1 = (axis === 'x' ? moving.top + moving.height : moving.left + moving.width) + 1;
  const out: LiveBlocker[] = [];
  for (const box of sorted) {
    const c0 = axis === 'x' ? box.top : box.left;
    const c1 = axis === 'x' ? box.top + box.height : box.left + box.width;
    const span = spanOf(box, axis);
    const drop = exclude !== null && exclude.has(box.id);
    if (!drop) out.push({ id: box.id, start: span.start, end: span.end, c0, c1, overlaps: c0 < m1 && c1 > m0 });
  }
  return out;
}

/**
 * 通畅则写入一条活动缝。neighborIsLeft：邻居在活动对象起点一侧。
 * 20260922-chenweihua
 */
function tryPushLiveNeighbor(
  out: GapMark[],
  scan: LiveScan,
  moving: NodeBox,
  neighbor: NodeBox,
  axis: Axis,
  from: number,
  to: number,
  neighborIsLeft: boolean
): void {
  const gap = to - from;
  if (gap < GAP_MIN_DISPLAY) return;
  const overlap = overlapOf(moving, neighbor, axis);
  if (overlap) {
    const probe = { neighborId: neighbor.id, from, to, start: overlap.start, size: overlap.size };
    if (!blockersClear(scan.near, probe)) return;
    if (neighborIsLeft) pushLive(out, axis, from, to, neighbor, moving);
    else pushLive(out, axis, from, to, moving, neighbor);
    return;
  }
  const band = crossBand(moving, neighbor, axis);
  if (!band || band.paint.size !== 0) return;
  if (band.clear.size > gap) return;
  // 对角的夹缝可能整段落在活动对象交叉范围之外，只能查全表（已预展开）
  const probe = { neighborId: neighbor.id, from, to, start: band.clear.start, size: band.clear.size };
  if (!blockersClear(scan.all, probe)) return;
  pushLiveBand(out, axis, from, to, neighbor, band.paint);
}

function sameGroup(a: NodeBox, b: NodeBox): boolean {
  return Boolean(a.groupId) && a.groupId === b.groupId;
}

function pushLive(out: GapMark[], axis: Axis, from: number, to: number, a: NodeBox, b: NodeBox): void {
  const band = overlapOf(a, b, axis);
  if (!band) return;
  pushLiveBand(out, axis, from, to, a.id ? a : b, band);
}

/** 用已算好的交叉带写活动缝（同行重叠或对角中线）。20260922-chenweihua */
function pushLiveBand(
  out: GapMark[],
  axis: Axis,
  from: number,
  to: number,
  neighbor: NodeBox,
  band: { start: number; size: number }
): void {
  const gap = to - from;
  if (gap < GAP_MIN_DISPLAY) return;
  out.push({
    axis,
    from,
    to,
    cross: band.start + band.size / 2,
    gap,
    related: true,
    tone: toneOf(neighbor.id),
    band: band.start,
    bandSize: band.size
  });
}

/** 同一邻居在一次拖动里颜色不变 */
function toneOf(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash + id.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

/**
 * 缝和色带是否落进视口。视口矩形用世界坐标，调用方按标签外扩。
 * 视口外的同距不画，避免大画布每一帧把看不见的标签都描一遍。
 * 20260922-chenweihua
 */
export function gapInView(mark: GapMark, view: { left: number; top: number; right: number; bottom: number }): boolean {
  let x0: number;
  let y0: number;
  let x1: number;
  let y1: number;
  if (mark.axis === 'x') {
    x0 = Math.min(mark.from, mark.to);
    x1 = Math.max(mark.from, mark.to);
    y0 = mark.cross;
    y1 = mark.cross;
    if (mark.band != null && mark.bandSize != null && mark.bandSize > 0) {
      y0 = Math.min(y0, mark.band);
      y1 = Math.max(y1, mark.band + mark.bandSize);
    }
  } else {
    y0 = Math.min(mark.from, mark.to);
    y1 = Math.max(mark.from, mark.to);
    x0 = mark.cross;
    x1 = mark.cross;
    if (mark.band != null && mark.bandSize != null && mark.bandSize > 0) {
      x0 = Math.min(x0, mark.band);
      x1 = Math.max(x1, mark.band + mark.bandSize);
    }
  }
  return x1 >= view.left && x0 <= view.right && y1 >= view.top && y0 <= view.bottom;
}

/**
 * 两条静态同距列表是否同一套几何。拖动帧里列表没变就不用重画路径。
 * 20260922-chenweihua
 */
export function sameStaticGaps(prev: GapMark[], next: GapMark[]): boolean {
  if (prev.length !== next.length) return false;
  for (let i = 0; i < next.length; i += 1) {
    const a = prev[i];
    const b = next[i];
    if (
      a.axis !== b.axis ||
      a.from !== b.from ||
      a.to !== b.to ||
      a.cross !== b.cross ||
      a.gap !== b.gap ||
      a.equal !== b.equal ||
      a.band !== b.band ||
      a.bandSize !== b.bandSize
    ) {
      return false;
    }
  }
  return true;
}
