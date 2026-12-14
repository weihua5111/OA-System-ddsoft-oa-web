/**
 * 20260917-chenweihua
 * 拖拽/缩放期间的吸附会话：起手建索引、每帧只做一次决议、结束即清空。
 *
 * 依赖：core/align.ts、core/spacing.ts、core/snap.ts、core/geometry.ts、types/
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. 结果不进响应式。参考线与间距标记存在普通对象里，覆盖层按需读取 ——
 *      每帧写 ref 会触发 Vue 全量 patch，300 组件直接掉到 15fps（文档 01 §5.2-①）。
 *      这是本文件最重要的一条，改这里之前先回去看文档 09 §4-P1。
 *   2. 索引在 `begin` 建一次，`end` 置空。拖拽期间对象集合不变，
 *      每帧重建索引等于把 O(n) 摊到每一帧（文档 09 §4-P3）。
 *   3. 本文件不知道 DOM 的存在：谁要重画由 `onInvalidate` 回调告诉。
 *   4. 拖动帧叠加四边距/等高宽（四边距看 SHOW_PAGE_MARGINS）；缩放帧另加框四边边长。20260922-chenweihua
 */

import { buildAlignIndex } from '../core/align';
import { composeAssistMarks } from '../core/assistMarks';
import { boxEdgeMarks } from '../core/measure';
import { detectSpacing } from '../core/spacing';
import { resolveResizeSnap, resolveSnap } from '../core/snap';
import type { AlignIndex, ResizeDecision, ResizeSide } from '../core/snap';
import { axisThreshold, createSnapSticky, updateSticky } from '../core/snapSticky';
import type { SpacingIndex } from '../core/spacing';
import { buildSizeMatchIndex } from '../core/sizeMatch';
import type { SizeMatchIndex } from '../core/sizeMatch';
import { SIZE_MATCH_THRESHOLD_SCREEN } from '../core/constants';
import { guidesToAlignCandidates } from '../core/guides';
import { spacingIndexOf } from '../core/spacingCache';
import { unionRects } from '../core/geometry';
import type { GapMark, GuideLine, Rect, Size } from '../types/geometry';
import type { Guide, NodeBox, ViewState } from '../types/schema';

/** 一等公民的偏好快照。传值而不是传 store，core/ 层才能保持纯函数 */
export interface SnapPrefs {
  guideEnabled: boolean;
  gridEnabled: boolean;
  gridSize: number;
}

export interface SnapSession {
  /** 本次参与拖拽的对象 id */
  ids: string[];
  /** 成员的起始包围盒，用于算多选外框 */
  boxes: NodeBox[];
  /** 静态候选池。必须已排除被拖对象与隐藏节点 */
  pool: NodeBox[];
  /**
   * 间距候选。缺省沿用 pool。
   * 连线/画笔的外框会横跨便签，调用方不要放进来。
   * 20260921-chenweihua
   */
  spacingPool?: NodeBox[];
  /** 视口尺寸，用于候选裁剪 */
  viewSize: Size;
  /** 页面持久参考线（优先级高于元素，低于网格） */
  pageGuides?: Guide[];
  /** 容器布局/基线网格吸附候选（起手建好，拖中只读） */
  layoutGridCandidates?: AlignIndex;
}

/** 一帧要绘制的内容。刻意不是响应式对象 —— 见文件头约束 1 */
export interface SnapFrame {
  lines: GuideLine[];
  gaps: GapMark[];
}

export interface UseSnapEngineOptions {
  getView: () => ViewState;
  getPrefs: () => SnapPrefs;
  /** 画布世界矩形（四边距用）。20260922-chenweihua */
  getPageRect: () => Rect;
  /** 内容变化后请求覆盖层重绘 */
  onInvalidate: () => void;
}

