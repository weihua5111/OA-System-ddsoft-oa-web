<script setup lang="ts">
/**
 * 白板模式 Canvas2D 画布壳（P1-T28-01～06）。
 *
 * 意图：与 engine/dom 互不 import；共享 stores/viewport/document/selection。
 * 能力：渲染 / 命中 / 拖移 / 双击改字 / 画笔·橡皮·激光·连线 / Tab 导图 /
 *       工具点放 + 左栏投放 / 中键平移 / 滚轮缩放。
 * 20260923-chenweihua
 * 20260924-chenweihua：Shift 拖移轴向约束（D2.23，与 Dom 同口径）。
 * 20260924-chenweihua：拖移松手记 lastTransform（D2.30）。
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { layoutConnector, nearestPort, pickAttachTarget } from '../../core/connector/route';
import { clientToWorld } from '../../core/coords';
import { cullVisibleNodes, viewportWorldRect } from '../../core/culling';
import { VIEWPORT_CULL_THRESHOLD } from '../../core/constants';
import { rememberMove } from '../../core/lastTransform';
import { isAltPressed, isShiftPressed } from '../../core/modifierKeys';
import { type MoveAxis, constrainMoveDelta, resolveMoveAxisLock } from '../../core/moveAxis';
import { isSelectLikeTool, useToolStore } from '../../stores/tool';
import { type SpatialIndex, buildSpatialIndex } from '../../core/spatial';
import {
  type GridBandFill,
  type GridBandLine,
  MAX_BANDS_PAGE,
  MAX_FILLS_PAGE,
  beginBandCollect,
  collectBaselineLines,
  collectLayoutGridFills,
  collectLayoutGridLines,
  hostHasVisibleGrids,
  hostIntersectsView
} from '../../core/layoutGrid/bands';
import { buildInheritMap, inheritOf } from '../../core/lockHideInherit';
import {
  SAFE_AREA_LINE_CAP,
  type SafeAreaGuideLine,
  beginSafeAreaCollect,
  collectSafeAreaGuideLines,
  safeAreaGuideColor
} from '../../core/deviceSafeArea';
import { planCtrlSelectTarget } from '../../core/selectionOps';
import { textEditRequest } from '../../core/text/intent';
import { clearTextCaretRange, syncTextCaretFromTextarea } from '../../core/text/selection';
import { createNodeFromRect, createPlacedNode, materialKeyForTool } from '../../core/toolPlace';
import { canDragCreateTool, isDragCreateGesture, planDragCreateRect } from '../../core/dragCreate';
import { normalizeCells, setCell } from '../../core/table/cells';
import { useCanvasDropTarget } from '../../composables/useDragFromPanel';
import { nodesBounds } from '../../templates/apply';
import { placeTemplateAtWorld, templateInsertLabel } from '../../templates/resolve';
import { getMaterial } from '../../materials';
import {
  hasActiveImageFilters,
  imageFilterKey,
  peekFilteredImage,
  prepareFilteredImage,
  readImageFilters
} from '../../core/imageFilters';
import type { ImageFilters } from '../../types/imageFilters';
import { useDocumentStore } from '../../stores/document';
import { usePrefsStore } from '../../stores/prefs';
import { useSelectionStore } from '../../stores/selection';
import { useViewportStore } from '../../stores/viewport';
import type { Point } from '../../types/geometry';
import type { ComponentSchema } from '../../types/schema';
import { getConnToolRoute, setConnToolRoute } from '../../core/connector/toolRoute';
import { hitTableCell, setImageDrawReadyListener } from './draw';
import { buildHitIndex, hitNodeAt } from './hit';
import {
  LASER_PRUNE_INTERVAL_MS,
  clearLaserTrail,
  createLaserTrail,
  laserTrailLength,
  pruneLaserTrail,
  pushLaserPoint
} from './laserTrail';
import { getPenBrush, setPenBrush } from './penBrush';
import {
  PEN_DEFAULT_COLOR,
  PEN_DEFAULT_WIDTH,
  type PenSample,
  appendPenDraftSample,
  fitPenStrokeToCanvas,
  flattenLocalPoints,
  flattenLocalPressures,
  shouldDiscardPenStroke,
  shouldSamplePenPoint,
  simplifyPenSamples
} from './penStroke';
import { expandActiveWithConnectors, shouldSampleConnectorPoint } from './connectorGeom';
import {
  type Canvas2DRenderer,
  type DraftConnector,
  type DraftPenStroke,
  type LayoutGridOverlayPaint,
  type NodeOffset,
  type SafeAreaOverlayPaint,
  createCanvas2DRenderer
} from './renderer';

defineOptions({ name: 'StudioCanvas2D' });

const EDITABLE_TEXT = new Set(['sticky', 'text', 'button', 'comment', 'badge', 'tag']);
/** 矩形家族：与 DomNode 同口径，双击即可在矩形里打字（miro 的矩形带文字）。20260929-chenweihua */
const RECT_TEXT_TYPES = new Set(['rect', 'shapeRect', 'shapeRound']);
const CLICK_SLOP = 4;

const document = useDocumentStore();
const viewport = useViewportStore();
const selection = useSelectionStore();
const tool = useToolStore();
const prefs = usePrefsStore();
const { version } = storeToRefs(document);

const stageEl = ref<HTMLElement | null>(null);
const sceneEl = ref<HTMLCanvasElement | null>(null);
const overlayEl = ref<HTMLCanvasElement | null>(null);
const editAreaRef = ref<HTMLTextAreaElement | HTMLInputElement | null>(null);

/** 左栏素材/模板投放：与 DOM 画布同口径（core/toolPlace + templates/resolve）。20260923-chenweihua */
useCanvasDropTarget({
  canvas: stageEl,
  getView: () => viewport.peek(),
  onDrop: (materialKey, world) => {
    const node = createPlacedNode(materialKey, world, canvasLogicalSize(), 'topLeft');
    if (!node) return;
    document.addComponent(node);
    selection.set([node.id]);
    tool.setTool('select');
  },
  onTemplateDrop: (payload, world) => {
    const nodes = placeTemplateAtWorld(payload.source, payload.id, world, canvasLogicalSize());
    if (!nodes || nodes.length === 0) return;
    document.addComponents(nodes, templateInsertLabel(payload.source));
    selection.set(nodes.map(n => n.id));
    tool.setTool('select');
    // 钳画布后可能离落点较远，仅平移跟进（不改 zoom）。20260923-chenweihua
    const box = nodesBounds(nodes.filter(n => n.type !== 'connector'));
    if (box) viewport.ensureWorldRectVisible(box);
  }
});

