/**
 * 20260917-chenweihua
 * 参考线引擎（纯算法，不依赖 Vue 与 DOM）。
 *
 * 依赖：types/geometry.ts、types/schema.ts（NodeBox）、core/spatial.ts、core/constants.ts
 * 被依赖：core/snap.ts、composables/useSnapEngine.ts
 * 约束：
 *   1. 候选集在拖拽开始时建一次，拖动过程中只读。这是性能的关键：
 *      每帧重建候选集会吃掉单帧预算（文档 09 §2.3、§4-P3）。
 *   2. 双轴分开求解、互不干扰。轴内的分组键只在单轴内唯一，
 *      混在一起会让「竖线」和「横线」被错误合并。
 *   3. 判断「距离相等」必须用容差（GUIDE_EPSILON），不用严格相等 ——
 *      否则同轴多线永远退化成一条，这正是 es-drager 内置参考线的毛病。
 *   4. 参考线不是「从被拖对象射向候选」，而是贯穿所有参与者的并集范围。
 *      少算一个参与者，线就短一截，看起来像对齐到了别处。
 */

import type { Axis, GuideCandidate, GuideLine, Rect, Size } from '../types/geometry';
import type { NodeBox } from '../types/schema';
import { GUIDE_CANDIDATE_PAD_RATIO, GUIDE_CANDIDATE_TRIM_THRESHOLD, GUIDE_EPSILON } from './constants';
import { buildSpatialIndex } from './spatial';

/** 单轴求解结果。offset 是叠加到活动对象位移上的修正量（世界坐标） */
export interface AxisSnap {
  offset: number;
  lines: GuideLine[];
}

export interface AlignIndexOptions {
  /** 候选池。必须已排除隐藏节点 —— 隐藏对象不参与对齐（需求第 9 条） */
  nodes: NodeBox[];
  /** 正在拖动的对象 id，用来把它们自身排除出候选 */
  draggingIds: string[];
  /** 拖拽前的多选包围盒，用于候选裁剪 */
  dragBox: Rect;
  /** 视口尺寸（屏幕像素），用于推算裁剪边距 */
  viewSize: Size;
}

export interface AxisSolveOptions {
  /** 活动对象在该轴上的三个取值：[起边, 中心, 末边] */
  dragValues: [number, number, number];
  candidates: GuideCandidate[];
  axis: Axis;
  /** 吸附阈值（世界坐标）。超出该距离的候选一律不参与 */
  threshold: number;
  /** 活动对象的包围盒，参考线要延伸到它自身的范围 */
  dragBox: Rect;
}

export interface EdgeSolveOptions {
  /** 被拖动的那一条边在轴上的取值（世界坐标） */
  value: number;
  candidates: GuideCandidate[];
  axis: Axis;
  /** 吸附阈值（世界坐标） */
  threshold: number;
  /** 活动对象的包围盒，参考线要延伸到它自身的范围 */
  dragBox: Rect;
}

export interface AlignSolveOptions {
  /** 活动对象未经修正的包围盒 */
  box: Rect;
  /** buildAlignIndex 的结果 */
  index: GuideCandidate[];
  /**
   * 吸附阈值（世界坐标）。
   *
   * 传数字即两轴同值；传 `{x, y}` 可分轴指定 —— 吸附滞回需要它：
   * 已吸住的轴要放宽到释放阈值，没吸住的仍用进入阈值。共用一个值会出问题：
   * 横着吸附时纵向也被顺带放宽，于是纵向错误地吸上（表现为横向移动时纵向跟着跳）。
   * 20261006-chenweihua
   */
  threshold: number | { x?: number; y?: number };
}

/** 一段区间。参考线的可见范围在收集过程中反复扩展，抽出来避免到处传两个裸数字 */
interface Span {
  from: number;
  to: number;
}

/** 把区段扩展到覆盖 box（参考线要贯穿所有参与者，不能只画被拖对象那一段） */
function expandRange(span: Span, box: Rect, axis: Axis): Span {
  const start = axis === 'x' ? box.top : box.left;
  const end = axis === 'x' ? box.top + box.height : box.left + box.width;
  return { from: Math.min(span.from, start), to: Math.max(span.to, end) };
}