export interface UseSnapEngineReturn {
  frame: SnapFrame;
  /** 起手：建索引。多选时外框只算一次 */
  begin: (session: SnapSession) => void;
  /** 移动：传入原始累计位移，返回需要叠加的修正量 */
  move: (delta: { dx: number; dy: number }) => { dx: number; dy: number };
  /** 缩放：传入被抓方位与库提议的新盒子，返回四边修正量 */
  resize: (side: ResizeSide, box: Rect) => ResizeDecision;
  /** 结束：清空索引与画面 */
  end: () => void;
  /**
   * 调试只读：当前吸附会话的候选池（GuideCandidate[]）。
   * 返回内部数组只读视图（勿修改）；无会话时空数组。不进响应式。20260922-chenweihua
   */
  getDebugCandidates: () => AlignIndex;
}

export function useSnapEngine(options: UseSnapEngineOptions): UseSnapEngineReturn {
  // 故意用普通对象：见文件头约束 1
  const frame: SnapFrame = { lines: [], gaps: [] };

  let alignIndex: AlignIndex = [];
  let spacingIndex: SpacingIndex | null = null;
  /** 多选外框的起始位置。整组平移时它跟着平移，所以参考线只对这一个框求解（文档 09 §4-P8） */
  let startBox: Rect | null = null;
  /** 本次拖动若同属一个编组，间距不标到组内兄弟 */
  let spacingGroupId: string | null = null;
  /** 等高宽扫描池（起手冻结） */
  let sizePool: NodeBox[] = [];
  /**
   * 等高宽候选索引（优化清单 B4）：起手建一次，每帧只做两次二分区间查询。
   * 池在拖拽期不变，与 alignIndex / spacingIndex 同一生命周期，end() 一并置空。
   */
  let sizeIndex: SizeMatchIndex | null = null;
  /** 被拖的组件 id：索引是全量建的，查询时按它排除 */
  let excludeIds: ReadonlySet<string> | null = null;
  /**
   * 吸附滞回状态。跨帧持有，故不能是函数内的临时值。
   * 每次 begin 重置 —— 新一轮拖动不该继承上一轮的「已吸住」。
   * 20261006-chenweihua
   */
  const sticky = createSnapSticky();

  function begin(next: SnapSession) {
    const members = next.boxes.map(box => ({ left: box.left, top: box.top, width: box.width, height: box.height }));
    const bounds = unionRects(members);
    startBox = bounds;
    spacingGroupId = sharedGroup(next.boxes);
    sizePool = next.spacingPool ?? next.pool;
    sizeIndex = buildSizeMatchIndex(sizePool);
    excludeIds = new Set(next.ids);
    // 新一轮拖动从「未吸住」起步，否则上一次拖到一半的状态会延续过来。20261006-chenweihua
    sticky.x = false;
    sticky.y = false;
    const elementIndex = buildAlignIndex({
      nodes: next.pool,
      draggingIds: next.ids,
      dragBox: bounds ?? { left: 0, top: 0, width: 0, height: 0 },
      viewSize: next.viewSize
    });
    // 参考线 + 布局网格候选排在元素之前；像素网格仍由 resolveSnap 独占优先
    const guideIndex = next.pageGuides?.length ? guidesToAlignCandidates(next.pageGuides) : [];
    const layoutIndex = next.layoutGridCandidates?.length ? next.layoutGridCandidates : [];
    alignIndex = [...guideIndex, ...layoutIndex, ...elementIndex];
    // 等间距只在参考线模式下才需要：网格模式下连标记都不画，建了也白建
    // 池按整页候选全量建、查询时排除被拖的，所以这份索引与选中态是同一份，命中缓存。
    // 20260922-chenweihua
    spacingIndex = options.getPrefs().gridEnabled ? null : spacingIndexOf(sizePool, excludeIds);
  }

  function clear() {
    frame.lines = [];
    frame.gaps = [];
  }

  /** 邻距结果上挂四边距/等高宽（与选中态同一套 composeAssistMarks）。20260922-chenweihua */
  function withAssist(gaps: GapMark[], box: Rect, allow: boolean): GapMark[] {
    if (!allow) return gaps;
    const zoom = options.getView().zoom || 1;
    const assist = composeAssistMarks({
      index: null,
      box,
      pool: sizePool,
      excludeIds,
      page: options.getPageRect(),
      sizeThreshold: SIZE_MATCH_THRESHOLD_SCREEN / zoom,
      sizeIndex
    });
    if (assist.length === 0) return gaps;
    return gaps.concat(assist);
  }

  function move(delta: { dx: number; dy: number }) {
    if (!startBox) return { dx: 0, dy: 0 };
    const prefs = options.getPrefs();
    const rawBox: Rect = {
      left: startBox.left + delta.dx,
      top: startBox.top + delta.dy,
      width: startBox.width,
      height: startBox.height
    };
    const zoom = options.getView().zoom || 1;
    const decision = resolveSnap({
      box: rawBox,
      alignIndex,
      spacingIndex,
      spacingGroupId,
      spacingExcludeIds: excludeIds,
      view: options.getView(),
      guideEnabled: prefs.guideEnabled,
      gridEnabled: prefs.gridEnabled,
      gridSize: prefs.gridSize,
      // 滞回：已吸住的轴放宽到释放阈值，抖动时不会被反复吸上/滑开。
      // 状态在本次决议之后才更新，所以这一帧用的是上一帧的结果 —— 正是滞回要的语义。
      // 20261006-chenweihua
      thresholdOverride: { x: axisThreshold(sticky.x, zoom), y: axisThreshold(sticky.y, zoom) }
    });
    updateSticky(decision, sticky);
    const finalBox: Rect = {
      left: rawBox.left + decision.dx,
      top: rawBox.top + decision.dy,
      width: rawBox.width,
      height: rawBox.height
    };
    frame.lines = decision.lines;
    frame.gaps = withAssist(decision.gaps, finalBox, Boolean(spacingIndex) && prefs.guideEnabled && !prefs.gridEnabled);
    options.onInvalidate();
    return { dx: decision.dx, dy: decision.dy };
  }

  function resize(side: ResizeSide, box: Rect): ResizeDecision {
    const prefs = options.getPrefs();
    const decision = resolveResizeSnap({
      side,
      box,
      alignIndex,
      view: options.getView(),
      guideEnabled: prefs.guideEnabled,
      gridEnabled: prefs.gridEnabled,
      gridSize: prefs.gridSize
    });
    frame.lines = decision.lines;
    // 拖边、拖角都用吸附后的盒子量间距。只显示，不改被抓边。20260921-chenweihua
    const next: Rect = {
      left: box.left + decision.dLeft,
      top: box.top + decision.dTop,
      width: box.width + decision.dWidth,
      height: box.height + decision.dHeight
    };
    const allow = Boolean(spacingIndex) && prefs.guideEnabled && !prefs.gridEnabled;
    const base = allow ? detectSpacing({ index: spacingIndex!, box: next, groupId: spacingGroupId, excludeIds }) : [];
    // 任意边/角缩放：四边边长始终跟手；邻距/等高宽仍受参考线开关约束。20260922-chenweihua
    frame.gaps = boxEdgeMarks(next).concat(withAssist(base, next, allow));
    options.onInvalidate();
    return decision;
  }

  function end() {
    alignIndex = [];
    spacingIndex = null;
    spacingGroupId = null;
    startBox = null;
    sizePool = [];
    sizeIndex = null;
    excludeIds = null;
    sticky.x = false;
    sticky.y = false;
    clear();
    options.onInvalidate();
  }

  function getDebugCandidates(): AlignIndex {
    // 只读视图，禁止 slice：拖拽每帧会读，拷贝会制造无谓 GC。20260922-chenweihua
    return alignIndex;
  }

  return { frame, begin, move, resize, end, getDebugCandidates };
}

/** 成员同属一个编组才记下；混组或未编组不拦截组外间距。 */
function sharedGroup(boxes: NodeBox[]): string | null {
  let found: string | null | undefined;
  for (const box of boxes) {
    const next = box.groupId || null;
    if (found === undefined) found = next;
    else if (found !== next) return null;
  }
  return found ?? null;
}