let renderer: Canvas2DRenderer | null = null;
let hitIndex = buildHitIndex([]);
/** 裁剪空间索引：随 document.version 重建，平移帧只 query。20260924-chenweihua */
let cullSpatial: SpatialIndex = buildSpatialIndex([]);
let resizeObserver: ResizeObserver | null = null;

/** 布局网格覆盖层缓冲（池化对象，paint 热路径零分配）。20260923-chenweihua */
const layoutGridLineBuf: GridBandLine[] = [];
const layoutGridFillBuf: GridBandFill[] = [];
const safeAreaLineBuf: SafeAreaGuideLine[] = [];
let layoutGridInherit: ReturnType<typeof buildInheritMap> | null = null;
let layoutGridInheritVer = -1;

function layoutGridInheritMap() {
  const ver = document.version;
  if (layoutGridInherit && layoutGridInheritVer === ver) return layoutGridInherit;
  layoutGridInherit = buildInheritMap(document.orderedComponents);
  layoutGridInheritVer = ver;
  return layoutGridInherit;
}

/**
 * 收集可见布局/基线网格供 overlay 绘制。
 * 与 CanvasDom 同口径：effectiveHidden + 视口 cull + 页上限。20260923-chenweihua
 */
function collectLayoutGridOverlayPaint(): LayoutGridOverlayPaint | null {
  if (!prefs.prefs.layoutGridsVisible) return null;
  beginBandCollect();
  layoutGridLineBuf.length = 0;
  layoutGridFillBuf.length = 0;
  const inherit = layoutGridInheritMap();
  const stage = stageEl.value;
  const cssW = stage?.clientWidth || viewport.size.width;
  const cssH = stage?.clientHeight || viewport.size.height;
  const viewRect = viewportWorldRect(viewport.peek(), { width: cssW, height: cssH });
  for (const n of document.orderedComponents) {
    if (layoutGridLineBuf.length >= MAX_BANDS_PAGE && layoutGridFillBuf.length >= MAX_FILLS_PAGE) break;
    if (inheritOf(inherit, n.id).effectiveHidden) continue;
    if (!hostHasVisibleGrids(n)) continue;
    if (!hostIntersectsView(n, viewRect)) continue;
    if (layoutGridFillBuf.length < MAX_FILLS_PAGE) {
      collectLayoutGridFills(n, layoutGridFillBuf, MAX_FILLS_PAGE - layoutGridFillBuf.length);
    }
    if (layoutGridLineBuf.length < MAX_BANDS_PAGE) {
      collectLayoutGridLines(n, layoutGridLineBuf, MAX_BANDS_PAGE - layoutGridLineBuf.length);
      collectBaselineLines(n, layoutGridLineBuf, MAX_BANDS_PAGE - layoutGridLineBuf.length);
    }
  }
  if (layoutGridLineBuf.length === 0 && layoutGridFillBuf.length === 0) return null;
  return { lines: layoutGridLineBuf, fills: layoutGridFillBuf };
}

/**
 * 收集可见设备安全区参考线。
 * 与布局网格同口径：effectiveHidden + 视口 cull；收集侧池化线段。20260923-chenweihua
 */
function collectSafeAreaOverlayPaint(): SafeAreaOverlayPaint | null {
  safeAreaLineBuf.length = 0;
  if (!prefs.prefs.safeAreaGuidesVisible) return null;
  beginSafeAreaCollect();
  const inherit = layoutGridInheritMap();
  const stage = stageEl.value;
  const cssW = stage?.clientWidth || viewport.size.width;
  const cssH = stage?.clientHeight || viewport.size.height;
  const viewRect = viewportWorldRect(viewport.peek(), { width: cssW, height: cssH });
  collectSafeAreaGuideLines(
    document.orderedComponents,
    safeAreaLineBuf,
    SAFE_AREA_LINE_CAP,
    node => inheritOf(inherit, node.id).effectiveHidden || !hostIntersectsView(node, viewRect)
  );
  return safeAreaLineBuf.length ? { lines: safeAreaLineBuf, color: safeAreaGuideColor() } : null;
}

const selectedIds = computed(() => new Set(selection.selectedIds));

const dragOffsets = new Map<string, NodeOffset>();
let dragging = false;
let dragPrimaryId: string | null = null;
let dragStartWorld = { x: 0, y: 0 };
const dragMemberStarts = new Map<string, { left: number; top: number }>();
/** Shift 移动钉轴；与 Dom 同口径。20260924-chenweihua（D2.23） */
let moveAxisLock: MoveAxis | null = null;

/** 按下待决：超过 slop 才进入拖移，避免吞掉双击。20260923-chenweihua */
let press: {
  x: number;
  y: number;
  worldX: number;
  worldY: number;
  hitId: string | null;
  shiftKey: boolean;
  /** Ctrl/Cmd：选父（与 Dom 画布同口径）。20260923-chenweihua（P2-T35-03） */
  ctrlKey: boolean;
  moved: boolean;
} | null = null;

let panning = false;
let panLastX = 0;
let panLastY = 0;

/** 画笔预览（世界点，松手再落库）。20260923-chenweihua（T28-04） */
let penDraft: PenSample[] | null = null;
// 画笔轨迹中是否存在真实压感（<0.999）。鼠标/触屏恒 1 时为 false，
// 预览据此省略 pressures 数组（buildPenWidthSegments 对全 1 同样返回 null 走固定宽），
// 避免每帧 overlay 渲染时 map 分配。20261001-chenweihua
let penHasPressure = false;
let penColor = PEN_DEFAULT_COLOR;
let penWidth = PEN_DEFAULT_WIDTH;

/** 连线预览（世界两端）。20260923-chenweihua（T28-05） */
let connDraft: { from: Point; to: Point } | null = null;
const CONN_STROKE = '#9ca3af';
const CONN_WIDTH = 2;