/** 空区间。起点取 +∞、终点取 -∞，这样第一次 expandRange 就会被 box 完全顶替 */
const EMPTY_SPAN: Span = { from: Infinity, to: -Infinity };

/** 一条参考线的中间形态：除了绘制数据，还要带上「修正到哪里」所需的偏移量 */
interface TaggedLine {
  line: GuideLine;
  offset: number;
}

/**
 * 同轴同位置的一组线。
 *
 * 「一条线」是由多个候选对象共同贡献出来的（左中右三条线恰好重合才会成组），
 * 所以这里记的是参与者名单而不是单个对象；offset 取组内绝对值最小者。
 */
interface GuideGroup {
  kind: 'edge' | 'center';
  participants: string[];
  offset: number;
}

/** 一次「命中某条对齐线」的描述 */
interface GuideHit {
  /** 命中位置（该轴上的世界坐标） */
  pos: number;
  /** 贡献这条线的候选 id */
  id: string;
  /** 需要的位移修正量，符号指向目标位置 */
  offset: number;
  kind: 'edge' | 'center';
}

/**
 * 把一次命中并入分组。
 *
 * 同一条线上可能有多个「起点值」求得符号不同的偏移量，
 * 保留绝对值更小的那个 —— 否则 Map 的插入顺序会间接决定最终吸多少，结果不可复现。
 */
function mergeHit(grouped: Map<number, GuideGroup>, hit: GuideHit): void {
  const current = grouped.get(hit.pos);
  if (!current) {
    grouped.set(hit.pos, { kind: hit.kind, participants: [hit.id], offset: hit.offset });
    return;
  }
  if (!current.participants.includes(hit.id)) current.participants.push(hit.id);
  if (Math.abs(hit.offset) < Math.abs(current.offset)) current.offset = hit.offset;
}

/** 求参考线可见跨度所需的输入 */
interface LineSpanOptions {
  participants: string[];
  /** 候选 id → 包围盒 */
  boxes: Map<string, Rect>;
  /** 活动对象的包围盒 */
  dragBox: Rect;
  axis: Axis;
}

/** 求参考线的可见跨度：贯穿全部参与者，最后与活动对象自身取并集 */
function lineSpan(options: LineSpanOptions): Span {
  const { participants, boxes, dragBox, axis } = options;
  const span = participants.reduce<Span>((acc, id) => {
    const owner = boxes.get(id);
    return owner ? expandRange(acc, owner, axis) : acc;
  }, EMPTY_SPAN);
  return expandRange(span, dragBox, axis);
}

/** 候选 id → 包围盒。收集参考线范围时要按参与者反复查，换成 Map 避免每帧 O(n²) 查找 */
function boxesOf(candidates: GuideCandidate[]): Map<string, Rect> {
  return new Map(candidates.map(item => [item.id, item.box]));
}

/** 取矩形在某轴上的三个值：起边、中心、末边 */
function boxAxisValues(box: Rect, axis: Axis): [number, number, number] {
  return axis === 'x'
    ? [box.left, box.left + box.width / 2, box.left + box.width]
    : [box.top, box.top + box.height / 2, box.top + box.height];
}

/** 候选对象在某轴上的三个值。顺序与 boxAxisValues 一致，索引 1 恒为中心 */
function candidateAxisValues(candidate: GuideCandidate, axis: Axis): [number, number, number] {
  return axis === 'x' ? candidate.xs : candidate.ys;
}

/**
 * 允许参与吸附的配对表：只认同类线（边缘↔边缘、中心↔中心）。20261214-chenweihua
 *
 * 下标含义：di = 活动对象的三条线（0 起边 / 1 中心 / 2 末边），ci = 候选的三条线（同）。
 *
 * 为什么要改：原先是 3×3 全配对，「被拖对象的中心贴到别人的边」这类交叉配对也算数，
 * 于是每个候选在单轴上贡献 9 个吸附位。两个以上组件时吸附位密到捕获带互相重叠，
 * 对象只能「吸住 → 瞬移到下一条线」，中间没有可停位置；而且会出现「中心贴别人底边」
 * 这种用户看不懂的对齐。同类配对把每候选每轴的吸附位降到 5 个（边缘 4 + 中心 1），
 * 交叉对齐一律不再发生。
 *
 * 这张表同时是 snapPositionsOf 的唯一口径来源 —— 「哪些配对算数」只在这里定义一次，
 * 决议层按它算落点间距，不会与实际吸附行为走偏。
 */