/** 拖移端点挂连线时扩 activeIds（见 requestRenderActive）。20260923-chenweihua */
let dragActiveIds: string[] = [];

function collectDragActiveIds(memberIds: Iterable<string>): string[] {
  return [...expandActiveWithConnectors(document.orderedComponents, new Set(memberIds))];
}

/** 橡皮拖擦：先记 id 藏住，松手一次删除（单条撤销）。20260923-chenweihua */
let erasing = false;
const erasePending = new Set<string>();

/** 激光轨迹（屏幕局部）；有点时节流剪 TTL。20260923-chenweihua */
const laserTrail = createLaserTrail();
let laserActive = false;
let laserRaf = 0;
let laserLastPruneAt = 0;

/** 就地编辑态 */
const editSession = ref<{
  nodeId: string;
  kind: 'text' | 'cell';
  row?: number;
  col?: number;
} | null>(null);
const editDraft = ref('');
let editCancel = false;

const editNode = computed(() => {
  const id = editSession.value?.nodeId;
  if (!id) return null;
  return document.orderedComponents.find(n => n.id === id) ?? null;
});

const editBoxStyle = computed(() => {
  const node = editNode.value;
  const session = editSession.value;
  if (!node || !session) return { display: 'none' };
  const view = viewport.view;
  let left = node.left;
  let top = node.top;
  let width = node.width;
  let height = node.height;
  if (session.kind === 'cell' && session.row != null && session.col != null) {
    const cells = normalizeCells(node.props?.cells);
    const rows = cells.length;
    const cols = cells[0]?.length ?? 1;
    width = node.width / cols;
    height = node.height / rows;
    left = node.left + session.col * width;
    top = node.top + session.row * height;
  }
  const st = node.style;
  return {
    left: `${left * view.zoom + view.x}px`,
    top: `${top * view.zoom + view.y}px`,
    width: `${Math.max(24, width * view.zoom)}px`,
    height: `${Math.max(20, height * view.zoom)}px`,
    fontSize: `${(st?.fontSize ?? 14) * view.zoom}px`,
    fontFamily: st?.fontFamily ?? 'system-ui, sans-serif',
    fontWeight: String(st?.fontWeight ?? 400),
    color: st?.color ?? '#111827',
    textAlign: (st?.textAlign as string) || 'left',
    background:
      node.type === 'sticky' && node.style?.fill?.type === 'solid'
        ? node.style.fill.color
        : node.type === 'sticky'
          ? '#fef08a'
          : '#fff'
  };
});

function rebuildHit() {
  hitIndex = buildHitIndex(visibleNodes());
}

/** 与 orderedComponents 同源；版本变化才重建。20260924-chenweihua（P2-T38-01） */
function rebuildCullSpatial() {
  cullSpatial = buildSpatialIndex(document.orderedComponents);
}

/**
 * 绘制/命中用节点：橡皮暂隐 → 大文档视口裁剪（与 Dom 同口径）。
 * 保活：选中 / 拖移成员 / 就地编辑，避免拖出视口后几何断档。
 * 20260923-chenweihua（P2-T38-01）；20260924 接空间粗筛。
 */
function visibleNodes(): readonly ComponentSchema[] {
  const all = document.orderedComponents;
  const base = erasePending.size ? all.filter(n => !erasePending.has(n.id)) : all;
  if (all.length < VIEWPORT_CULL_THRESHOLD) return base;

  const stage = stageEl.value;
  const cssW = stage?.clientWidth || viewport.size.width;
  const cssH = stage?.clientHeight || viewport.size.height;
  const worldRect = viewportWorldRect(viewport.view, { width: cssW, height: cssH });
  const keep = new Set(selection.selectedIds);
  if (dragPrimaryId) keep.add(dragPrimaryId);
  for (const id of dragMemberStarts.keys()) keep.add(id);
  if (editSession.value?.nodeId) keep.add(editSession.value.nodeId);
  const inherit = layoutGridInheritMap();
  return cullVisibleNodes(
    base,
    worldRect,
    keep,
    canvasLogicalSize(),
    n => !inheritOf(inherit, n.id).effectiveHidden && !n.hidden,
    { index: cullSpatial }
  );
}

/** 大文档开启视口裁剪时平移不可 blit 旧静态层。20260923-chenweihua（P2-T38-01） */
function viewportCullActive(): boolean {
  return document.orderedComponents.length >= VIEWPORT_CULL_THRESHOLD;
}

function canvasLogicalSize(): { width: number; height: number } {
  const canvas = document.currentCanvas;
  const doc = document.doc;
  return {
    width: canvas?.width ?? doc?.width ?? 1920,
    height: canvas?.height ?? doc?.height ?? 1080
  };
}

/**
 * 创建类工具点空白放置（core/toolPlace，与 CanvasDom 同口径）。
 * 返回 true 表示已创建。20260923-chenweihua
 */
function placeFromTool(world: Point): boolean {
  const key = materialKeyForTool(tool.tool, tool.shape);
  if (!key) return false;
  const node = createPlacedNode(key, world, canvasLogicalSize(), 'center');
  if (!node) return false;
  document.addComponent(node);
  selection.set([node.id]);
  return true;
}

function placeFromDragRect(rect: { left: number; top: number; width: number; height: number }): boolean {
  const key = materialKeyForTool(tool.tool, tool.shape);
  if (!key) return false;
  const node = createNodeFromRect(key, rect, canvasLogicalSize());
  if (!node) return false;
  document.addComponent(node);
  selection.set([node.id]);
  return true;
}

/** 拖拽创建会话（D3.13/3.14）。20260924-chenweihua */
let dragCreate: { origin: Point; current: Point } | null = null;

function draftCreateRect() {
  if (!dragCreate) return null;
  return planDragCreateRect(dragCreate.origin, dragCreate.current, {
    shift: isShiftPressed(),
    alt: isAltPressed()
  });
}

function bindRenderer() {
  const stage = stageEl.value;
  const scene = sceneEl.value;
  const overlay = overlayEl.value;
  if (!stage || !scene || !overlay) return;
  renderer?.dispose();
  renderer = createCanvas2DRenderer({
    scene,
    overlay,
    getNodes: () => visibleNodes(),
    getView: () => viewport.view,
    getCssSize: () => ({
      width: stage.clientWidth || viewport.size.width,
      height: stage.clientHeight || viewport.size.height
    }),
    getBackground: () => document.effectiveBackground,
    getCanvasSize: canvasLogicalSize,
    getSelectedIds: () => selectedIds.value,
    getNodeOffset: id => dragOffsets.get(id) ?? null,
    getDraftPen: (): DraftPenStroke | null =>
      penDraft
        ? {
            points: penDraft,
            // 无真实压感时省略，预览端全 1 与 null 渲染结果一致
            pressures: penHasPressure ? penDraft.map(p => p.p) : undefined,
            color: penColor,
            width: penWidth
          }
        : null,
    getDraftConnector: (): DraftConnector | null =>
      connDraft
        ? {
            from: connDraft.from,
            to: connDraft.to,
            color: CONN_STROKE,
            width: CONN_WIDTH,
            route: getConnToolRoute()
          }
        : null,
    getDraftCreateRect: () => draftCreateRect(),
    getLaserTrail: () => laserTrail,
    getLayoutGridOverlay: collectLayoutGridOverlayPaint,
    getSafeAreaOverlay: collectSafeAreaOverlayPaint,
    getTokenCollections: () => document.tokenCollections(),
    getTokenMode: () => document.tokenMode,
    getTextStyles: () => document.textStyles(),
    viewportCullActive
  });
  rebuildHit();
  renderer.requestRender();
}

/**
 * 图片滤镜预取（A3，20261005-chenweihua）。
 *
 * Canvas2D 一帧内同步绘制，位图没法在绘制时现算：这里在文档/参数变化时
 * 先把带滤镜的图片算好，算完请求一次重绘；绘制侧只从缓存取（draw.ts 的 image 分支）。
 * 不进位图、不发请求的情况：图片无滤镜（此处直接跳过）或已算过（peek 命中）。
 */
function imageFilterSources(): { src: string; state: ImageFilters }[] {
  const out: { src: string; state: ImageFilters }[] = [];
  for (const node of document.orderedComponents) {
    if (node.type !== 'image') continue;
    const src = String(node.props?.src ?? '');
    if (!src) continue;
    const state = readImageFilters(node.props);
    if (!hasActiveImageFilters(state)) continue;
    out.push({ src, state });
  }
  return out;
}

watch(
  () => imageFilterSources().map(item => imageFilterKey(item.src, item.state)).join('|'),
  async () => {
    let built = false;
    for (const item of imageFilterSources()) {
      if (peekFilteredImage(item.src, item.state)) continue;
      if (await prepareFilteredImage(item.src, item.state)) built = true;
    }
    if (built) renderer?.requestRender();
  },
  { immediate: true }
);

function stageLocal(event: PointerEvent): { x: number; y: number; world: Point; rect: DOMRect } | null {
  const stage = stageEl.value;
  if (!stage) return null;
  const rect = stage.getBoundingClientRect();
  const world = clientToWorld({ x: event.clientX, y: event.clientY }, rect, viewport.view);
  return { x: event.clientX - rect.left, y: event.clientY - rect.top, world, rect };
}

function scheduleLaserPrune() {
  if (laserRaf || typeof window === 'undefined') return;
  laserRaf = window.requestAnimationFrame(function tick(now) {
    laserRaf = 0;
    if (now - laserLastPruneAt < LASER_PRUNE_INTERVAL_MS) {
      if (laserTrailLength(laserTrail)) laserRaf = window.requestAnimationFrame(tick);
      return;
    }
    laserLastPruneAt = now;
    const before = laserTrailLength(laserTrail);
    const alive = pruneLaserTrail(laserTrail, now);
    if (before !== laserTrailLength(laserTrail)) renderer?.requestOverlay();
    if (alive) laserRaf = window.requestAnimationFrame(tick);
  });
}

function eraseAt(world: Point) {
  const pad = 6 / Math.max(viewport.view.zoom, 0.01);
  // pending 用 skipIds，避免每点重建空间索引。20260923-chenweihua
  const hit = hitNodeAt(world, document.orderedComponents, hitIndex, {
    skipLocked: true,
    skipFrame: true,
    padWorld: pad,
    skipIds: erasePending
  });
  if (!hit || erasePending.has(hit.id)) return;
  erasePending.add(hit.id);
  renderer?.requestRender();
}

/**
 * 数位板压感采集：仅 pointerType==='pen' 读真实 pressure；
 * 鼠标/触屏恒 1（PointerEvent 规范鼠标按下 pressure 可能为 0.5，直接读会改变既有笔画粗细观感）。
 * 20260930-chenweihua（D3-3.22）
 */
function penPressureOf(event: PointerEvent): number {
  if (event.pointerType !== 'pen' || !Number.isFinite(event.pressure)) return 1;
  return Math.min(1, Math.max(0, event.pressure));
}

function beginPen(world: Point, pressure = 1) {
  selection.clear();
  penDraft = [{ x: world.x, y: world.y, p: pressure }];
  penHasPressure = pressure < 0.999;
  const brush = getPenBrush();
  penColor = brush.color;
  penWidth = brush.width;
  renderer?.requestOverlay();
}

function movePen(world: Point, pressure = 1) {
  if (!penDraft) return;
  const last = penDraft[penDraft.length - 1];
  if (!shouldSamplePenPoint(last, world, viewport.view.zoom)) return;
  // 压感采样：保持点数与压力一一对应
  penDraft = appendPenDraftSample(
    penDraft,
    { x: world.x, y: world.y, p: pressure },
    viewport.view.zoom,
    getPenBrush().smoothing
  );
  if (pressure < 0.999) penHasPressure = true;
  renderer?.requestOverlay();
}