const SAME_KIND_PAIRS: ReadonlyArray<{ di: number; ci: number; center: boolean }> = [
  { di: 0, ci: 0, center: false },
  { di: 0, ci: 2, center: false },
  { di: 2, ci: 0, center: false },
  { di: 2, ci: 2, center: false },
  { di: 1, ci: 1, center: true }
];

function axisPairs(centerOnly: boolean): Array<[number, number]> {
  return SAME_KIND_PAIRS.filter(pair => pair.center === centerOnly).map(pair => [pair.di, pair.ci]);
}

/**
 * 活动盒在某轴上的全部吸附落点（用「盒子起边坐标」表示），升序、已去重。20261214-chenweihua
 *
 * 供决议层按「相邻落点间距」收窄捕获带（core/snap.ts 的 capThresholdBySpacing）：
 * 只有知道落点有多密，才能保证两个捕获带之间留得出可停区间。
 * 非有限值（页面参考线在异轴上填的 Infinity）直接跳过，避免把 Infinity 当成落点。
 */
export function snapPositionsOf(candidates: GuideCandidate[], box: Rect, axis: Axis): number[] {
  const size = axis === 'x' ? box.width : box.height;
  // 活动对象三条线相对起边的偏移：起边 0、中心 size/2、末边 size（下标即 di）
  const lineOffsets = [0, size / 2, size];
  const raw: number[] = [];
  for (const candidate of candidates) {
    const values = candidateAxisValues(candidate, axis);
    for (const pair of SAME_KIND_PAIRS) {
      const target = values[pair.ci];
      if (Number.isFinite(target)) raw.push(target - lineOffsets[pair.di]);
    }
  }
  raw.sort((a, b) => a - b);
  // 去重：同一条线常被多个候选共同贡献，落点完全相同
  const unique: number[] = [];
  for (const pos of raw) {
    if (unique.length === 0 || pos - unique[unique.length - 1] > GUIDE_EPSILON) unique.push(pos);
  }
  return unique;
}

/** 单边求解时要比的候选下标：按「这轮是中心线胜还是边缘线胜」二选一 */
function candidateIndexes(centerOnly: boolean): number[] {
  return centerOnly ? [1] : [0, 2];
}

/** 生成候选：6 个坐标值一次算好，后续每帧只做数值比较 */
function toCandidate(node: NodeBox): GuideCandidate {
  const { left, top, width, height } = node;
  return {
    id: node.id,
    xs: [left, left + width / 2, left + width],
    ys: [top, top + height / 2, top + height],
    box: { left, top, width, height }
  };
}

/**
 * 按「被拖对象包围盒 + 外扩边距」裁剪候选（文档 09 §2.3）。
 *
 * 为什么以被拖对象为中心而不是以视口矩形为范围：同一手势里视口可能被自动滚动推动，
 * 候选集若跟着变，参考线会在拖动途中闪现/闪消，用户会以为「没吸住」。
 * 以一次性的起始包围盒为准，候选集在整个手势里恒定。
 */
function trimByNeighborhood(pool: NodeBox[], dragBox: Rect, viewSize: Size): NodeBox[] {
  const padX = viewSize.width * GUIDE_CANDIDATE_PAD_RATIO;
  const padY = viewSize.height * GUIDE_CANDIDATE_PAD_RATIO;
  const range: Rect = {
    left: dragBox.left - padX,
    top: dragBox.top - padY,
    width: dragBox.width + padX * 2,
    height: dragBox.height + padY * 2
  };
  const hits = new Set(buildSpatialIndex(pool).query(range));
  return pool.filter(node => hits.has(node.id));
}