function endPen() {
  const draft = penDraft;
  penDraft = null;
  if (!draft || shouldDiscardPenStroke(draft)) {
    renderer?.requestOverlay();
    return;
  }
  const brushSmooth = getPenBrush().smoothing;
  const simplified = simplifyPenSamples(draft, viewport.view.zoom, brushSmooth);
  setPenBrush({ color: penColor, width: penWidth, smoothing: brushSmooth });
  // 整体平移进画布，框与 points 同源，避免 clamp 挪框错位。20260923-chenweihua
  const fitted = fitPenStrokeToCanvas(simplified, penWidth, canvasLogicalSize());
  const material = getMaterial('whiteboard.pen');
  if (!material) {
    renderer?.requestOverlay();
    return;
  }
  const rect = fitted.bounds;
  const node = material.create(rect.left, rect.top);
  node.width = rect.width;
  node.height = rect.height;
  node.points = flattenLocalPoints(fitted.points, rect.left, rect.top);
  if (node.style?.stroke) {
    node.style.stroke = { ...node.style.stroke, color: penColor, width: penWidth };
  }
  node.props = { ...(node.props ?? {}), smoothing: brushSmooth };
  // 压感落库：仅笔尖存在 < 满压的采样才写 pressure（鼠标/触屏全 1 不写，兼容旧格式与固定宽渲染）。
  // 手写 for 循环避免 some 闭包 + 函数调用开销。20260930-chenweihua（D3-3.22）
  let hasPressure = false;
  for (let i = 0; i < simplified.length; i += 1) {
    if (simplified[i]!.p < 0.999) {
      hasPressure = true;
      break;
    }
  }
  if (hasPressure) {
    node.props.pressure = flattenLocalPressures(fitted.points);
  }
  document.addComponent(node);
  selection.set([node.id]);
}

function commitErase() {
  erasing = false;
  if (!erasePending.size) {
    renderer?.requestOverlay();
    return;
  }
  const ids = [...erasePending];
  // 先删文档再清 pending，避免中间一帧把已擦对象画回来。20260923-chenweihua
  document.removeComponents(ids);
  erasePending.clear();
  rebuildHit();
}

function beginConnector(world: Point) {
  selection.clear();
  connDraft = { from: { x: world.x, y: world.y }, to: { x: world.x, y: world.y } };
  renderer?.requestOverlay();
}

function moveConnector(world: Point) {
  if (!connDraft) return;
  if (!shouldSampleConnectorPoint(connDraft.to, world, viewport.view.zoom)) return;
  connDraft.to = { x: world.x, y: world.y };
  renderer?.requestOverlay();
}

function endConnector() {
  const draft = connDraft;
  connDraft = null;
  if (!draft) {
    renderer?.requestOverlay();
    return;
  }
  const { from, to } = draft;
  if (Math.hypot(to.x - from.x, to.y - from.y) < 4) {
    renderer?.requestOverlay();
    return;
  }
  const pad = 8;
  const left = Math.floor(Math.min(from.x, to.x) - pad);
  const top = Math.floor(Math.min(from.y, to.y) - pad);
  const width = Math.max(1, Math.ceil(Math.max(from.x, to.x) + pad - left));
  const height = Math.max(1, Math.ceil(Math.max(from.y, to.y) + pad - top));
  const material = getMaterial('whiteboard.connector');
  if (!material) {
    renderer?.requestOverlay();
    return;
  }
  const node = material.create(left, top);
  node.width = width;
  node.height = height;
  node.from = { x: Math.round(from.x - left), y: Math.round(from.y - top) };
  node.to = { x: Math.round(to.x - left), y: Math.round(to.y - top) };
  const nodes = document.orderedComponents;
  const hitFrom = pickAttachTarget(nodes, from);
  const hitTo = pickAttachTarget(nodes, to);
  if (hitFrom && hitFrom.id !== hitTo?.id) {
    node.from = { ...node.from, id: hitFrom.id, port: nearestPort(hitFrom, to) };
  }
  if (hitTo && hitTo.id !== hitFrom?.id) {
    node.to = { ...node.to, id: hitTo.id, port: nearestPort(hitTo, from) };
  }
  // 挂端口或自由线均收盒（curve/elbow 鼓出计入 AABB）。20260923-chenweihua
  node.props = { ...(node.props ?? {}), route: getConnToolRoute() };
  layoutConnector(node, new Map(nodes.map(item => [item.id, item])));
  document.addComponent(node);
  selection.set([node.id]);
  setConnToolRoute(node.props?.route);
}

watch(
  version,
  () => {
    rebuildCullSpatial();
    rebuildHit();
    renderer?.requestRender();
  },
  { immediate: true }
);

watch(
  () => [viewport.view.x, viewport.view.y] as const,
  () => {
    if (viewportCullActive()) rebuildHit();
    renderer?.requestPan();
  }
);

watch(
  () => viewport.view.zoom,
  () => {
    if (viewportCullActive()) rebuildHit();
    renderer?.requestZoom();
  }
);

watch(selectedIds, () => renderer?.requestOverlay(), { deep: true });

watch([() => prefs.prefs.layoutGridsVisible, () => prefs.prefs.safeAreaGuidesVisible, () => document.version], () =>
  renderer?.requestOverlay()
);

function getWorldEl(): HTMLElement | null {
  return stageEl.value;
}

function paintNudgeMarks(_lines: unknown, _gaps: unknown) {
  renderer?.requestOverlay();
}

defineExpose({ getWorldEl, paintNudgeMarks });

function beginDrag(hitId: string, world: { x: number; y: number }, shiftKey: boolean, ctrlKey = false) {
  const hit = document.orderedComponents.find(n => n.id === hitId);
  if (!hit || hit.locked) return;
  // Ctrl：选父后拖父；与 Shift 互斥时优先 Shift 加选。20260923-chenweihua
  let targetId = hit.id;
  if (ctrlKey && !shiftKey) {
    targetId = planCtrlSelectTarget(hit.id, hit.parentId);
  }
  // 与 Dom onSelect 同口径：编组成员一并进选区。20260923-chenweihua（审计 P1）
  const expanded = document.expandToGroups([targetId]);
  const primary = expanded[0] ?? targetId;
  const target = document.orderedComponents.find(n => n.id === primary) ?? hit;
  if (target.locked) return;
  if (shiftKey) {
    const set = new Set(selection.selectedIds);
    const allOn = expanded.every(id => set.has(id));
    if (allOn) expanded.forEach(id => set.delete(id));
    else expanded.forEach(id => set.add(id));
    selection.set([...set]);
  } else if (!expanded.some(id => selection.isSelected(id))) {
    selection.set(expanded);
  }

  const ids = expanded.some(id => selection.isSelected(id)) ? [...selection.selectedIds] : expanded;
  dragOffsets.clear();
  dragMemberStarts.clear();
  for (const id of ids) {
    const n = document.orderedComponents.find(c => c.id === id);
    if (!n || n.locked) continue;
    dragMemberStarts.set(id, { left: n.left, top: n.top });
    dragOffsets.set(id, { dx: 0, dy: 0 });
  }
  if (dragMemberStarts.size === 0) return;
  dragging = true;
  moveAxisLock = null;
  dragPrimaryId = primary;
  dragStartWorld = { x: world.x, y: world.y };
  document.bringToFront(primary);
  // 挂连线并入活跃层，走 punch+局部重画，禁止每帧全量。20260923-chenweihua
  dragActiveIds = collectDragActiveIds(dragMemberStarts.keys());
  renderer?.requestRenderActive(dragActiveIds);
  renderer?.requestOverlay();
}

function endDrag() {
  if (!dragging) return;
  const entries: {
    id: string;
    geometry: { left: number; top: number; width: number; height: number; rotate: number };
  }[] = [];
  dragMemberStarts.forEach((start, id) => {
    const off = dragOffsets.get(id) ?? { dx: 0, dy: 0 };
    const n = document.orderedComponents.find(c => c.id === id);
    if (!n) return;
    if (off.dx === 0 && off.dy === 0) return;
    entries.push({
      id,
      geometry: {
        left: start.left + off.dx,
        top: start.top + off.dy,
        width: n.width,
        height: n.height,
        rotate: n.rotate
      }
    });
  });
  dragging = false;
  dragPrimaryId = null;
  moveAxisLock = null;
  dragActiveIds = [];
  dragOffsets.clear();
  dragMemberStarts.clear();
  if (entries.length >= 1) {
    // commit 前 store 仍是旧位，差即本次位移。20260924-chenweihua（D2.30）
    const first = entries[0]!;
    const cur = document.orderedComponents.find(c => c.id === first.id);
    if (cur) rememberMove(first.geometry.left - cur.left, first.geometry.top - cur.top);
    if (entries.length === 1) document.commitGeometry(first.id, first.geometry);
    else document.commitGeometries(entries);
  } else {
    renderer?.requestRender();
  }
}

function startTextEdit(nodeId: string) {
  const node = document.orderedComponents.find(n => n.id === nodeId);
  if (!node || node.locked) return;
  const canEdit =
    EDITABLE_TEXT.has(node.type) ||
    RECT_TEXT_TYPES.has(node.type) ||
    node.type.startsWith('shape') ||
    typeof node.props?.text === 'string';
  if (!canEdit) return;
  editCancel = false;
  editSession.value = { nodeId, kind: 'text' };
  editDraft.value = String(node.props?.text ?? '');
  selection.set([nodeId]);
  void nextTick(() => {
    const el = editAreaRef.value;
    el?.focus();
    if (el && 'select' in el) el.select();
    if (el) syncTextCaretFromTextarea(nodeId, el);
  });
}

/** 与 DomNode 同口径：Enter / Tab 导图子级经 textEditRequest 进编辑。换节点前先提交草稿。20260923-chenweihua */
watch(textEditRequest, request => {
  if (!request) return;
  if (editSession.value?.nodeId === request.id) return;
  if (editSession.value) commitEdit();
  startTextEdit(request.id);
});

function startCellEdit(nodeId: string, row: number, col: number) {
  const node = document.orderedComponents.find(n => n.id === nodeId);
  if (!node || node.locked || node.type !== 'table') return;
  const cells = normalizeCells(node.props?.cells);
  editCancel = false;
  editSession.value = { nodeId, kind: 'cell', row, col };
  editDraft.value = cells[row]?.[col] ?? '';
  selection.set([nodeId]);
  void nextTick(() => {
    const el = editAreaRef.value;
    el?.focus();
    if (el && 'select' in el) el.select();
  });
}

function commitEdit() {
  const session = editSession.value;
  if (!session) return;
  if (editCancel) {
    editCancel = false;
    if (session.kind === 'text') clearTextCaretRange(session.nodeId);
    editSession.value = null;
    renderer?.requestRender();
    return;
  }
  const node = document.orderedComponents.find(n => n.id === session.nodeId);
  if (!node) {
    if (session.kind === 'text') clearTextCaretRange(session.nodeId);
    editSession.value = null;
    return;
  }
  if (session.kind === 'text') {
    const prev = String(node.props?.text ?? '');
    if (editDraft.value !== prev) {
      document.setNodeProps([session.nodeId], { text: editDraft.value });
    }
  } else if (session.kind === 'cell' && session.row != null && session.col != null) {
    const next = setCell(normalizeCells(node.props?.cells), session.row, session.col, editDraft.value);
    document.setNodeCells([session.nodeId], next);
  }
  editSession.value = null;
  renderer?.requestRender();
}

function cancelEdit() {
  const session = editSession.value;
  if (session?.kind === 'text') clearTextCaretRange(session.nodeId);
  editCancel = true;
  editSession.value = null;
  renderer?.requestRender();
}

function onEditSelect(event: Event) {
  const session = editSession.value;
  if (!session || session.kind !== 'text') return;
  syncTextCaretFromTextarea(session.nodeId, event.target as HTMLTextAreaElement);
}