/**
 * 构建参考线候选集。必须在拖拽起手时调用一次，拖动过程中只读不再重建。
 *
 * 隐藏节点的过滤交给调用方做（画布渲染与否也是同一套规则，不想在两处各判一次）；
 * 被拖对象自身的排除放在这里 —— 对齐到自己身上没有意义。
 */
export function buildAlignIndex(options: AlignIndexOptions): GuideCandidate[] {
  const own = new Set(options.draggingIds);
  const pool = options.nodes.filter(node => !own.has(node.id));
  // 小文档全量参与：节点数不多时走空间索引只是白付一次建索引的成本
  const picked =
    pool.length <= GUIDE_CANDIDATE_TRIM_THRESHOLD ? pool : trimByNeighborhood(pool, options.dragBox, options.viewSize);
  return picked.map(toCandidate);
}

/**
 * 求某轴上「最小对齐距离」。
 *
 * @param centerOnly true 只统计涉及中心线的配对，false 只统计纯边缘配对。
 *   两类分开算，才能实现「中心线对齐优先于边缘对齐」（文档 09 §2.5）。
 */
function nearestDistance(options: AxisSolveOptions, centerOnly: boolean): number {
  const { dragValues, candidates, axis } = options;
  const pairs = axisPairs(centerOnly);
  let best = Infinity;
  for (const candidate of candidates) {
    const values = candidateAxisValues(candidate, axis);
    for (const [di, ci] of pairs) {
      const distance = Math.abs(dragValues[di] - values[ci]);
      if (distance < best) best = distance;
    }
  }
  return best;
}

/**
 * 收集同轴多线。
 *
 * 遍历全部候选后再分组 —— 命中一个就 break 是 es-drager 的做法，
 * 那样同一轴上多个参照永远只剩一条线（文档 09 §2.4 易错点表首条）。
 */
function collectGuides(options: AxisSolveOptions, best: number, centerOnly: boolean): TaggedLine[] {
  const { dragValues, candidates, axis, dragBox } = options;
  const pairs = axisPairs(centerOnly);
  // axisPairs 已按 centerOnly 过滤，故本轮分组的 kind 直接等同于 centerOnly
  const kind = centerOnly ? 'center' : 'edge';
  const grouped = new Map<number, GuideGroup>();

  for (const candidate of candidates) {
    const values = candidateAxisValues(candidate, axis);
    for (const [di, ci] of pairs) {
      const target = values[ci];
      const offset = target - dragValues[di];
      // 只收「距离等于最近距离」的那些配对，其他一律跳过。用容差而非严格相等，
      // 否则浮点误差会让本该成组的两条线被拆散。
      if (Math.abs(Math.abs(offset) - best) <= GUIDE_EPSILON) {
        mergeHit(grouped, { pos: target, id: candidate.id, offset, kind });
      }
    }
  }

  const boxes = boxesOf(candidates);
  const result: TaggedLine[] = [];
  for (const [pos, group] of grouped) {
    const span = lineSpan({ participants: group.participants, boxes, dragBox, axis });
    result.push({
      line: { axis, pos, from: span.from, to: span.to, participants: group.participants, kind: group.kind },
      offset: group.offset
    });
  }
  return result;
}

/**
 * 决定采用哪条线的偏移量。
 *
 * 同轴多线的偏移量在数值上几乎相等（都约等于 best），所以这里的规则只是保证结果稳定可复现：
 * 先比偏移绝对值，再偏好中心线，最后按位置升序。没有这个规则，Map 的插入顺序会让
 * 「先拖近谁」影响最终吸附结果，用户会觉得「同样的位置有时吸有时不吸」。
 */
function betterThan(candidate: TaggedLine, incumbent: TaggedLine): boolean {
  const a = Math.abs(candidate.offset);
  const b = Math.abs(incumbent.offset);
  if (Math.abs(a - b) > GUIDE_EPSILON) return a < b;
  if (candidate.line.kind !== incumbent.line.kind) return candidate.line.kind === 'center';
  return candidate.line.pos < incumbent.line.pos;
}

/** 从同轴多线里挑出一条作为位移依据，规则见 betterThan */
function pickOffset(tagged: TaggedLine[]): number {
  let winner = tagged[0];
  for (const item of tagged) {
    if (betterThan(item, winner)) winner = item;
  }
  return winner.offset;
}

/**
 * 单边求解：活动对象只有一条边在动（resize 的被抓边）时，用这条边去比候选的三条线。
 *
 * 不能复用 solveAxis 的三值形式：resize 时锚定边是不动的，
 * 把「起边 / 中心 / 末边」一起送进去会让锚定的那条边也产生吸附偏移，
 * 表现为「拖右边，左边跟着跳」。
 */
export function solveEdge(options: EdgeSolveOptions): AxisSnap {
  const { value, candidates, axis, threshold, dragBox } = options;

  let best = Infinity;
  let bestIsCenter = false;
  for (const candidate of candidates) {
    const values = candidateAxisValues(candidate, axis);
    for (let ci = 0; ci < 3; ci += 1) {
      const distance = Math.abs(value - values[ci]);
      // 与 solveAxis 保持同一套优先级：同距时中心线胜
      if (distance < best - GUIDE_EPSILON || (Math.abs(distance - best) <= GUIDE_EPSILON && ci === 1)) {
        best = distance;
        bestIsCenter = ci === 1;
      }
    }
  }
  if (best > threshold) return { offset: 0, lines: [] };

  const kind = bestIsCenter ? 'center' : 'edge';
  const grouped = new Map<number, GuideGroup>();
  for (const candidate of candidates) {
    const values = candidateAxisValues(candidate, axis);
    for (const ci of candidateIndexes(bestIsCenter)) {
      const target = values[ci];
      const offset = target - value;
      if (Math.abs(Math.abs(offset) - best) <= GUIDE_EPSILON) {
        mergeHit(grouped, { pos: target, id: candidate.id, offset, kind });
      }
    }
  }

  const boxes = boxesOf(candidates);
  const tagged: TaggedLine[] = [];
  for (const [pos, group] of grouped) {
    const span = lineSpan({ participants: group.participants, boxes, dragBox, axis });
    tagged.push({
      line: { axis, pos, from: span.from, to: span.to, participants: group.participants, kind: group.kind },
      offset: group.offset
    });
  }
  if (tagged.length === 0) return { offset: 0, lines: [] };
  return { offset: pickOffset(tagged), lines: tagged.map(item => item.line) };
}

/** 单轴求解 */
export function solveAxis(options: AxisSolveOptions): AxisSnap {
  const bestCenter = nearestDistance(options, true);
  const bestEdge = nearestDistance(options, false);
  // 中心线优先：只要中心对齐的最近距离不比边缘远，整轴就按中心处理（文档 09 §2.5 优先级 1）
  const useCenter = bestCenter <= bestEdge + GUIDE_EPSILON;
  const best = useCenter ? bestCenter : bestEdge;

  if (best > options.threshold) return { offset: 0, lines: [] };

  const tagged = collectGuides(options, best, useCenter);
  if (tagged.length === 0) return { offset: 0, lines: [] };

  return { offset: pickOffset(tagged), lines: tagged.map(item => item.line) };
}

/**
 * 双轴求解，得到最终位移修正量与要绘制的全部参考线。
 *
 * 两轴独立：x 轴的修正只影响 left，y 轴只影响 top，互不串扰。
 */
export function findBestAlign(options: AlignSolveOptions): { dx: number; dy: number; lines: GuideLine[] } {
  const threshold = options.threshold;
  const thresholdX = typeof threshold === 'number' ? threshold : (threshold.x ?? threshold.y ?? 0);
  const thresholdY = typeof threshold === 'number' ? threshold : (threshold.y ?? threshold.x ?? 0);
  const horizontal = solveAxis({
    axis: 'x',
    dragValues: boxAxisValues(options.box, 'x'),
    candidates: options.index,
    threshold: thresholdX,
    dragBox: options.box
  });
  const vertical = solveAxis({
    axis: 'y',
    dragValues: boxAxisValues(options.box, 'y'),
    candidates: options.index,
    threshold: thresholdY,
    dragBox: options.box
  });
  return { dx: horizontal.offset, dy: vertical.offset, lines: [...horizontal.lines, ...vertical.lines] };
}