function onPointerDown(event: PointerEvent) {
  if (editSession.value) {
    commitEdit();
  }
  if (event.button === 1 || (event.button === 0 && tool.tool === 'hand')) {
    event.preventDefault();
    panning = true;
    panLastX = event.clientX;
    panLastY = event.clientY;
    stageEl.value?.setPointerCapture(event.pointerId);
    return;
  }
  if (event.button !== 0) return;
  const loc = stageLocal(event);
  if (!loc) return;
  const { world } = loc;

  // 画笔：覆盖层预览，松手落库。20260923-chenweihua（T28-04）
  if (tool.tool === 'pen') {
    event.preventDefault();
    beginPen(world, penPressureOf(event));
    stageEl.value?.setPointerCapture(event.pointerId);
    return;
  }

  // 连线：两端可挂端口。20260923-chenweihua（T28-05）
  if (tool.tool === 'connector') {
    event.preventDefault();
    beginConnector(world);
    stageEl.value?.setPointerCapture(event.pointerId);
    return;
  }

  // 橡皮：拖中只标记，松手批量删除。跳过画框/锁定。
  if (tool.tool === 'eraser') {
    event.preventDefault();
    erasing = true;
    erasePending.clear();
    selection.clear();
    eraseAt(world);
    stageEl.value?.setPointerCapture(event.pointerId);
    return;
  }

  // 激光：仅内存轨迹，不进文档。
  if (tool.tool === 'laser') {
    event.preventDefault();
    laserActive = true;
    clearLaserTrail(laserTrail);
    pushLaserPoint(laserTrail, loc.x, loc.y, performance.now());
    renderer?.requestOverlay();
    scheduleLaserPrune();
    stageEl.value?.setPointerCapture(event.pointerId);
    return;
  }

  // 图形等：空白拖拽定尺寸。20260924-chenweihua（D3.13/3.14）
  const hit = hitNodeAt(world, document.orderedComponents, hitIndex);
  if (!hit && canDragCreateTool(tool.tool)) {
    event.preventDefault();
    dragCreate = { origin: world, current: world };
    renderer?.requestOverlay();
    stageEl.value?.setPointerCapture(event.pointerId);
    return;
  }

  press = {
    x: event.clientX,
    y: event.clientY,
    worldX: world.x,
    worldY: world.y,
    hitId: hit?.id ?? null,
    shiftKey: event.shiftKey,
    ctrlKey: event.ctrlKey || event.metaKey,
    moved: false
  };
  stageEl.value?.setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent) {
  if (panning) {
    const dx = event.clientX - panLastX;
    const dy = event.clientY - panLastY;
    panLastX = event.clientX;
    panLastY = event.clientY;
    viewport.panBy(dx, dy);
    selection.setHover(null);
    return;
  }
  if (penDraft) {
    const loc = stageLocal(event);
    if (loc) movePen(loc.world, penPressureOf(event));
    return;
  }
  if (connDraft) {
    const loc = stageLocal(event);
    if (loc) moveConnector(loc.world);
    return;
  }
  if (erasing) {
    const loc = stageLocal(event);
    if (loc) eraseAt(loc.world);
    return;
  }
  if (laserActive) {
    const loc = stageLocal(event);
    if (loc) {
      pushLaserPoint(laserTrail, loc.x, loc.y, performance.now());
      renderer?.requestOverlay();
      scheduleLaserPrune();
    }
    return;
  }
  if (dragCreate) {
    const loc = stageLocal(event);
    if (loc) {
      dragCreate.current = loc.world;
      renderer?.requestOverlay();
    }
    return;
  }
  if (press && !dragging && isSelectLikeTool(tool.tool) && press.hitId) {
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    if (dx * dx + dy * dy >= CLICK_SLOP * CLICK_SLOP) {
      press.moved = true;
      beginDrag(press.hitId, { x: press.worldX, y: press.worldY }, press.shiftKey, press.ctrlKey);
      press = null;
    } else {
      // press 未过 slop：与 Dom 同口径继续更新悬停。20260923-chenweihua（二次审计 P2）
      const loc = stageLocal(event);
      if (loc) scheduleHoverHit(loc.world);
    }
    return;
  }
  // 悬停信息：与 Dom 同口径，不限 select 工具。20260923-chenweihua（审计 P2）
  if (!dragging) {
    const loc = stageLocal(event);
    if (loc) scheduleHoverHit(loc.world);
  }
  if (!dragging || !dragPrimaryId) return;
  const loc = stageLocal(event);
  if (!loc) return;
  let dx = loc.world.x - dragStartWorld.x;
  let dy = loc.world.y - dragStartWorld.y;
  moveAxisLock = resolveMoveAxisLock(moveAxisLock, dx, dy, isShiftPressed());
  if (moveAxisLock) {
    const locked = constrainMoveDelta(dx, dy, moveAxisLock);
    dx = locked.dx;
    dy = locked.dy;
  }
  dragMemberStarts.forEach((_, id) => {
    dragOffsets.set(id, { dx, dy });
  });
  renderer?.requestRenderActive(dragActiveIds.length ? dragActiveIds : dragOffsets.keys());
  renderer?.requestOverlay();
}

function onPointerUp(event: PointerEvent) {
  if (panning) {
    panning = false;
    try {
      stageEl.value?.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    return;
  }
  if (penDraft) {
    endPen();
    try {
      stageEl.value?.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    return;
  }
  if (connDraft) {
    endConnector();
    try {
      stageEl.value?.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    return;
  }
  if (erasing) {
    commitErase();
    try {
      stageEl.value?.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    return;
  }
  if (laserActive) {
    laserActive = false;
    // 轨迹靠 TTL 淡出，松手不立刻清空
    scheduleLaserPrune();
    try {
      stageEl.value?.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    return;
  }
  if (dragCreate) {
    const session = dragCreate;
    dragCreate = null;
    const loc = stageLocal(event);
    const current = loc?.world ?? session.current;
    let created = false;
    if (isDragCreateGesture(session.origin, current)) {
      const rect = planDragCreateRect(session.origin, current, {
        shift: event.shiftKey || isShiftPressed(),
        alt: event.altKey || isAltPressed()
      });
      created = placeFromDragRect(rect);
    } else {
      created = placeFromTool(session.origin);
    }
    if (created) tool.setTool('select');
    else selection.clear();
    renderer?.requestOverlay();
    try {
      stageEl.value?.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    return;
  }
  if (dragging) {
    endDrag();
    try {
      stageEl.value?.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    return;
  }
  if (press) {
    const { hitId, shiftKey, ctrlKey, moved, worldX, worldY } = press;
    press = null;
    if (!moved) {
      if (hitId) {
        if (shiftKey) {
          const expanded = document.expandToGroups([hitId]);
          const set = new Set(selection.selectedIds);
          const allOn = expanded.every(id => set.has(id));
          if (allOn) expanded.forEach(id => set.delete(id));
          else expanded.forEach(id => set.add(id));
          selection.set([...set]);
        } else {
          // Ctrl：深度选择反向 → 选父；再 expandToGroups。20260923-chenweihua（审计 P1）
          let targetId = hitId;
          if (ctrlKey) {
            const hit = document.orderedComponents.find(n => n.id === hitId);
            targetId = planCtrlSelectTarget(hitId, hit?.parentId);
          }
          selection.set(document.expandToGroups([targetId]));
        }
      } else if (!shiftKey) {
        // 空白单击：创建类工具落点，否则清选中。拖拽创建工具已在 dragCreate 处理。
        if (tool.tool === 'comment') {
          const id = document.addCommentPin(worldX, worldY);
          if (id) selection.set([id]);
          tool.setTool('select');
        } else if (canDragCreateTool(tool.tool)) {
          /* no-op */
        } else if (placeFromTool({ x: worldX, y: worldY })) {
          tool.setTool('select');
        } else {
          selection.clear();
        }
      }
      renderer?.requestOverlay();
    }
    try {
      stageEl.value?.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  }
}

/** 悬停命中合帧，避免每 move 扫索引。20260923-chenweihua（P2-T35-03） */
let hoverHitRaf = 0;
let hoverHitWorld: Point | null = null;
function scheduleHoverHit(world: Point) {
  hoverHitWorld = world;
  if (hoverHitRaf) return;
  hoverHitRaf = window.requestAnimationFrame(() => {
    hoverHitRaf = 0;
    const pt = hoverHitWorld;
    hoverHitWorld = null;
    if (!pt) return;
    const hit = hitNodeAt(pt, document.orderedComponents, hitIndex);
    selection.setHover(hit && !hit.locked ? hit.id : null);
  });
}

function onPointerLeave() {
  hoverHitWorld = null;
  if (hoverHitRaf) {
    window.cancelAnimationFrame(hoverHitRaf);
    hoverHitRaf = 0;
  }
  selection.setHover(null);
}

function onDblClick(event: MouseEvent) {
  if (!isSelectLikeTool(tool.tool)) return;
  const stage = stageEl.value;
  if (!stage) return;
  const rect = stage.getBoundingClientRect();
  const world = clientToWorld({ x: event.clientX, y: event.clientY }, rect, viewport.view);
  const hit = hitNodeAt(world, document.orderedComponents, hitIndex);
  if (!hit || hit.locked) return;
  event.preventDefault();
  if (hit.type === 'table') {
    const cell = hitTableCell(hit, world);
    if (cell) startCellEdit(hit.id, cell.row, cell.col);
    return;
  }
  if (
    EDITABLE_TEXT.has(hit.type) ||
    RECT_TEXT_TYPES.has(hit.type) ||
    isShapePathTypeLocal(hit.type) ||
    hit.type.startsWith('shape')
  ) {
    // 形状也可挂 text 标签；矩形家族即使还没有文字也允许起字。20260929-chenweihua
    if (EDITABLE_TEXT.has(hit.type) || RECT_TEXT_TYPES.has(hit.type) || typeof hit.props?.text === 'string') {
      startTextEdit(hit.id);
    }
  }
}

function isShapePathTypeLocal(type: string): boolean {
  return type.startsWith('shape');
}

function onWheel(event: WheelEvent) {
  event.preventDefault();
  const stage = stageEl.value;
  if (!stage) return;
  const rect = stage.getBoundingClientRect();
  const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
  const next = viewport.view.zoom * factor;
  viewport.zoomTo(next, event.clientX - rect.left, event.clientY - rect.top);
}

function onEditKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    cancelEdit();
    return;
  }
  if (event.key === 'Enter' && !event.shiftKey && editSession.value?.kind === 'cell') {
    event.preventDefault();
    commitEdit();
  }
}

onMounted(() => {
  setImageDrawReadyListener(() => {
    renderer?.requestRender();
  });
  bindRenderer();
  const stage = stageEl.value;
  if (stage && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (w > 0 && h > 0) viewport.setSize({ width: w, height: h });
      renderer?.resize();
    });
    resizeObserver.observe(stage);
  }
});

onBeforeUnmount(() => {
  setImageDrawReadyListener(null);
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (laserRaf && typeof window !== 'undefined') {
    window.cancelAnimationFrame(laserRaf);
    laserRaf = 0;
  }
  if (hoverHitRaf) {
    window.cancelAnimationFrame(hoverHitRaf);
    hoverHitRaf = 0;
  }
  selection.setHover(null);
  clearLaserTrail(laserTrail);
  penDraft = null;
  connDraft = null;
  if (erasing || erasePending.size) commitErase();
  renderer?.dispose();
  renderer = null;
});
</script>

<template>
  <div
    ref="stageEl"
    class="studio-canvas2d"
    :data-tool="tool.tool"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @pointerleave="onPointerLeave"
    @dblclick="onDblClick"
    @wheel="onWheel"
  >
    <canvas ref="sceneEl" class="studio-canvas2d__scene" />
    <canvas ref="overlayEl" class="studio-canvas2d__overlay" />
    <textarea
      v-if="editSession"
      ref="editAreaRef"
      class="studio-canvas2d__edit"
      :style="editBoxStyle"
      :value="editDraft"
      @input="editDraft = ($event.target as HTMLTextAreaElement).value"
      @select="onEditSelect"
      @keyup="onEditSelect"
      @mouseup="onEditSelect"
      @blur="commitEdit"
      @keydown="onEditKeydown"
    />
  </div>
</template>

<style scoped>
.studio-canvas2d {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  touch-action: none;
  background: var(--studio-workspace-bg, var(--studio-canvas-bg, #e0e0e0));
}
.studio-canvas2d[data-tool='pen'],
.studio-canvas2d[data-tool='eraser'],
.studio-canvas2d[data-tool='laser'],
.studio-canvas2d[data-tool='connector'] {
  cursor: crosshair;
}
.studio-canvas2d[data-tool='hand'] {
  cursor: grab;
}
.studio-canvas2d__scene,
.studio-canvas2d__overlay {
  position: absolute;
  inset: 0;
  display: block;
}
.studio-canvas2d__overlay {
  pointer-events: none;
}
.studio-canvas2d__edit {
  position: absolute;
  z-index: 5;
  margin: 0;
  padding: 6px 8px;
  border: 1.5px solid #2563eb;
  border-radius: 4px;
  outline: none;
  resize: none;
  box-sizing: border-box;
  line-height: 1.4;
  overflow: auto;
}
</style>
