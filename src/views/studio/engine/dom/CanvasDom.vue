<script setup lang="ts">
/**
 * 20260917-chenweihua
 * DOM 渲染内核的画布容器：视口 + 世界层 + 节点列表 + 投放目标 + 框选。
 *
 * 依赖：stores/、composables/useDragFromPanel.ts、composables/useMarquee.ts、
 *       core/coords.ts、core/geometry.ts、core/constants.ts、./DomNode.vue
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 世界变换固定为 `translate(view.x, view.y) scale(view.zoom)`，与 core/coords.ts 的公式一致；
 *      改动变换顺序必须同步改 coords，否则落点与缩放锚点会同时错。
 *   2. `.world` 必须是 positioned（relative/absolute）且尺寸等于画布逻辑尺寸 ——
 *      es-drager 的 `boundary` 依赖 offsetParent，容器不是定位元素时边界约束会失效。
 *   3. 节点渲染跳过 effectiveHidden（含祖先隐藏传播，P1-T26-04）：不显示、不命中、不对齐。
 *   3b. 祖先锁定 → 子树 pointer-events 穿透、不可画布选中但仍可见（P1-T26-04）。
 *   4. 画布本身是 pragmatic D&D 的投放目标；画布内的节点各自绑 es-drager，
 *      两者不共存于同一元素（DOM 隔离）。
 *   5. 框选矩形画在 `.studio-overlay` 上，该 canvas 不能放进 `.world` ——
 *      放进去会跟着缩放，线宽在 400% 下变粗到 4px，视觉上完全不对。
 *      覆盖层用屏幕像素绘制，线宽恒定。
 *   6. 吸附修正只能写在 es-drager 传出的 payload 上（它是库内部 dragData 的活引用）。
 *      去改节点的 el.style 会被库随后那次渲染覆盖回来 —— 表现为「吸住了又弹开」。
 *   7. 20260924-chenweihua：Shift 移动轴向约束（D2.23）——先钉轴再吸附，松开 Shift 恢复自由。
 *   8. 20260924-chenweihua：旋转/缩放松手记 lastTransform（D2.30；纯缩放不记）。
 *   9. 20261216-chenweihua：移动手势的布局反馈按 Figma 口径分三档 —— 同组换位（蓝线）/
 *      整块并入别的自动布局（蓝框）/ 无反馈即刚体平移。单选与多选同一套判据，
 *      判定对象都是「整块盒」（成员并集），预览与松手共用，不再自拟歧义规则。
 *      具体条件见 beginReorderSession 上方注释。
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  useDocumentStore,
  useGuidesStore,
  usePrefsStore,
  useSelectionStore,
  useToolStore,
  useTransientStore,
  useUiStore,
  useViewportStore
} from '../../stores';
import { useCanvasDropTarget } from '../../composables/useDragFromPanel';
import { useBatchDrag } from '../../composables/useBatchDrag';
import type { DragPayload } from '../../composables/useBatchDrag';
import { rememberMove, rememberRotate } from '../../core/lastTransform';
import { scaleFactorFromBoxes } from '../../core/scaleProps';
import { isSelectLikeTool } from '../../stores/tool';
import { useSnapEngine } from '../../composables/useSnapEngine';
import { useMeasureHover } from '../../composables/useMeasureHover';
import { useMarquee } from '../../composables/useMarquee';
import { useContextMenu } from '../../composables/useContextMenu';
import { clampToCanvas, clientToWorld } from '../../core/coords';
import type { ContainerSize } from '../../core/coords';
import { createNodeFromRect, createPlacedNode, materialKeyForTool } from '../../core/toolPlace';
import { canDragCreateTool, isDragCreateGesture, planDragCreateRect } from '../../core/dragCreate';
import { isAltPressed, isShiftPressed } from '../../core/modifierKeys';
import { shouldSwallowContextMenu } from '../../core/interactive/contextMenuPolicy';
import { nodesBounds } from '../../templates/apply';
import { placeTemplateAtWorld, templateInsertLabel } from '../../templates/resolve';
import {
  MAX_BANDS_PAGE,
  MAX_FILLS_PAGE,
  beginBandCollect,
  collectBaselineLines,
  collectLayoutGridFills,
  collectLayoutGridLines,
  collectPageLayoutGridCandidates,
  hostHasVisibleGrids,
  hostIntersectsView
} from '../../core/layoutGrid/bands';
import type { GridBandFill, GridBandLine } from '../../core/layoutGrid/bands';
import { cullVisibleNodes, viewportWorldRect } from '../../core/culling';
import { filterContainerQueryNodes } from '../../core/containerQueries';
// 20261002-chenweihua：补上遗漏的 import。此前 buildPreviewDataRoots() 直接调用 buildDataRoots 却没引入，
// 预览态下该 computed 抛 ReferenceError，画布显示源整条链失效（预览空白、内容与编辑不一致）。
import { buildDataRoots } from '../../core/data/buildContext';
import { expandRepeatsForPreview } from '../../core/data/expandRepeat';
import { clampResizeToCanvas, quantizeBoxForDom, quantizeResizeForDom, unionRects } from '../../core/geometry';
import { applyAspectLockAfterResize } from '../../core/aspectLock';
import {
  GUIDE_DELETE_NEAR_SCREEN,
  GUIDE_HIT_SCREEN,
  hitTestGuide,
  nodeAxisTargets,
  snapGuidePosition
} from '../../core/guides';
import { inferResizeSide } from '../../core/snap';
import { lastSpacingBuildMs, spacingIndexOf } from '../../core/spacingCache';
import { composeAssistMarks } from '../../core/assistMarks';
import { SIZE_MATCH_THRESHOLD_SCREEN, SNAP_THRESHOLD_SCREEN, ZOOM_STEP } from '../../core/constants';
import { type MoveAxis, constrainMoveDelta, resolveMoveAxisLock } from '../../core/moveAxis';
import { buildSpatialIndex, hitTopIdAt } from '../../core/spatial';
import type { HitNodeBox, SpatialDebugCell, SpatialIndex } from '../../core/spatial';
import { drawDebugCullRect, drawDebugSnapCandidates, drawDebugSpatialCells } from '../../core/debugPaint';
import { layoutConnector, nearestPort, pickAttachTarget } from '../../core/connector/route';
import { getConnToolRoute, setConnToolRoute } from '../../core/connector/toolRoute';
import { getMaterial } from '../../materials';
import type { GapMark, GuideLine, Point, Rect } from '../../types/geometry';
import type { ComponentSchema, Guide, NodeBox } from '../../types/schema';
import DebugHud from '../../components/DebugHud.vue';
import VectorOverlay from '../../components/VectorOverlay.vue';
import CropOverlay from '../../components/CropOverlay.vue';
import { useVectorEditStore } from '../../stores/vectorEdit';
import { useCropsEditStore } from '../../stores/cropsEdit';
import {
  type LayoutSibling,
  canReorderInParent,
  computeLayoutInsert,
  isOutsideParent,
  layoutOrdersAfterInsertMany
} from '../../core/layout/reorder';
import { isAutoLayoutActive } from '../../types/layout';
import type { AutoLayout } from '../../types/layout';
import type { DragMember } from '../../stores/transient';
import { planAltDragDuplicates } from '../../core/altDragDuplicate';
import { requestTextEdit } from '../../core/text/intent';
import { buildParentMap, isHitAllowedInDepth, pruneDepthStack } from '../../core/selectionDepth';
import { collectDescendantIds } from '../../core/component/model';
import { planCtrlSelectTarget } from '../../core/selectionOps';
import { buildInheritMap, inheritOf } from '../../core/lockHideInherit';
import { hitCommentRoot } from '../../core/comment/pins';
import { activeCommentId, focusComment } from '../../core/comment/focus';
import { collabPeers, publishCursor } from '../../composables/useCollabSync';
import {
  SAFE_AREA_LINE_CAP,
  type SafeAreaGuideLine,
  beginSafeAreaCollect,
  collectSafeAreaGuideLines,
  safeAreaGuideColor
} from '../../core/deviceSafeArea';
import {
  clearStaticGapCache,
  drawCommentPins,
  drawGaps,
  drawGrid,
  drawGuides,
  drawLaser,
  drawLayoutDropTarget,
  drawLayoutGridBands,
  drawLayoutGridFills,
  drawLayoutInsert,
  drawMarquee,
  drawPageGuides,
  drawPeerCursors,
  drawPolyline,
  drawSafeAreaGuides
} from './overlayPainter';
import type { OverlayPalette, PaintTarget } from './overlayPainter';
import DomNode from './DomNode.vue';
import CanvasBackground from './CanvasBackground.vue';
// 模板里的组件由插件自动导入，但脚本里取组件类型必须显式 import，
// 否则 `typeof OverlayCanvas` 在 vue-tsc 下是未定义符号
import OverlayCanvas from './OverlayCanvas.vue';

/** 调试模式：由外壳根据 ?debug=1 传入。关时零开销。20260922-chenweihua */
/** 只读预览：禁投放/右键/选中变换；仍保留滚轮缩放与视口裁剪。20260922-chenweihua（P1-T27-01） */
/** 20261216-chenweihua：编辑器侧也接了这个 prop —— 本页被自己锁定或被他人占用时呈只读禁用态，
 *  否则会出现「横幅说不能编辑、画布照选照拖」的矛盾。各 handler 每次都重读 props.readonly，
 *  因此运行中翻转即生效（onMounted 里的一次性接线例外，但那两条通路内部也各自判 readonly）。 */
const props = defineProps<{
  debug?: boolean;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  /** 预览原型：短按命中节点（未拖动画布、未触发长按） */
  prototypeClick: [nodeId: string | null];
  /** 预览原型：悬停命中变化（离开为 null） */
  prototypeHover: [nodeId: string | null];
  /** 预览原型：长按命中（默认 500ms，可被事件 triggerParam 覆盖） */
  prototypeLongPress: [nodeId: string];
  /** 预览双击节点。20260923-chenweihua */
  prototypeDoubleClick: [nodeId: string];
  /** 预览右键节点。20260923-chenweihua */
  prototypeContextMenu: [nodeId: string];
  /** 预览表单 focus/blur/change/input。20260923-chenweihua */
  prototypeForm: [nodeId: string, trigger: 'focus' | 'blur' | 'change' | 'input'];
}>();

defineOptions({ name: 'StudioCanvasDom' });

const document = useDocumentStore();
const viewport = useViewportStore();
const selection = useSelectionStore();
const prefs = usePrefsStore();
const transient = useTransientStore();
const tool = useToolStore();
const ui = useUiStore();
const guidesStore = useGuidesStore();
const contextMenu = useContextMenu();
const vectorEdit = useVectorEditStore();
const cropsEdit = useCropsEditStore();

const viewportEl = ref<HTMLElement | null>(null);
const overlayRef = ref<InstanceType<typeof OverlayCanvas> | null>(null);

/** 画布逻辑尺寸。没有文档时给默认尺寸，避免 world 层塌成 0×0 */
const canvasSize = computed(() => ({
  width: document.doc?.width ?? 0,
  height: document.doc?.height ?? 0
}));

/** 世界层变换。先平移后缩放，与 coords.ts 的推导保持一致。拖动时不走这里，直接写 DOM。 */
const worldStyle = computed(() => {
  const view = viewport.view;
  return {
    width: `${canvasSize.value.width}px`,
    height: `${canvasSize.value.height}px`,
    transform: worldTransform(view),
    transformOrigin: '0 0'
  };
});

const worldEl = ref<HTMLElement | null>(null);

/** 与 worldStyle 同一条字符串，拖动时直接写到节点上，避免 Vue 重绘整页。20260921-chenweihua */
function worldTransform(view: { x: number; y: number; zoom: number }): string {
  return `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.zoom})`;
}

let panPaintRaf = 0;
let wheelCommitTimer = 0;

function paintWorldTransform() {
  const el = worldEl.value;
  if (!el) return;
  el.style.transform = worldTransform(viewport.peek());
}

/** 一帧最多改一次 transform、重画一次网格。间距层只跟着平移，不在拖动画布时重画路径。 */
function schedulePanPaint() {
  if (panPaintRaf) return;
  panPaintRaf = requestAnimationFrame(() => {
    panPaintRaf = 0;
    paintWorldTransform();
    syncSnapFollow();
    overlayRef.value?.requestDraw();
  });
}

function clearPanPaint() {
  if (!panPaintRaf) return;
  cancelAnimationFrame(panPaintRaf);
  panPaintRaf = 0;
}

/** 滚轮平移没有松手事件，停一小会儿再把视图交回 Vue。 */
function scheduleWheelCommit() {
  viewportEl.value?.classList.add('is-panning');
  setHoverMove(false);
  if (wheelCommitTimer) window.clearTimeout(wheelCommitTimer);
  wheelCommitTimer = window.setTimeout(() => {
    wheelCommitTimer = 0;
    if (panning) return;
    clearPanPaint();
    paintWorldTransform();
    viewport.commitPreview();
    requestSnapDraw();
    viewportEl.value?.classList.remove('is-panning');
    if (!spaceDown) setHoverMove(true);
  }, 80);
}

/** 锁定/隐藏继承表；随 version 失效。P1-T26-04。20260922-chenweihua */
const inheritById = computed(() => {
  void document.version;
  return buildInheritMap(canvasDisplayComponents.value);
});

/** 预览数据求值根（readonly 路径专用）。20260923-chenweihua */
function buildPreviewDataRoots() {
  return buildDataRoots({
    dataSources: document.doc?.dataSources ?? [],
    variables: [...(document.doc?.variables ?? []), ...(document.currentPage?.variables ?? [])],
    editor: false
  });
}

/**
 * 画布显示源：编辑器 = displayComponents；预览只读再叠列表展开。
 * 只算一次，供继承表与裁剪共用。20260923-chenweihua
 */
const canvasDisplayComponents = computed(() => {
  void document.version;
  const base = document.displayComponents;
  const responsive = props.readonly ? expandRepeatsForPreview(base, buildPreviewDataRoots()) : base;
  return filterContainerQueryNodes(responsive);
});

// 投放

useCanvasDropTarget({
  canvas: viewportEl,
  getView: () => viewport.peek(),
  enabled: () => !props.readonly,
  onDrop: (materialKey, world) => {
    // 预览只读：不接投放（高并发读路径零写）
    if (props.readonly) return;
    const node = createPlacedNode(materialKey, world, canvasSize.value, 'topLeft');
    if (!node) return;
    // 超出单页素材组件上限时 store 整批拒绝：没加进去就不能选中，否则选中的是文档里不存在的节点
    if (!document.addComponent(node)) return;
    selection.select(node.id);
  },
  // 模板面板投放：与素材同落点口径（左上角 + 钳画布）；钳后跟视口。20260923-chenweihua
  onTemplateDrop: (payload, world) => {
    if (props.readonly) return;
    const nodes = placeTemplateAtWorld(payload.source, payload.id, world, canvasSize.value);
    if (!nodes || nodes.length === 0) return;
    if (!document.addComponents(nodes, templateInsertLabel(payload.source))) return;
    selection.set(nodes.map(n => n.id));
    const box = nodesBounds(nodes.filter(n => n.type !== 'connector'));
    if (box) viewport.ensureWorldRectVisible(box);
  }
});

// 选中与变换

/** 提交几何。三个变换事件共用，见 DomNode.vue 的说明 */
function onTransformEnd(
  node: ComponentSchema,
  data: { left: number; top: number; width: number; height: number; angle: number }
) {
  if (props.readonly) return;
  const rect = clampToCanvas(
    { left: data.left, top: data.top, width: data.width, height: data.height },
    canvasSize.value
  );
  // 纯缩放不记；有位移优先记 move，否则记旋转差。20260924-chenweihua（D2.30）
  const dx = rect.left - node.left;
  const dy = rect.top - node.top;
  const dAngle = data.angle - (node.rotate ?? 0);
  if (dx !== 0 || dy !== 0) rememberMove(dx, dy);
  else if (dAngle !== 0) rememberRotate(dAngle);
  document.commitGeometry(node.id, { ...rect, rotate: data.angle });
}

function onSelect(id: string, additive: boolean, ctrlDeepReverse = false) {
  if (props.readonly) return;
  // 点画布时收起右栏输入焦点，否则 Delete 被 isTypingTarget 吞掉（表格格尤其明显）
  // 20260919-chenweihua
  const active = window.document.activeElement;
  if (active instanceof HTMLElement && active.closest('.studio-panel')) {
    active.blur();
  }

  // Ctrl/Cmd：深度选择反向 → 选父级（文档 11 §7.1 2.16）。20260923-chenweihua
  let targetId = id;
  if (ctrlDeepReverse && !additive) {
    const node = document.findComponent(id);
    targetId = planCtrlSelectTarget(id, node?.parentId);
  }

  // 虚子进选区：属性写入该路径 override（M10 二期 / P2-T32-01）。拖拽仍禁用。
  // 20260923-chenweihua
  const ids = document.expandToGroups([targetId]);

  // 按下已在选中集内的对象（未按 Shift）时，保持多选不变 ——
  // 这是批量拖动的关键：框选了好几个对象后，按下其中任意一个拖动，
  // 其余对象必须跟着动。若这里每次都 selection.set 重置成单个，
  // 多选会在 mousedown 的瞬间被打散，批量移动永远只能移动一个。
  if (!additive && ids.some(member => selection.isSelected(member))) return;

  if (additive) selection.set([...new Set([...selection.selectedIds, ...ids])]);
  else selection.set(ids);
}

function onEnterPathEdit(id: string) {
  if (props.readonly) return;
  // 互斥：路径编辑与图片裁剪只能有一个会话在跑
  if (cropsEdit.nodeId) cropsEdit.exit();
  selection.set([id]);
  vectorEdit.enter(id);
}

/** 双击图片进入裁剪（D3-3.18）。与路径编辑互斥；选中目标便于直观看到裁剪对象。 */
function onEnterCropEdit(id: string, sourceIndex: number) {
  if (props.readonly) return;
  if (vectorEdit.nodeId) vectorEdit.exit();
  selection.set([id]);
  cropsEdit.enter(id, sourceIndex);
}

// 批量移动（多选后拖动任一成员，其余跟随）

const batchDrag = useBatchDrag({
  getSelectedIds: () => [...selection.selectedIds],
  getNode: id => document.componentById.get(id) ?? null,
  // 刚体平移：选中容器的子孙节点在世界层是平铺的兄弟元素、坐标是绝对值，
  // 且只有自动布局子树会随父回流 —— 不显式带上就会出现「容器走了、内容留在原地」。
  // 20261216-chenweihua
  getCarriedIds: ids => collectDescendantIds(document.orderedComponents, ids),
  commitMany: entries => document.commitGeometries(entries, true),
  // 流内换位子项不改 zIndex：否则 layoutOrder 未写入前会污染流序（文档 07 §2.4）
  bringToFront: id => {
    const node = document.componentById.get(id);
    if (node && isFlowChildOfAutoLayout(node)) return;
    document.bringToFront(id);
  },
  tryAlternateCommit: ({ node, members, payload }) => {
    // 流内成组换位 / Alt 拖出布局：reorderSession 只在「整批都是同一自动布局的流内子节点」时建立
    if (reorderSession && reorderSession.draggingIds.includes(node.id)) {
      return tryCommitLayoutGesture(node, members, payload);
    }
    // 自由节点 Alt = 拖动复制（P1-T26-01）：副本落终位、原件不动
    if (snapSuppress && tryCommitAltDuplicate(node, members, payload)) return true;
    // Alt 的语义是「强制脱离布局」，其余档位一律不给吸进布局的反馈（与拖帧预览同一口径）；
    // 流内子节点这时退回普通移动提交，由 commitGeometries 判定是否转 absolute。
    if (snapSuppress) return false;
    // 拖入别的自动布局（命中判据与预览同一口径：整块盒落进容器）
    return tryCommitLayoutGesture(node, members, payload);
  }
});

/** 换位会话缓存：起手建一次，拖帧只算插槽，禁止每帧全页扫描 */
let reorderSession: {
  parentId: string;
  siblings: LayoutSibling[];
  layout: AutoLayout;
  parentBox: { left: number; top: number; width: number; height: number };
  /** 同父流内被拖 id（含多选） */
  draggingIds: string[];
} | null = null;

/** 拖入候选：起手扫一次自动布局容器，拖帧只做包围盒命中 */
let dropCandidates: { id: string; left: number; top: number; width: number; height: number; zIndex: number }[] | null =
  null;

function isFlowChildOfAutoLayout(node: ComponentSchema): boolean {
  if (!node.parentId || node.absolute) return false;
  const parent = document.componentById.get(node.parentId);
  return canReorderInParent(parent);
}

/** 自动布局父容器下的流内兄弟（世界坐标快照） */
function layoutSiblings(parentId: string, ignoreAbsolute: boolean): LayoutSibling[] {
  const inherit = inheritById.value;
  return document.orderedComponents
    .filter(n => {
      if (n.parentId !== parentId || inheritOf(inherit, n.id).effectiveHidden) return false;
      if (ignoreAbsolute && n.absolute) return false;
      return true;
    })
    .map(n => ({
      id: n.id,
      left: n.left,
      top: n.top,
      width: n.width,
      height: n.height,
      layoutOrder: n.layoutOrder ?? 0,
      zIndex: n.zIndex
    }));
}

/**
 * 换位会话 / 拖入候选的起手缓存。
 *
 * 移动反馈按 Figma 的口径分三档，单选与多选走的是同一套判据（差别只在整块盒的大小）：
 *   ① 整批都是同一个自动布局的流内子节点，且整块盒仍在父级里 → 成组换位（蓝线）；
 *   ② 整批成员都能脱离当前父级（根节点 / absolute / 自动布局的流内子节点），
 *      且整块盒完整落进别的自动布局容器 → 并入该容器（高亮框）；
 *   ③ 都不成立 → 没有任何布局反馈，松手按最后一帧落库（整组刚体平移）。
 * 档位①以前只放行「单选且无子孙」，多选同父兄弟既不画蓝线也不换位，和单选行为不一致；
 * 现在放开的前提是 reflow 已能让「被布局搬走的容器」把自由子孙一起带走（见 applyLayoutPatches）。
 * 20261216-chenweihua
 */
function beginReorderSession(node: ComponentSchema) {
  reorderSession = null;
  // 选中项 + 其子孙：候选容器要排掉这一整块（子孙不能和自己的祖先互换父级）
  const selected = selection.selectedIds.includes(node.id) ? [...selection.selectedIds] : [node.id];
  beginDropCandidates(selected);

  if (!node.parentId || node.absolute) return;
  const parent = document.componentById.get(node.parentId);
  if (!parent?.autoLayout || !canReorderInParent(parent)) return;

  // 成组换位要求整批成员都是这个布局的流内子节点：掺进根节点或别的父级就说不清「换位」是什么，
  // 退回档位③的刚体平移。成员取 transient.members，和松手时 tryCommitLayoutGesture 校验的同一批。
  const batchIds = transient.members.length > 0 ? transient.members.map(member => member.id) : selected;
  const draggingIds: string[] = [];
  for (const id of batchIds) {
    const item = document.componentById.get(id);
    if (!item || item.parentId !== parent.id || item.absolute || item.hidden) {
      draggingIds.length = 0;
      break;
    }
    draggingIds.push(id);
  }
  if (draggingIds.length === 0 || !draggingIds.includes(node.id)) return;

  reorderSession = {
    parentId: parent.id,
    siblings: layoutSiblings(parent.id, parent.autoLayout.ignoreAbsolute),
    layout: parent.autoLayout,
    parentBox: {
      left: parent.left,
      top: parent.top,
      width: parent.width,
      height: parent.height
    },
    draggingIds
  };
}

/** 起手收集可拖入的自动布局容器（排除被拖集合与其子孙） */
function beginDropCandidates(excludeIds: string | string[]) {
  const exclude = new Set(typeof excludeIds === 'string' ? [excludeIds] : excludeIds);
  const nodes = document.orderedComponents;
  const parentOf = new Map<string, string | null>();
  for (const n of nodes) parentOf.set(n.id, n.parentId);
  const out: NonNullable<typeof dropCandidates> = [];
  const inherit = inheritById.value;
  for (const n of nodes) {
    if (exclude.has(n.id) || inheritOf(inherit, n.id).effectiveHidden || !isAutoLayoutActive(n.autoLayout)) continue;
    let walk = n.parentId;
    let intoSelf = false;
    while (walk) {
      if (exclude.has(walk)) {
        intoSelf = true;
        break;
      }
      walk = parentOf.get(walk) ?? null;
    }
    if (intoSelf) continue;
    out.push({
      id: n.id,
      left: n.left,
      top: n.top,
      width: n.width,
      height: n.height,
      zIndex: n.zIndex
    });
  }
  dropCandidates = out;
}

/** 简单盒子（世界坐标），布局手势的判定单位 */
type DragBox = { left: number; top: number; width: number; height: number };

/**
 * 整块盒 = 本批成员（含主对象）按同一位移平移后的并集，单选时退化成主对象的盒子。
 * Figma 把多选当成一个整体判定（"Drag one or more child objects and drop it into ..."），
 * 换位、拖入、落库都看这一块，所以预览与松手必须用同一个盒子，否则会出现
 * 「画了蓝线但松手不换位」这类说不清的歧义。
 * 拖拽期不写 store：成员宽高取 store 的当前值（移动手势不改尺寸），
 * 位置取 transient.members 起点 + 主对象累计位移，与 useBatchDrag 写 DOM 用的是同一个位移。
 * 20261216-chenweihua
 */
function dragBounds(payload: DragPayload): DragBox {
  const start = transient.primaryStart;
  const members = transient.members;
  if (!start || members.length <= 1) {
    return { left: payload.left, top: payload.top, width: payload.width, height: payload.height };
  }
  const dx = payload.left - start.left;
  const dy = payload.top - start.top;
  let left = payload.left;
  let top = payload.top;
  let right = payload.left + payload.width;
  let bottom = payload.top + payload.height;
  for (const member of members) {
    const node = document.componentById.get(member.id);
    if (!node) continue;
    const x = member.startLeft + dx;
    const y = member.startTop + dy;
    if (x < left) left = x;
    if (y < top) top = y;
    if (x + node.width > right) right = x + node.width;
    if (y + node.height > bottom) bottom = y + node.height;
  }
  return { left, top, width: right - left, height: bottom - top };
}

/** 整块盒中心：Figma 用它判断「还压不在这个 frame 上」 */
function boxCenter(box: DragBox): { x: number; y: number } {
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/**
 * 拖拽中的布局反馈，档位见 beginReorderSession 的注释。
 * Alt = 强制脱离（对应 Figma 按住 Space 绕过自动收养），按住时不给任何「吸进布局」的反馈。
 * 20261216-chenweihua
 */
function updateLayoutInsertPreview(node: ComponentSchema, payload: DragPayload) {
  const block = dragBounds(payload);
  const center = boxCenter(block);
  const session = reorderSession && reorderSession.draggingIds.includes(node.id) ? reorderSession : null;

  // ① 同组成组换位：中心离开父级就不再画。
  // computeLayoutInsert 的越界兜底会返回 0 / n，于是父级边缘钉着一条永远落不进去的假插槽线。
  if (session && node.parentId === session.parentId && !snapSuppress && !isOutsideParent(center, session.parentBox)) {
    const { insertAt, line } = computeLayoutInsert(
      session.siblings,
      session.draggingIds,
      center,
      session.layout,
      session.parentBox
    );
    let dirty = transient.setLayoutInsert(line, insertAt, session.parentId);
    if (transient.setLayoutDropTarget(null)) dirty = true;
    if (dirty) overlayRef.value?.requestDraw();
    return;
  }

  // ② 并入别的自动布局：整块盒完整落进容器才算命中（比容器大就不收养）
  const targetId = snapSuppress ? null : hitDropCandidate(block);
  let rest = transient.setLayoutDropTarget(targetId);
  if (transient.setLayoutInsert(null, null, null)) rest = true;
  if (rest) overlayRef.value?.requestDraw();
}

/**
 * 拖入候选：被拖对象**整只落进**容器才算命中（多个候选取 z 最高，起手已排除自身、子孙与祖先）。
 * 只看中心点会把「大画框压住容器一角」也判成拖入 —— 画框大、移动小，中心点始终留在容器里，
 * 高亮框就像钉在按下处不跟手；松手更会把整个画框吸进自动布局重新发牌，表现为拖完跳一大截。
 * 20261216-chenweihua
 */
function hitDropCandidate(box: { left: number; top: number; width: number; height: number }): string | null {
  if (!dropCandidates || dropCandidates.length === 0) return null;
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  let bestId: string | null = null;
  let bestZ = -Infinity;
  for (const n of dropCandidates) {
    if (box.left < n.left || box.top < n.top || right > n.left + n.width || bottom > n.top + n.height) {
      continue;
    }
    if (n.zIndex >= bestZ) {
      bestZ = n.zIndex;
      bestId = n.id;
    }
  }
  return bestId;
}

/**
 * 自由节点 Alt 松手：原位保留，终位落副本并选中副本（P1-T26-01）。
 * 20260922-chenweihua
 */
function tryCommitAltDuplicate(node: ComponentSchema, members: DragMember[], payload: DragPayload): boolean {
  const start = transient.primaryStart;
  if (!start) return false;
  const dx = payload.left - start.left;
  const dy = payload.top - start.top;
  const sources: ComponentSchema[] = [];
  for (const member of members) {
    const item = document.componentById.get(member.id);
    if (!item || item.locked) continue;
    sources.push(item);
  }
  const clones = planAltDragDuplicates(
    sources,
    members,
    node.id,
    {
      left: payload.left,
      top: payload.top,
      width: payload.width,
      height: payload.height,
      angle: payload.angle
    },
    dx,
    dy
  );
  if (!clones || clones.length === 0) return false;
  dropCandidates = null;
  // 超限时 store 整批拒绝：返回 false，让调用方退回普通移动提交（原件照常落位）
  if (!document.addComponents(clones, '拖动复制')) return false;
  selection.set(clones.map(item => item.id));
  return true;
}

/**
 * 松手：换位 / Alt 拖出 / 拖入布局；同槽只 markStruct 吸回 DOM。
 * 判据与 updateLayoutInsertPreview 同一口径（都以整块盒为准），预览画成什么样就落库成什么样。
 * 20260918-chenweihua / 20260919 多选 / 20261216 Figma 口径
 */
function tryCommitLayoutGesture(node: ComponentSchema, members: DragMember[], payload: DragPayload): boolean {
  const block = dragBounds(payload);
  const center = boxCenter(block);
  const primaryGeometry = {
    left: payload.left,
    top: payload.top,
    width: payload.width,
    height: payload.height,
    rotate: payload.angle
  };
  const delta = {
    dx: payload.left - (transient.primaryStart?.left ?? payload.left),
    dy: payload.top - (transient.primaryStart?.top ?? payload.top)
  };

  // Alt + 整块中心离开父级 → 拖出为 absolute（仍留在原父级里，等价 Figma 的 layoutPositioning=ABSOLUTE）；
  // 中心还在父级里则按「没拖出去」处理，吸回槽位
  if (snapSuppress && reorderSession && reorderSession.draggingIds.includes(node.id)) {
    const outside = isOutsideParent(center, reorderSession.parentBox);
    const ids = [...reorderSession.draggingIds];
    reorderSession = null;
    dropCandidates = null;
    if (outside) {
      const entries = ids.map(id => {
        if (id === node.id) return { id, geometry: primaryGeometry };
        const m = members.find(x => x.id === id);
        const item = document.componentById.get(id);
        return {
          id,
          geometry: {
            left: (m?.startLeft ?? item?.left ?? 0) + delta.dx,
            top: (m?.startTop ?? item?.top ?? 0) + delta.dy,
            width: item?.width ?? primaryGeometry.width,
            height: item?.height ?? primaryGeometry.height,
            rotate: item?.rotate ?? 0
          }
        };
      });
      return document.escapeAutoLayout(entries);
    }
    document.markStruct();
    return true;
  }

  // 拖入候选要在会话缓存清掉之前算，其余分支都用这一个结果
  const dropId = hitDropCandidate(block);
  const session = reorderSession;
  reorderSession = null;
  dropCandidates = null;

  // ① 同父换位（单选或多选块）：蓝线画在哪就落在哪，优先级高于并入，保证所见即所得。
  // 批次成员必须全部在 draggingIds 内，否则退回自由移动。
  const insertAt = transient.layoutInsertAt;
  const parentId = transient.layoutParentId;
  if (
    insertAt !== null &&
    parentId &&
    session &&
    node.parentId === parentId &&
    session.draggingIds.includes(node.id) &&
    members.every(m => session.draggingIds.includes(m.id))
  ) {
    const orders = layoutOrdersAfterInsertMany(session.siblings, session.draggingIds, insertAt);
    let changed = false;
    for (const [id, order] of Object.entries(orders)) {
      const item = document.componentById.get(id);
      if (item && (item.layoutOrder ?? 0) !== order) {
        changed = true;
        break;
      }
    }
    if (changed) document.applyLayoutOrders(orders);
    // 同槽：位置由布局重算，只需重绘把 DOM 吸回原槽位
    else document.markStruct();
    return true;
  }

  // ② 并入别的自动布局：整块盒完整落进容器才算命中（起手已排除自身、子孙与祖先）
  if (dropId) {
    const parent = document.componentById.get(dropId);
    if (parent?.autoLayout && canReorderInParent(parent)) {
      // 批次里同时选了祖先和子孙时只并顶层那几个：子孙的 parentId 仍指向祖先，自然跟着进去，
      // 一起换父反而会把这层嵌套抹平
      const batch = members.map(m => m.id);
      const nested = new Set(collectDescendantIds(document.orderedComponents, batch));
      const joinIds = batch.filter(id => !nested.has(id));
      const siblings = layoutSiblings(dropId, parent.autoLayout.ignoreAbsolute);
      const { insertAt: at } = computeLayoutInsert(siblings, joinIds, center, parent.autoLayout, {
        left: parent.left,
        top: parent.top,
        width: parent.width,
        height: parent.height
      });
      return document.joinAutoLayout(joinIds, dropId, at);
    }
  }

  // ③ 没有任何布局语义：交给调用方按最后一帧落库（整组刚体平移）
  return false;
}

// 吸附（参考线 / 等间距 / 网格，见文档 09）

/** Alt 临时关闭吸附；拖/缩过程中可强制移出 */
let snapSuppress = false;

function onSnapModifierKey(event: KeyboardEvent) {
  if (props.readonly) return;
  if (event.key !== 'Alt') return;
  const next = event.type === 'keydown';
  if (next === snapSuppress) return;
  snapSuppress = next;
  overlayRef.value?.requestDraw();
}

function clearSnapSuppress() {
  snapSuppress = false;
}

const snap = useSnapEngine({
  getView: () => viewport.peek(),
  getPrefs: () => ({
    // Alt 按住 = 临时关吸附（文档 11 P1-T26-02），可强制移出参考线
    guideEnabled: prefs.prefs.snapToGuide && !snapSuppress,
    gridEnabled: prefs.prefs.snapToGrid && !snapSuppress,
    gridSize: prefs.prefs.gridSize
  }),
  getPageRect: () => ({
    left: 0,
    top: 0,
    width: canvasSize.value.width,
    height: canvasSize.value.height
  }),
  // 标线和间距画在单独的一层，不重画网格。页面参考线高亮只在命中集合变化时重画。20260921-chenweihua
  onInvalidate: () => {
    requestSnapDraw();
    const hits = pageGuideHitKey(snap.frame.lines);
    if (hits === lastPageGuideHits) return;
    lastPageGuideHits = hits;
    overlayRef.value?.requestDraw();
  }
});

const snapEl = ref<HTMLCanvasElement | null>(null);
let snapCss: ContainerSize | null = null;
let snapCtx: CanvasRenderingContext2D | null = null;
let snapRaf = 0;
let snapPalette: OverlayPalette | null = null;
let lastPageGuideHits = '';
/** 拖/缩会话进行中只画这一帧的吸附缝；松开后改画选中对象的同距。20260921-chenweihua */
let snapSession = false;
/**
 * 键盘微移会话：标记单独存放，不被 version→refreshSelectionGaps 洗成选中同距。
 * 与 snapSession 同级；换选区或起手拖/缩时结束。20260922-chenweihua
 */
let nudgeSession = false;
let nudgeGaps: GapMark[] = [];
/** 选中时的同距标记。普通数组，不进响应式，避免每次重算都触发组件更新。 */
let selectionGaps: GapMark[] = [];
/** 间距层上次绘制时的视图。平移中用它算位移，避免每帧重画标签。20260922-chenweihua */
let snapDrawnAt: { x: number; y: number; zoom: number } | null = null;

/** 平移只移动间距层。缩放会改变线的屏幕位置，不能靠平移凑合。 */
function syncSnapFollow() {
  const canvas = snapEl.value;
  const drawn = snapDrawnAt;
  if (!canvas || !drawn) return;
  const view = viewport.peek();
  if (view.zoom !== drawn.zoom) return;
  const dx = view.x - drawn.x;
  const dy = view.y - drawn.y;
  canvas.style.transform = dx === 0 && dy === 0 ? '' : `translate3d(${dx}px, ${dy}px, 0)`;
}

function pageGuideHitKey(lines: { participants: string[] }[]): string {
  if (lines.length === 0 || guidesStore.pageGuides.length === 0) return '';
  const ids = pageGuideIdSetOf();
  const hits: string[] = [];
  for (const line of lines) {
    for (const id of line.participants) {
      if (ids.has(id)) hits.push(id);
    }
  }
  if (hits.length === 0) return '';
  hits.sort();
  return hits.join(',');
}

/**
 * 页面参考线 id 集合按数组引用缓存：拖拽帧里 onInvalidate 每帧都要用它比对命中，
 * 原先每帧 new Set + map 一遍。参考线列表不常变，引用没变就直接复用。20261215
 */
let pageGuideIdsSrc: readonly { id: string }[] | null = null;
let pageGuideIdsCache = new Set<string>();

function pageGuideIdSetOf(): Set<string> {
  const src = guidesStore.pageGuides;
  if (src !== pageGuideIdsSrc) {
    pageGuideIdsSrc = src;
    pageGuideIdsCache = new Set(src.map(guide => guide.id));
  }
  return pageGuideIdsCache;
}

function requestSnapDraw() {
  // 预览无 snap 层，跳过 rAF 开销。20260923-chenweihua
  if (props.readonly) return;
  if (snapRaf) return;
  snapRaf = requestAnimationFrame(() => {
    snapRaf = 0;
    drawSnapLayer();
  });
}

function readSnapPalette(el: HTMLElement): OverlayPalette {
  if (snapPalette) return snapPalette;
  const style = getComputedStyle(el);
  const pick = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  snapPalette = {
    guide: pick('--st-guide', '#f24822'),
    pageGuide: pick('--st-page-guide', '#0d99ff'),
    gap: pick('--st-gap-mark', '#f24822'),
    marquee: pick('--st-accent', '#0d99ff'),
    marqueeFill: pick('--st-accent-weak', 'rgba(13, 153, 255, 0.12)'),
    grid: pick('--st-grid', '#e8e8e8')
  };
  return snapPalette;
}

/** 只清这一层并画对齐线、间距。网格留在底下那张画布上，拖动时不重画。 */
function drawSnapLayer() {
  const canvas = snapEl.value;
  const size = snapCss;
  if (!canvas || !size || size.width <= 0 || size.height <= 0) return;
  const dpr = window.devicePixelRatio || 1;
  const nextW = Math.round(size.width * dpr);
  const nextH = Math.round(size.height * dpr);
  if (canvas.width !== nextW || canvas.height !== nextH) {
    canvas.width = nextW;
    canvas.height = nextH;
    snapCtx = null;
  }
  if (!snapCtx) snapCtx = canvas.getContext('2d');
  if (!snapCtx) return;
  canvas.style.transform = '';
  const view = viewport.peek();
  snapDrawnAt = { x: view.x, y: view.y, zoom: view.zoom };
  snapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  snapCtx.clearRect(0, 0, size.width, size.height);
  const target = { ctx: snapCtx, size, view, palette: readSnapPalette(canvas) };
  drawGuides(target, snap.frame.lines);
  let gaps = selectionGaps;
  if (snapSession) gaps = snap.frame.gaps;
  else if (nudgeSession) gaps = nudgeGaps;
  drawGaps(target, gaps);
  // 调试：全量吸附候选包围盒（紫虚线）。20260922-chenweihua
  if (props.debug) {
    const candidates = snap.getDebugCandidates();
    debugSnapCandidateCount.value = candidates.length;
    drawDebugSnapCandidates(target, candidates);
  } else if (debugSnapCandidateCount.value !== 0) {
    debugSnapCandidateCount.value = 0;
  }
}

watch(
  () => prefs.resolvedTheme,
  () => {
    snapPalette = null;
  }
);

/**
 * Alt 悬停量测（文档 16 ①）。
 * 忙态：节点拖拽 / 参考线拖动 / 画笔绘制 —— 这些场景 Alt 另有语义。
 */
// 画笔状态须早于 measure：isBusy 闭包会读到它
let drawing: { kind: 'pen' | 'connector'; pts: Point[] } | null = null;
/** 创建类工具拖拽定尺寸预览（D3.13/3.14）。20260924-chenweihua */
let dragCreate: { origin: Point; current: Point } | null = null;
const laserPts: Point[] = [];
let laserTimer: number | null = null;

/**
 * 点命中网格（右键 / 橡皮 / 框选起手 / Alt 量测共用）。
 * 声明靠前：measure 闭包要捕获同一份绑定；重建在 version watch。
 * 20260918-chenweihua
 */
let hitSpatial: SpatialIndex = buildSpatialIndex([]);
/** 裁剪专用索引：与 canvasDisplayComponents 同源，勿复用 hit（hit 会跳过 selectBlocked）。20260924-chenweihua */
let cullSpatial: SpatialIndex = buildSpatialIndex([]);
/** 调试：非空格子缓存，随 rebuildHitSpatial 刷新 */
let spatialDebugCells: SpatialDebugCell[] = [];
/** 调试 HUD：格子数（响应式，因 cells 数组本身非 ref） */
const debugSpatialCellCount = ref(0);
/** 调试：吸附候选数（HUD）；候选几何只在 snap 层即时读取 */
const debugSnapCandidateCount = ref(0);
let hitById = new Map<string, HitNodeBox>();
let hitZOrder = new Map<string, number>();

const measure = useMeasureHover({
  getViewportEl: () => viewportEl.value,
  getView: () => viewport.peek(),
  getNodes: () => {
    const inherit = inheritById.value;
    return document.orderedComponents
      .filter(n => !inheritOf(inherit, n.id).effectiveHidden)
      .map(n => ({ id: n.id, left: n.left, top: n.top, width: n.width, height: n.height }));
  },
  getSharedSpatial: () => ({
    index: hitSpatial,
    byId: hitById,
    zOrder: hitZOrder
  }),
  getSelectedIds: () => [...selection.selectedIds],
  getPageRect: () => ({
    left: 0,
    top: 0,
    width: canvasSize.value.width,
    height: canvasSize.value.height
  }),
  isBusy: () =>
    props.readonly || transient.isDragging || guidesStore.transient !== null || drawing !== null || dragCreate !== null,
  isEnabled: () => !props.readonly,
  onInvalidate: () => overlayRef.value?.requestDraw()
});

/** 连线、画笔、直线的宽高是整段笔画的外框，会横跨中间的便签，不能当间距邻居。20260921-chenweihua */
const SPACING_SKIP = new Set(['connector', 'pen', 'line']);

function componentBox(node: ComponentSchema): NodeBox {
  return { id: node.id, left: node.left, top: node.top, width: node.width, height: node.height, groupId: node.groupId };
}

/** 静态候选池：effectiveHidden 不参与对齐，被拖对象自身也不能当成参照 */
function staticPool(own: Set<string>): NodeBox[] {
  const inherit = inheritById.value;
  return document.orderedComponents
    .filter(node => !inheritOf(inherit, node.id).effectiveHidden && !own.has(node.id))
    .map(componentBox);
}

/**
 * 间距候选：去掉 effectiveHidden 与笔画外框。
 * 选中/被拖的留在池里——索引因此与选区无关，改选区不必重建；查询时按 id 排除。
 * 20260922-chenweihua
 */
function spacingPool(): NodeBox[] {
  const inherit = inheritById.value;
  return document.orderedComponents
    .filter(node => !inheritOf(inherit, node.id).effectiveHidden && !SPACING_SKIP.has(node.type))
    .map(componentBox);
}

/**
 * 选中且不在拖/缩时：邻距 + 同距 + 画布四边距 + 近乎等高宽。
 * 网格吸附与参考线互斥，开网格时不画。改选区或文档结构时重算一次，不进拖动帧。
 * 20260922-chenweihua
 */
function refreshSelectionGaps() {
  if (snapSession || prefs.prefs.snapToGrid || selection.selectedIds.length === 0) {
    selectionGaps = [];
    if (!snapSession && !nudgeSession) snap.frame.lines = [];
    clearStaticGapCache();
    return;
  }
  // 微移会话中只更新选中辅助缓存，不动对齐线；松开选区后再画这份。20260922-chenweihua
  if (!nudgeSession) snap.frame.lines = [];
  const own = new Set(selection.selectedIds);
  const inherit = inheritById.value;
  const selected: { left: number; top: number; width: number; height: number; groupId?: string | null }[] = [];
  for (const node of document.orderedComponents) {
    if (own.has(node.id) && !inheritOf(inherit, node.id).effectiveHidden) {
      selected.push({
        left: node.left,
        top: node.top,
        width: node.width,
        height: node.height,
        groupId: node.groupId
      });
    }
  }
  const box = unionRects(selected);
  if (!box) {
    selectionGaps = [];
    if (!nudgeSession) clearStaticGapCache();
    return;
  }
  const pool = spacingPool();
  const page = {
    left: 0,
    top: 0,
    width: canvasSize.value.width,
    height: canvasSize.value.height
  };
  const zoom = viewport.peek().zoom || 1;
  selectionGaps = composeAssistMarks({
    // 池是整页候选，与选区无关；改选区只换排除集，命中缓存不再重建索引。20260922-chenweihua
    index: spacingIndexOf(pool, own),
    box,
    pool,
    excludeIds: own,
    groupId: sharedSelectionGroup(selected),
    page,
    sizeThreshold: SIZE_MATCH_THRESHOLD_SCREEN / zoom
  });
  if (!nudgeSession) clearStaticGapCache();
}

/** 选区成员同属一个编组才记下，与拖动间距一致。20260922-chenweihua */
function sharedSelectionGroup(nodes: { groupId?: string | null }[]): string | null {
  let found: string | null | undefined;
  for (const node of nodes) {
    const next = node.groupId || null;
    if (found === undefined) found = next;
    else if (found !== next) return null;
  }
  return found ?? null;
}

/** 结束键盘微移标记会话，回到选中同距。20260922-chenweihua */
function endNudgeSession() {
  if (!nudgeSession) return;
  nudgeSession = false;
  nudgeGaps = [];
  snap.frame.lines = [];
  clearStaticGapCache();
}

/**
 * 键盘微移后的对齐线与间距。写入微移槽，不进 selectionGaps，避免被 version watch 洗掉。
 * 20260922-chenweihua
 */
function paintNudgeMarks(lines: GuideLine[], gaps: GapMark[]) {
  if (snapSession) return;
  nudgeSession = true;
  snap.frame.lines = lines;
  nudgeGaps = gaps;
  clearStaticGapCache();
  requestSnapDraw();
}

defineExpose({ paintNudgeMarks, getWorldEl: () => worldEl.value });

/**
 * 大文档上改选区会把 own 集挪进/挪出候选池，索引必然冷重建（500 节点约 16–24ms）。
 * 这个开销卡在 Vue 的 pre-flush 里，浏览器得等它算完才画得出新选区，手感是「点了才亮」。
 * 因此上一次真的建过且明显贵时，把刷新推到下一个宏任务：先让这一帧把选区画出来，
 * 间距标记晚一帧补上。小文档（上次建索引 < 8ms）完全走同步，行为不变。
 * 20260922-chenweihua / 20261006 把「一次都没建过」也归入延后：
 * 首次选中的冷建在 2000 节点上要 400ms 量级，同步做完这一下点击就卡住；
 * 空池建索引耗时为 0，延后一帧无代价。空闲预热（见下）跑赢了就直接命中缓存，压根不进这条路。
 */
const DEFER_BUILD_MS = 8;
let pendingRefresh: ReturnType<typeof setTimeout> | null = null;

function cancelPendingRefresh(): void {
  if (pendingRefresh === null) return;
  clearTimeout(pendingRefresh);
  pendingRefresh = null;
}

function scheduleSelectionRefresh(): void {
  cancelPendingRefresh();
  const lastBuild = lastSpacingBuildMs();
  if (lastBuild > 0 && lastBuild <= DEFER_BUILD_MS) {
    refreshSelectionGaps();
    requestSnapDraw();
    return;
  }
  pendingRefresh = setTimeout(() => {
    pendingRefresh = null;
    refreshSelectionGaps();
    requestSnapDraw();
  }, 0);
}

watch(
  () => [selection.selectedIds.join('\n'), document.version, prefs.prefs.snapToGrid] as const,
  (now, prev) => {
    if (snapSession) return;
    const selChanged = !prev || now[0] !== prev[0];
    const gridChanged = !prev || now[2] !== prev[2];
    if (selChanged || gridChanged) endNudgeSession();
    scheduleSelectionRefresh();
  },
  { immediate: true }
);

// 缩放、适应画布会改视图。间距层在屏幕上，不重画就会和组件错位。平移过程走 syncSnapFollow。20260922-chenweihua
watch(
  () => {
    const view = viewport.view;
    return `${view.x}|${view.y}|${view.zoom}`;
  },
  () => {
    requestSnapDraw();
  }
);

/**
 * 缩放停稳后重算一次选中辅助标记。
 *
 * 「近乎等高宽」的判定阈值按屏幕像素给（SIZE_MATCH_THRESHOLD_SCREEN / zoom，见 constants.ts），
 * 缩放改了阈值，标记集合就得重算 —— 以前靠视口提交抬 document.version 顺带刷新，
 * 现在视口不再标脏，这条得自己补。滚轮缩放一帧一个 zoom，所以等停稳再算，不停在每帧上；
 * 平移不改阈值，走上面的 requestSnapDraw 跟着重画即可。20261006-chenweihua
 */
const ZOOM_MARK_SETTLE_MS = 80;
let zoomMarkTimer = 0;

watch(
  () => viewport.view.zoom,
  () => {
    if (zoomMarkTimer) window.clearTimeout(zoomMarkTimer);
    zoomMarkTimer = window.setTimeout(() => {
      zoomMarkTimer = 0;
      scheduleSelectionRefresh();
    }, ZOOM_MARK_SETTLE_MS);
  }
);

/** 多选拖拽：用 transient 里的成员起始快照建会话 */
function beginDragSession() {
  snapSession = true;
  cancelPendingRefresh();
  endNudgeSession();
  selectionGaps = [];
  const ids = transient.members.map(member => member.id);
  const own = new Set(ids);
  const boxes: NodeBox[] = [];
  for (const member of transient.members) {
    const item = document.componentById.get(member.id);
    if (item) {
      boxes.push({
        id: member.id,
        left: member.startLeft,
        top: member.startTop,
        width: item.width,
        // 高度必须带上：缺了盒子变成一条线，垂直方向对不上邻居，间距和同间距都不会画。20260921-chenweihua
        height: item.height,
        groupId: item.groupId
      });
    }
  }
  snap.begin({
    ids,
    boxes,
    pool: staticPool(own),
    spacingPool: spacingPool(),
    viewSize: viewport.size,
    // 起手快照：吸附只读这份，不读标尺；标尺只负责拖出线
    pageGuides: snapshotPageGuidesForSnap(),
    layoutGridCandidates: snapshotLayoutGridCandidatesForSnap()
  });
  requestSnapDraw();
}

/** 单选缩放：只有这一个对象在动；盒子用起手整数化后的值 */
function beginResizeSession(node: ComponentSchema, box: Rect) {
  snapSession = true;
  cancelPendingRefresh();
  endNudgeSession();
  selectionGaps = [];
  snap.begin({
    ids: [node.id],
    boxes: [{ id: node.id, left: box.left, top: box.top, width: box.width, height: box.height, groupId: node.groupId }],
    pool: staticPool(new Set([node.id])),
    spacingPool: spacingPool(),
    viewSize: viewport.size,
    pageGuides: snapshotPageGuidesForSnap(),
    layoutGridCandidates: snapshotLayoutGridCandidatesForSnap()
  });
  requestSnapDraw();
}

/** 拖/缩起手：可见且已开吸附时拷参考线进会话（拖出线会联动打开吸附） */
function snapshotPageGuidesForSnap(): Guide[] {
  if (!prefs.prefs.guidesVisible || !prefs.prefs.snapToGuide) return [];
  return [...guidesStore.pageGuides];
}

/**
 * 布局/基线网格吸附候选。像素网格开启时 resolveSnap 独占。
 * 起手建一次，拖中只读；跳过 effectiveHidden。
 * 开关：layoutGridsVisible + snapToLayoutGrid（独立于 snapToGuide）。20260923-chenweihua
 */
function snapshotLayoutGridCandidatesForSnap() {
  if (!prefs.prefs.layoutGridsVisible || !prefs.prefs.snapToLayoutGrid || prefs.prefs.snapToGrid) return [];
  const inherit = inheritById.value;
  const hosts = [];
  for (const n of document.orderedComponents) {
    if (inheritOf(inherit, n.id).effectiveHidden) continue;
    if (!hostHasVisibleGrids(n)) continue;
    hosts.push(n);
  }
  return collectPageLayoutGridCandidates(hosts);
}

/** 覆盖层画布局/基线网格（色带→格线；池化 + 视口 cull + effectiveHidden）。20260923-chenweihua */
const layoutGridDrawBuf: GridBandLine[] = [];
const layoutGridFillBuf: GridBandFill[] = [];
/**
 * 上一次收集时的输入签名（优化清单 B4 / P0-3）。
 *
 * 覆盖层每帧整块重画，而网格/安全区每次都要遍历整棵节点树做 inherit + 视口相交判断。
 * 网格与安全区默认开启，于是「鼠标扫过、框选、拖拽」这些每帧动作都在重复算一份
 * 完全相同的缓冲。这里把「文档 version + 视口矩形 + 画布尺寸 + 开关」做成签名，
 * 没变就跳过收集直接复用上一帧的缓冲数组（绘制仍每帧做，画布本身每帧会被清空）。
 */
let layoutGridCacheKey = '';
let safeAreaCacheKey = '';

function overlayDataKey(target: PaintTarget): string {
  const view = viewport.peek();
  const zoom = view.zoom || 1;
  const rect = viewportWorldRect(view, target.size);
  // 只保留 3 位小数：亚像素抖动不该引起重收集，但仍能识别真实的视口移动
  return `${document.version}|${target.size.width}x${target.size.height}|${zoom.toFixed(3)}|${rect.left.toFixed(3)},${rect.top.toFixed(3)},${rect.width.toFixed(3)},${rect.height.toFixed(3)}`;
}

function paintLayoutGrids(target: PaintTarget) {
  if (!prefs.prefs.layoutGridsVisible) return;
  const key = overlayDataKey(target);
  if (key !== layoutGridCacheKey) {
    layoutGridCacheKey = key;
    beginBandCollect();
    layoutGridDrawBuf.length = 0;
    layoutGridFillBuf.length = 0;
    const inherit = inheritById.value;
    const viewRect = viewportWorldRect(viewport.peek(), target.size);
    for (const n of document.orderedComponents) {
      if (layoutGridDrawBuf.length >= MAX_BANDS_PAGE && layoutGridFillBuf.length >= MAX_FILLS_PAGE) break;
      if (inheritOf(inherit, n.id).effectiveHidden) continue;
      if (!hostHasVisibleGrids(n)) continue;
      if (!hostIntersectsView(n, viewRect)) continue;
      if (layoutGridFillBuf.length < MAX_FILLS_PAGE) {
        collectLayoutGridFills(n, layoutGridFillBuf, MAX_FILLS_PAGE - layoutGridFillBuf.length);
      }
      if (layoutGridDrawBuf.length < MAX_BANDS_PAGE) {
        collectLayoutGridLines(n, layoutGridDrawBuf, MAX_BANDS_PAGE - layoutGridDrawBuf.length);
        collectBaselineLines(n, layoutGridDrawBuf, MAX_BANDS_PAGE - layoutGridDrawBuf.length);
      }
    }
  }
  drawLayoutGridFills(target, layoutGridFillBuf);
  drawLayoutGridBands(target, layoutGridDrawBuf);
}

/** 设备安全区参考线缓冲。20260923-chenweihua（P2-T34-02） */
const safeAreaDrawBuf: SafeAreaGuideLine[] = [];

/**
 * 设备安全区：effectiveHidden + 视口 cull，与布局网格同口径。
 * 20260923-chenweihua（P2-T34-02）
 */
function paintSafeAreaGuides(target: PaintTarget) {
  if (!prefs.prefs.safeAreaGuidesVisible) return;
  const key = overlayDataKey(target);
  if (key !== safeAreaCacheKey) {
    safeAreaCacheKey = key;
    beginSafeAreaCollect();
    safeAreaDrawBuf.length = 0;
    const inherit = inheritById.value;
    const viewRect = viewportWorldRect(viewport.peek(), target.size);
    collectSafeAreaGuideLines(
      document.orderedComponents,
      safeAreaDrawBuf,
      SAFE_AREA_LINE_CAP,
      node => inheritOf(inherit, node.id).effectiveHidden || !hostIntersectsView(node, viewRect)
    );
  }
  drawSafeAreaGuides(target, safeAreaDrawBuf, safeAreaGuideColor());
}

function onNodeDragStart(node: ComponentSchema) {
  if (props.readonly) return;
  moveAxisLock = null;
  // 新手势不许继承上一手势残留的待算帧。20261214-chenweihua
  if (dragFrameRaf) {
    cancelAnimationFrame(dragFrameRaf);
    dragFrameRaf = 0;
  }
  pendingDragFrame = null;
  batchDrag.onDragStart(node);
  beginReorderSession(node);
  beginDragSession();
  // 新手势不许继承上一手势残留的实时盒子（面板会读它）。20261215
  transient.setDragPreview(null);
}

/**
 * 移动帧：Shift → 钉轴约束 → 吸附 → 量化。
 * 钉轴在手势内保持，松开 Shift 清锁（「改为自由」）。20260924-chenweihua（D2.23）
 */
let moveAxisLock: MoveAxis | null = null;

/**
 * pointermove 合批（优化清单 B3 / P0-3）。
 *
 * es-drager 的 mousemove 监听没有任何节流（见 node_modules/es-drager/lib/index.es.js
 * 的 Z()：直接 addEventListener("mousemove", handler)），120Hz 指针就是每秒 120 次
 * 「钉轴 + 吸附 + 量化」。吸附是 O(候选池) 的重活，同一帧算两遍没有意义。
 *
 * 合批安全性：es-drager 每次移动都用「起手快照 + 指针位移」**绝对**重算 dragData.left/top
 * （不是累加），所以我们上一帧叠加的吸附修正量会被下一次移动覆盖，不会累积成双倍偏移。
 * payload 是同一个活对象，攒到帧末再算就等于用最后一次指针位置算一次。
 *
 * 松手前必须冲刷（onNodeDragEnd 里调 flushDragFrame）：否则最后一次 pointermove
 * 停在未吸附的位置，最终提交会差一帧。
 */
let dragFrameRaf = 0;
let pendingDragFrame: { node: ComponentSchema; payload: DragPayload } | null = null;

function flushDragFrame(): void {
  const pending = pendingDragFrame;
  pendingDragFrame = null;
  if (!pending) return;
  applyDragFrame(pending.node, pending.payload);
}

function onNodeDrag(node: ComponentSchema, payload: DragPayload) {
  if (props.readonly) return;
  pendingDragFrame = { node, payload };
  if (dragFrameRaf) return;
  dragFrameRaf = requestAnimationFrame(() => {
    dragFrameRaf = 0;
    flushDragFrame();
  });
}

function applyDragFrame(node: ComponentSchema, payload: DragPayload) {
  const start = transient.primaryStart;
  if (start) {
    let dx = payload.left - start.left;
    let dy = payload.top - start.top;
    moveAxisLock = resolveMoveAxisLock(moveAxisLock, dx, dy, isShiftPressed());
    if (moveAxisLock) {
      const locked = constrainMoveDelta(dx, dy, moveAxisLock);
      dx = locked.dx;
      dy = locked.dy;
      payload.left = start.left + dx;
      payload.top = start.top + dy;
    }
    // 修正量直接叠加到 payload：它是 es-drager 内部 dragData 的活引用，
    // 改它既改变了本帧渲染，也会带进 drag-end 的最终提交值（见文件头约束 6）
    const adjust = snap.move({ dx, dy });
    payload.left += adjust.dx;
    payload.top += adjust.dy;
    // es-drager 用 parseInt 画 DOM：整数化后边与参考线像素级贴齐
    const q = quantizeBoxForDom(payload);
    payload.left = q.left;
    payload.top = q.top;
    payload.width = q.width;
    payload.height = q.height;
  }
  batchDrag.onDrag(node, payload);
  updateLayoutInsertPreview(node, payload);
  // 面板实时回显：写主对象的实时盒子（值没变不写，见 transient.setDragPreview）。20261215
  transient.setDragPreview({
    id: node.id,
    left: payload.left,
    top: payload.top,
    width: payload.width,
    height: payload.height
  });
}

function onNodeDragEnd(node: ComponentSchema, payload: DragPayload) {
  if (props.readonly) return;
  // 松手：还没到点的那一帧必须同步补上，否则最终位置停在未吸附、未量化的中间态。20261214-chenweihua
  if (dragFrameRaf) {
    cancelAnimationFrame(dragFrameRaf);
    dragFrameRaf = 0;
  }
  flushDragFrame();
  moveAxisLock = null;
  // 不再重复算一次吸附：drag-end 的 payload 就是最后一次 drag 里被改过的那个对象，
  // 已经带上了修正量，再算一遍会变成双倍偏移
  snap.end();
  snapSession = false;
  refreshSelectionGaps();
  batchDrag.onDragEnd(node, payload);
  // 实时盒子到此为止：松手后一律回显 store 里的最终值（endBatch 已清，这里兜底）。20261215
  transient.setDragPreview(null);
  reorderSession = null;
  dropCandidates = null;
  overlayRef.value?.requestDraw();
}

// 缩放吸附（es-drager 完全不做 resize 对齐，必须自研）

/** resize 起手时的盒子，用来反推抓的是哪条边 */
let resizeStart: Rect | null = null;
/** Scale 工具下手势：强制等比 + 松手写内容缩放。20260924-chenweihua（D2.21） */
let resizeContentScale = false;

function onNodeResizeStart(node: ComponentSchema, payload: DragPayload) {
  if (props.readonly) return;
  // 起手先整数化并写回 payload，锚定边在整个 resize 手势中稳定
  const q = quantizeBoxForDom(payload);
  payload.left = q.left;
  payload.top = q.top;
  payload.width = q.width;
  payload.height = q.height;
  resizeStart = { left: q.left, top: q.top, width: q.width, height: q.height };
  resizeContentScale = tool.tool === 'scale';
  transient.setDragPreview(null);
  beginResizeSession(node, resizeStart);
}

function onNodeResize(node: ComponentSchema, payload: DragPayload) {
  if (props.readonly) return;
  if (!resizeStart) return;
  const current: Rect = { left: payload.left, top: payload.top, width: payload.width, height: payload.height };
  const side = inferResizeSide(resizeStart, current);
  if (!side) return;
  // 起手比例：等比手势要把盒子拉回这个比例。20260922-chenweihua
  const startRatio = resizeStart.width > 0 && resizeStart.height > 0 ? resizeStart.width / resizeStart.height : 0;
  // 等比来源：任一成立才允许动次轴，判据必须是「显式意图」，不能从尺寸反推。
  //   ① resizeContentScale —— Scale 工具，Figma 语义，任何手柄都整体缩放；
  //   ② node.aspectLock    —— 用户显式锁定宽高比（与 es-drager 的 equalProportion 同源）；
  //   ③ Shift 临时等比     —— 读全局修饰键快照。
  // 20261216-chenweihua：③原先写的是「吸附前比例是否落在起手比例 ±2% 内」的反推启发式，
  // 这是「拖一条边、其他边也跟着动」的直接原因，错在三点：
  //   · 边手柄天然只改一轴，比例必然偏离；偏离量在容差内（等价于拖动幅度 ≤ 该边的 2%，
  //     126 宽即 ≤2.5px）就被误判成等比手势，于是按锁死的比例反算出次轴尺寸、且次轴以起手盒
  //     中心对称铺开 —— 上下（或左右）两条边一起外移，松手后这个错误尺寸还被写进 store，
  //     用户看到的是「我只是调宽，高度也变了」，多次微调累积得更多；
  //   · 幅度越过容差判据又骤然翻转，次轴尺寸在「按比例」与「原值」之间来回弹；
  //   · 角手柄沿对角线方向拖（Δw/w ≈ Δh/h）同样命中，没按 Shift 也被锁死比例。
  // 锚定本身不需要我们兜：es-drager 八个手柄的锚定是对的（lib/index.es.js 的 Qe()，
  // 按 side 只把中心推 delta/2 ⇒ 对边不动；仅 equalProportion 成立时才顺带推另一轴），
  // 所以这里只需在手势成立时补一刀，用按键事实判定即可，不必猜尺寸。
  const keepAspect = resizeContentScale || Boolean(node.aspectLock) || isShiftPressed();

  const decision = snap.resize(side, current);
  payload.left += decision.dLeft;
  payload.top += decision.dTop;
  payload.width += decision.dWidth;
  payload.height += decision.dHeight;
  // 只取整被拖边，锚定边锁在 resizeStart，避免误判 side
  const q = quantizeResizeForDom(payload, side, resizeStart);
  payload.left = q.left;
  payload.top = q.top;
  payload.width = q.width;
  payload.height = q.height;
  // 吸附/取整可能打破等比；锁定或 Shift 临时等比时按起手比拉回
  if (keepAspect && startRatio > 0) {
    const locked = applyAspectLockAfterResize(
      { left: payload.left, top: payload.top, width: payload.width, height: payload.height },
      resizeStart,
      side,
      startRatio
    );
    payload.left = locked.left;
    payload.top = locked.top;
    payload.width = locked.width;
    payload.height = locked.height;
  }
  // 越界只能在松手时由整盒 clampToCanvas 兜，那会把锚定边一起拽走（拖右边超界 → left 被改）。
  // 这里先按「逐边钳位」把被拖的边贴回画布，锚定边保持不动；于是手势里就贴边停住，
  // 松手提交时盒子已完全在画布内，clampToCanvas 退化成空操作，不再出现「松手瞬间对边跳一下」。
  // 20261216-chenweihua
  const inside = clampResizeToCanvas(payload, canvasSize.value);
  payload.left = inside.left;
  payload.top = inside.top;
  payload.width = inside.width;
  payload.height = inside.height;
  // 面板实时回显：缩放手势同样只写主对象。20261215
  transient.setDragPreview({
    id: node.id,
    left: payload.left,
    top: payload.top,
    width: payload.width,
    height: payload.height
  });
}

function onNodeResizeEnd(node: ComponentSchema, payload: DragPayload) {
  if (props.readonly) return;
  snap.end();
  snapSession = false;
  // 先收掉实时盒子：下面无论走 Scale 提交还是 onTransformEnd，都在同一 tick 内写回 store，
  // 面板不会看到中间态。20261215
  transient.setDragPreview(null);
  const start = resizeStart;
  const doContentScale = resizeContentScale;
  resizeStart = null;
  resizeContentScale = false;
  refreshSelectionGaps();
  if (doContentScale && start) {
    // Scale：几何 + 字号/圆角/描边一次提交。20260924-chenweihua（D2.21）
    // 用逐边钳位而非 clampToCanvas：Scale 也是「拖哪个角就只动那个角」，对边要锚住。
    // 20261216-chenweihua
    const rect = clampResizeToCanvas(payload, canvasSize.value);
    const factor = scaleFactorFromBoxes(start, rect);
    document.commitScaledGeometry(node.id, { ...rect, rotate: payload.angle }, factor);
    return;
  }
  onTransformEnd(node, payload);
}

// 框选

function rebuildHitSpatial() {
  // orderedComponents 已按 z 排好且 computed 有缓存；跳过 effectiveHidden / selectBlocked
  // 进容器后只索引子孙，隔离外层命中（P1-T26-03）。P1-T26-04 继承态。20260922-chenweihua
  const ordered = document.orderedComponents;
  const depthTop = selection.depthTop;
  const parentOf = depthTop ? buildParentMap(ordered) : null;
  const inherit = inheritById.value;
  hitById = new Map();
  hitZOrder = new Map();
  const boxes: HitNodeBox[] = [];
  let order = 0;
  for (const node of ordered) {
    const st = inheritOf(inherit, node.id);
    if (st.effectiveHidden || st.selectBlocked) continue;
    if (parentOf && !isHitAllowedInDepth(node.id, depthTop, parentOf)) continue;
    hitById.set(node.id, node);
    hitZOrder.set(node.id, order);
    boxes.push(node);
    order += 1;
  }
  hitSpatial = buildSpatialIndex(boxes);
  if (props.debug) {
    spatialDebugCells = hitSpatial.debugCells();
    debugSpatialCellCount.value = spatialDebugCells.length;
  } else {
    spatialDebugCells = [];
    debugSpatialCellCount.value = 0;
  }
}

/**
 * 裁剪索引：显示源全量 AABB，供大文档视口粗筛。20260924-chenweihua（P2-T38-01）
 *
 * 几何门控：只在「节点集合或几何真的变了」时才重建索引。
 *
 * 为什么需要门控：裁剪索引按 boxRect 只取 left/top/width/height 建格
 * （见 core/geometry.ts 的 boxRect），与 locked / hidden / style / props 全无关系。
 * 而 version 会在改颜色、改锁定、改文案时一并推进，于是这些纯外观动作
 * 也在重建一张完全相同的索引 —— 1 万节点实测重建 1.30ms，白跑。
 *
 * 门控判据用「几何全等比较」而非指纹求和：
 *   - 求和型指纹（id 长度 + 四个几何值累加）会漏判「两个节点互换位置」——
 *     校验时实测两个不同布局算出同一个指纹 40457528。互换位置在多选拖拽
 *     调层级、剪切粘贴换位时都会发生，一旦漏判索引就与实际几何不符，
 *     表现为拖拽吸附到错误位置。所以求和型指纹不可用。
 *   - 字符串键（`id:l,t,w,h` 拼接）实测 2.33ms，比重建索引本身还慢，是负优化。
 *   - 逐字段比对实测 0.146ms，是重建耗时的 1/9，且零分配、零碰撞。
 *
 * 覆盖面：id（节点替换）+ 四个几何值（移动缩放）。少比任何一项都会漏判。
 * 刻意不比 node 引用：改 style 会换引用但几何未变，仍会误判为变化。
 * 20261006-chenweihua
 */
let cullSpatialNodes: readonly ComponentSchema[] = [];

function sameCullGeometry(a: readonly ComponentSchema[], b: readonly ComponentSchema[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.id !== y.id || x.left !== y.left || x.top !== y.top || x.width !== y.width || x.height !== y.height) {
      return false;
    }
  }
  return true;
}

function rebuildCullSpatial() {
  const nodes = canvasDisplayComponents.value;
  if (sameCullGeometry(cullSpatialNodes, nodes)) return;
  cullSpatialNodes = nodes;
  cullSpatial = buildSpatialIndex(nodes);
}

function hitNodeAt(world: Point, skipLocked: boolean): ComponentSchema | null {
  const id = hitTopIdAt(hitSpatial, world, {
    byId: hitById,
    zOrder: hitZOrder,
    skipLocked
  });
  if (!id) return null;
  // hitById 存的就是 ComponentSchema，勿再走 findComponent
  return (hitById.get(id) as ComponentSchema | undefined) ?? null;
}

/** 供框选做命中测试：世界坐标是否落在某个可见节点上（用 AABB，旋转对象走包围盒） */
function hitTest(world: Point): boolean {
  return hitNodeAt(world, false) !== null;
}

/** 框选候选：effectiveHidden / selectBlocked 不参与；深度内只框子孙。P1-T26-04。20260922-chenweihua */
function marqueeNodes(): NodeBox[] {
  const depthTop = selection.depthTop;
  const ordered = document.orderedComponents;
  const parentOf = depthTop ? buildParentMap(ordered) : null;
  const inherit = inheritById.value;
  return ordered
    .filter(node => {
      const st = inheritOf(inherit, node.id);
      if (st.effectiveHidden || st.selectBlocked) return false;
      if (parentOf && !isHitAllowedInDepth(node.id, depthTop, parentOf)) return false;
      return true;
    })
    .map(node => ({ id: node.id, left: node.left, top: node.top, width: node.width, height: node.height }));
}

const marquee = useMarquee({
  viewport: () => viewportEl.value,
  getView: () => viewport.peek(),
  getNodes: marqueeNodes,
  hitTest,
  onCommit: (ids, additive) => {
    if (props.readonly) return;
    // 空框选不改动选中集：Shift 加选途中松手不该把已有选中清掉
    if (ids.length === 0) return;
    if (additive) selection.set([...new Set([...selection.selectedIds, ...ids])]);
    else selection.set(ids);
  }
});

/** 框选命中集合。用 Set 做 O(1) 查询，节点数多时逐节点 includes 会退化成 O(n²) */
const marqueeHits = computed(() => new Set(marquee.hits.value));

// L4 视口裁剪 + 分批装载（文档 11 §7.17 D19.2/19.3/19.4/19.14）

/**
 * 视口世界矩形：由屏幕 view（偏移+缩放）与视口 size 反推，含缓冲带。
 * 依赖 view 而非 peek：拖拽/平移中不重算，停手 commit 后才跟着新视口走，
 * 与「拖动中直接写 DOM transform」的既有性能设计保持一致。
 */
const viewportWorldRectCulled = computed(() => viewportWorldRect(viewport.view, viewport.size));

/**
 * 保活集合：交互中的节点必须留在渲染树里，视口裁剪不能裁掉它们。
 * 覆盖：选中集、批量拖拽成员（主节点+跟随成员）、矢量路径编辑节点、框选命中。
 */
const culledKeepIds = computed(() => {
  const keep = new Set(selection.selectedIds);
  if (transient.primaryId) keep.add(transient.primaryId);
  for (const member of transient.members) keep.add(member.id);
  if (vectorEdit.nodeId) keep.add(vectorEdit.nodeId);
  if (cropsEdit.nodeId) keep.add(cropsEdit.nodeId);
  for (const id of marquee.hits.value) keep.add(id);
  return keep;
});

/** 裁剪后的可见节点：hidden 过滤 → 视口内（含缓冲）∪ 保活集，保持 zIndex 顺序 */
const visibleNodes = computed(() => {
  const inherit = inheritById.value;
  const base = canvasDisplayComponents.value;
  return cullVisibleNodes(
    base,
    viewportWorldRectCulled.value,
    culledKeepIds.value,
    canvasSize.value,
    node => !inheritOf(inherit, node.id).effectiveHidden,
    { index: cullSpatial }
  );
});

/**
 * 分批装载：一次挂载 DOM 过多会让首帧卡死。超过预算后每帧放行一批，直到全部可见节点到齐。
 * 预算只增不减：平移/缩放把可见集变小后无需回退（多出的预算不产生多余渲染，
 * 反而避免「缩小 → 缩放回来」时又是逐帧加载的闪烁）。
 */
const RENDER_BATCH_SIZE = 300;
const renderBatchCount = ref(RENDER_BATCH_SIZE);
let renderBatchRaf = 0;

function pumpRenderBatch() {
  if (renderBatchRaf) return;
  renderBatchRaf = requestAnimationFrame(() => {
    renderBatchRaf = 0;
    const total = visibleNodes.value.length;
    if (total <= renderBatchCount.value) return;
    renderBatchCount.value = Math.min(renderBatchCount.value + RENDER_BATCH_SIZE, total);
    pumpRenderBatch();
  });
}

function stopRenderBatch() {
  if (renderBatchRaf) cancelAnimationFrame(renderBatchRaf);
  renderBatchRaf = 0;
}

watch(
  () => visibleNodes.value.length,
  () => {
    if (visibleNodes.value.length > renderBatchCount.value) pumpRenderBatch();
  }
);

/** 真正交给 v-for 的节点：裁剪结果再按批次截断（保活节点不计入批次，永远渲染）。 */
const renderNodes = computed(() => {
  const nodes = visibleNodes.value;
  if (nodes.length <= renderBatchCount.value) return nodes;
  const keep = culledKeepIds.value;
  if (keep.size === 0) return nodes.slice(0, renderBatchCount.value);
  return nodes.filter((node, index) => keep.has(node.id) || index < renderBatchCount.value);
});

// 节点级失效信号（优化清单 B1 / P0-2）

/**
 * DomNode 的缓存槽（表格帧 / 进度视图 / 遮罩几何…）以 `revision` 为键。
 * 原先传的是 document.version：任何一次编辑都会让**所有可见节点**的缓存同时失效，
 * 改一个节点等于把整页节点的 frame 重算一遍。
 *
 * 这里改成「节点自身引用 + 节点自身字段签名」：
 *   - 用 WeakMap 按节点对象记账，不占 id 命名空间，节点被替换后旧槽自然回收；
 *   - 判据是该节点自有字段的浅层逐字段比对（数字/字符串直接比，对象比引用）。
 *     这与本仓的写入约定吻合：props / style / overrides / cells 都是「整对象替换」写入
 *     （见 setNodeProps / setNodeStyle / collab apply 的 MERGE_FIELDS 分支），
 *     所以字段引用变化即可判定节点变了；只有「就地改嵌套对象内部字段」是盲区，
 *     全仓目前没有这种写法（store 的写入 helper 全部先展开再赋值）。
 *   - 组件库 / Token / 文本样式整表变化不属于任何单节点，由 store 的 libraryVersion
 *     整体作废（与改造前同口径），避免实例节点读到过期 token。
 */
interface NodeRevisionSlot {
  rev: number;
  keys: string[];
  values: unknown[];
}

let nodeRevisionSlots = new WeakMap<ComponentSchema, NodeRevisionSlot>();
let nodeRevisionSeq = 0;
let nodeRevisionLibrary = -1;

function nodeRevisionFor(node: ComponentSchema): number {
  if (nodeRevisionLibrary !== document.libraryVersion) {
    nodeRevisionLibrary = document.libraryVersion;
    nodeRevisionSlots = new WeakMap();
  }
  const slot = nodeRevisionSlots.get(node);
  if (slot) {
    const record = node as unknown as Record<string, unknown>;
    let same = true;
    for (let i = 0; i < slot.keys.length; i += 1) {
      if (!Object.is(record[slot.keys[i]!], slot.values[i])) {
        same = false;
        break;
      }
    }
    // 键集合也校验：新增/删除字段（如 runs 增删）必须算变化
    if (same && Object.keys(record).length === slot.keys.length) return slot.rev;
  }
  const keys = Object.keys(node as object);
  const record = node as unknown as Record<string, unknown>;
  nodeRevisionSeq += 1;
  nodeRevisionSlots.set(node, { rev: nodeRevisionSeq, keys, values: keys.map(key => record[key]) });
  return nodeRevisionSeq;
}

// 覆盖层绘制（框选 + 参考线 + 等间距）

/**
 * 覆盖层绘制回调。必须是稳定引用（在 setup 里只定义一次），
 * 否则每次渲染都会让 OverlayCanvas 重新挂 watch。
 *
 * 顺序：网格 → 持久参考线 → 框选 → 对齐辅助线 → 间距 → 工具预览
 */
function paintOverlay(ctx: CanvasRenderingContext2D, size: ContainerSize, palette: OverlayPalette) {
  // 预览纯内容：不画网格/参考线/量测/评论等编辑辅助。20260923-chenweihua
  if (props.readonly) return;

  const target = { ctx, size, view: viewport.peek(), palette };
  drawGrid(target, prefs.prefs.gridSize, prefs.prefs.showGrid);

  // 平移中吸附、框选、量测、换位都不会变。只跟手画网格、参考线、评论和光标。20260921-chenweihua
  if (panning || viewport.isPreviewing()) {
    paintSceneMarks(target);
    return;
  }

  // 本帧吸附命中的页面参考线 id → 把该标尺线改成橙色高亮
  const pageGuideIdSet = new Set(guidesStore.pageGuides.map(g => g.id));
  const snapHitIds = new Set<string>();
  for (const line of snap.frame.lines) {
    for (const id of line.participants) {
      if (pageGuideIdSet.has(id)) snapHitIds.add(id);
    }
  }

  if (prefs.prefs.guidesVisible) {
    const selected = new Set(guidesStore.selectedIds);
    const tr = guidesStore.transient;
    // 普通拖动隐藏原线防双影；Alt 复制时保留原线
    const hideId = tr?.id && !tr.copying ? tr.id : null;
    const drawList = guidesStore.pageGuides
      .filter(g => g.id !== hideId)
      .map(g => ({
        id: g.id,
        axis: g.axis,
        position: g.position,
        selected: selected.has(g.id),
        color: g.color
      }));
    const transientDraw = tr ? { axis: tr.axis, position: tr.position } : null;
    drawPageGuides(target, { guides: drawList, transient: transientDraw, snapHitIds });
  }

  // 容器布局网格 / 基线网格（在参考线之上、框选之下）。20260923-chenweihua
  paintLayoutGrids(target);
  // 设备安全区（命中预设的画板）。20260923-chenweihua（P2-T34-02）
  paintSafeAreaGuides(target);

  drawMarquee(target, marquee.rect.value);
  // 对齐线和间距在 studio-snap 上画，这里不重画网格。20260921-chenweihua
  drawGaps(target, measure.frame.gaps);
  // 自动布局换位蓝线（文档 19 / P8-06）
  drawLayoutInsert(target, transient.layoutInsert);
  // 拖入自动布局容器高亮
  if (transient.layoutDropTargetId) {
    const drop = document.componentById.get(transient.layoutDropTargetId);
    if (drop) {
      drawLayoutDropTarget(target, {
        left: drop.left,
        top: drop.top,
        width: drop.width,
        height: drop.height
      });
    }
  }
  // 工具预览与激光轨迹压在最上层：它们是最临时的反馈，不该被参考线盖住
  if (drawing) drawPolyline(target, drawing.pts, palette.marquee, 2);
  if (dragCreate) {
    const draft = planDragCreateRect(dragCreate.origin, dragCreate.current, {
      shift: isShiftPressed(),
      alt: isAltPressed()
    });
    drawMarquee(target, draft);
  }
  if (laserPts.length > 1) drawLaser(target, laserPts);
  drawCommentPins(target, document.currentPage?.comments ?? [], activeCommentId.value);
  drawPeerCursors(target, peerCursorsForDraw());

  // 调试层压最顶：空间格子 + 视口裁剪框。20260922-chenweihua
  if (props.debug) {
    const cull = viewportWorldRectCulled.value;
    drawDebugSpatialCells(target, spatialDebugCells, cull);
    drawDebugCullRect(target, cull);
  }
}

/** 平移时仍要跟着动的标记：参考线、评论钉、他人光标。 */
function paintSceneMarks(target: PaintTarget) {
  if (props.readonly) return;
  if (prefs.prefs.guidesVisible && guidesStore.pageGuides.length > 0) {
    drawPageGuides(target, {
      guides: guidesStore.pageGuides.map(g => ({
        id: g.id,
        axis: g.axis,
        position: g.position,
        selected: guidesStore.selectedIds.includes(g.id),
        color: g.color
      })),
      transient: null
    });
  }
  paintLayoutGrids(target);
  paintSafeAreaGuides(target);
  drawCommentPins(target, document.currentPage?.comments ?? [], activeCommentId.value);
  drawPeerCursors(target, peerCursorsForDraw());
}

// 框选区域、视图变化与网格偏好都要重画覆盖层。参考线变化由 useSnapEngine 的
// onInvalidate 主动通知，不进响应式 —— 拖拽中每帧写 ref 会拖垮帧率（文档 09 §4-P1）。
watch(
  [
    () => marquee.rect.value,
    () => viewport.view,
    () => prefs.prefs.showGrid,
    () => prefs.prefs.gridSize,
    () => prefs.prefs.guidesVisible,
    () => prefs.prefs.layoutGridsVisible,
    () => prefs.prefs.safeAreaGuidesVisible,
    () => document.version,
    () => guidesStore.transient,
    () => guidesStore.selectedIds.length,
    () => activeCommentId.value,
    () => props.debug
  ],
  () => overlayRef.value?.requestDraw()
);

// 他人光标插值

/**
 * 网络上的光标约 30Hz，直接按收到的坐标画会一跳一跳。
 *
 * 20261001-chenweihua：把「最新目标点」和「当前画到哪」分开存，
 * 覆盖层每帧向目标点收敛，于是 30Hz 的输入画出来是 60fps 的连续轨迹；
 * 收敛完成的帧不再请求重绘，静止时零开销。
 */
const PEER_CURSOR_EASE = 0.4;
/** 与目标点相差不到半个像素就直接落位，避免无限逼近 */
const PEER_CURSOR_SNAP_PX = 0.5;

interface PeerCursorRender {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

const peerCursorRender = new Map<string, PeerCursorRender>();
let peerCursorRaf = 0;

/**
 * 把协作者最新位置并进渲染表。
 * 只收「已带真实坐标」且「与本机同页」的人：join 帧的 0,0 和别页光标都不该出现在本页。
 */
function syncPeerCursorTargets() {
  const pageId = document.doc?.currentPageId ?? '';
  const alive = new Set<string>();
  for (const peer of collabPeers.value) {
    if (peer.hasCursor && peer.pageId === pageId) {
      alive.add(peer.id);
      const current = peerCursorRender.get(peer.id);
      if (current) {
        current.tx = peer.x;
        current.ty = peer.y;
      } else {
        // 首次出现（或刚换页）直接落位，不要从画布别处滑过来
        peerCursorRender.set(peer.id, { x: peer.x, y: peer.y, tx: peer.x, ty: peer.y });
      }
    }
  }
  // 不在本页 / 已离开的人从渲染表里清掉，避免残影留在画布上
  for (const id of [...peerCursorRender.keys()]) {
    if (!alive.has(id)) peerCursorRender.delete(id);
  }
}

/** 一帧插值：向目标收敛，还在动就继续排帧 */
function stepPeerCursor() {
  peerCursorRaf = 0;
  let moving = false;
  for (const item of peerCursorRender.values()) {
    const dx = item.tx - item.x;
    const dy = item.ty - item.y;
    if (Math.abs(dx) < PEER_CURSOR_SNAP_PX && Math.abs(dy) < PEER_CURSOR_SNAP_PX) {
      // 已经贴到目标点：直接落位，不必再逼近，也不产生新的排帧
      item.x = item.tx;
      item.y = item.ty;
    } else {
      item.x += dx * PEER_CURSOR_EASE;
      item.y += dy * PEER_CURSOR_EASE;
      moving = true;
    }
  }
  overlayRef.value?.requestDraw();
  if (moving) peerCursorRaf = requestAnimationFrame(stepPeerCursor);
}

/** 协作者状态或当前页变了：刷新目标点、立刻重绘，再按需启动插值 */
function pumpPeerCursor() {
  syncPeerCursorTargets();
  // 无论是否有光标要动都要重绘：名单里有人离开时得把残留的光标擦掉
  overlayRef.value?.requestDraw();
  if (peerCursorRender.size === 0 || peerCursorRaf) return;
  peerCursorRaf = requestAnimationFrame(stepPeerCursor);
}

/** 交给绘制层的插值后光标：只有同页、拿到过真实坐标的人 */
function peerCursorsForDraw(): { x: number; y: number; color: string; name: string }[] {
  const out: { x: number; y: number; color: string; name: string }[] = [];
  for (const peer of collabPeers.value) {
    const item = peerCursorRender.get(peer.id);
    // 渲染表里没有 = 不同页 / 还没收到真实坐标，跳过即可
    if (item) out.push({ x: item.x, y: item.y, color: peer.color, name: peer.name });
  }
  return out;
}

watch(() => collabPeers.value, pumpPeerCursor);
watch(() => document.doc?.currentPageId, pumpPeerCursor);

/**
 * 间距索引的空闲预热。
 *
 * 首点要冷建一份间距索引（2000 节点实测约 340ms，见 core/spacingCache.ts 头注），而它恰好落在
 * 「点一下选中」那一刻。文档结构一变它就作废（池内容进了指纹），所以在这里跟 version 一起
 * 重排一次空闲预热：提前算不改任何判定，只是把这段耗时挪出交互路径。
 * 先等文档安静：载入/换页会连着抬好几次 version，抢在中间那次预热只会拿到半份池——
 * 指纹按整池算，池一变就作废，等于白算一遍。
 * 网格吸附下没人读这份索引（标记与拖动都跳过），直接不建；拖动中 / 只读画布不抢。
 * 池进缓存前会归一到规范序（见 spacingCache.canonicalPool），
 * 因此“预热时看到的池”与“起拖时的池”只差 z 序也能命中。
 * 空闲回调不取消：它最多多算一份快照，而 idle 句柄与 setTimeout 句柄不同源，误清别的定时器更亏。
 * 20261006-chenweihua
 *
 * 20261215：取消「已有选区就不预热」的短路，并给空闲回调加了剩余时间闸门。
 * 原先那条短路恰好在最需要预热的场景跳过预热。实测（千节点压测页）：
 *   拖 A 松手 → 标记路径按 exclude={A} 走**宽松键**命中（索引里 A 的坐标是旧的，0.9ms，不重建）；
 *   紧接着改选 B → exclude 变成 {B}，A 带着新坐标回到池里，精确键/宽松键双双落空，
 *   **同步全量重建 234~298ms**，正好砸在「点一下」那一帧。
 * 预热按 exclude=null 建，会把精确键按当前整池几何登记上，之后改选任意节点都是 2ms 级命中。
 * 几何没变时预热只是重算一次 O(n) 指纹并命中，不会白烧（外观类改动不再触发重建）。
 * 空闲闸门：requestIdleCallback 的 timeout 会强行插队，一次 200ms+ 的建索引落在用户正操作时
 * 就是一次 longtask；剩余时间不足就重排，最多 SPACING_WARM_MAX_RETRIES 次。
 */
const SPACING_WARM_QUIET_MS = 400;
const SPACING_WARM_TIMEOUT_MS = 1500;
/** 空闲剩余时间低于此值就重排，不硬插一次全量建索引 */
const SPACING_WARM_MIN_IDLE_MS = 8;
const SPACING_WARM_MAX_RETRIES = 3;
let spacingWarmTimer = 0;
let spacingWarmPending = false;

function warmSpacingIndex(): void {
  spacingWarmPending = false;
  if (props.readonly || transient.isDragging) return;
  // 网格吸附下没人读这份索引：标记路径直接返回，拖动的 spacingIndex 也置空。
  // 不拦就是每次文档安静下来都白烧一次全量建索引（2000 节点 ~600ms）。20261006-chenweihua
  if (prefs.prefs.snapToGrid) return;
  spacingIndexOf(spacingPool(), null);
}

function runSpacingWarm(attempt: number): void {
  const ric = (
    globalThis as {
      requestIdleCallback?: (
        cb: (deadline: { timeRemaining: () => number }) => void,
        opts?: { timeout: number }
      ) => number;
    }
  ).requestIdleCallback;
  if (typeof ric !== 'function') {
    window.setTimeout(warmSpacingIndex, 32);
    return;
  }
  ric(
    deadline => {
      if (deadline.timeRemaining() < SPACING_WARM_MIN_IDLE_MS && attempt < SPACING_WARM_MAX_RETRIES) {
        runSpacingWarm(attempt + 1);
        return;
      }
      warmSpacingIndex();
    },
    { timeout: SPACING_WARM_TIMEOUT_MS }
  );
}

function scheduleSpacingWarm(): void {
  if (spacingWarmTimer) window.clearTimeout(spacingWarmTimer);
  spacingWarmTimer = window.setTimeout(() => {
    spacingWarmTimer = 0;
    if (spacingWarmPending) return;
    spacingWarmPending = true;
    runSpacingWarm(0);
  }, SPACING_WARM_QUIET_MS);
}

/**
 * 节点集合 / 几何变化才重建量测 / 点命中 / 裁剪空间索引（不进每帧）。
 *
 * 20261214-chenweihua（优化清单 B1 / P0-1）：原先监听 document.version，任何编辑（改颜色、
 * 改文案、方向键微移）都会**同步**重建三张全量索引 —— 2000 节点实测冷建 340~600ms。
 * 现在改监听 document.geometryVersion（store 里逐字段比对节点集合 + 位置尺寸 + 层级 + 隐藏锁定
 * + 父子关系得出），外观类改动不再触发重建。
 *
 * 仍然监听 version 的是「间距预热」：它读的是整页候选池，池内容由几何决定，但改完外观后
 * 用户很可能马上再选中，提前预热依旧划算 —— 这里不额外分叉，跟几何一起排程即可。
 */
watch(
  () => document.geometryVersion,
  () => {
    // 顺序要新：measure.rebuildIndex() 只是把量测层绑定到命中索引那份对象上，
    // 先绑后建会一直绑着上一代索引（原来靠每次 version 变化自愈，现在按几何门控就绑死了）。
    rebuildHitSpatial();
    rebuildCullSpatial();
    measure.rebuildIndex();
    scheduleSpacingWarm();
  },
  { immediate: true }
);

// 纯外观改动不进索引，但候选池可能已经不同（新增/删除了别的页不算，池只取当前页），
// 这里只重排一次空闲预热，不重建任何索引。
watch(
  () => document.version,
  () => scheduleSpacingWarm()
);

watch(
  () => props.debug,
  on => {
    if (on) {
      spatialDebugCells = hitSpatial.debugCells();
      debugSpatialCellCount.value = spatialDebugCells.length;
      overlayRef.value?.requestDraw();
      requestSnapDraw();
    } else {
      spatialDebugCells = [];
      debugSpatialCellCount.value = 0;
      debugSnapCandidateCount.value = 0;
      overlayRef.value?.requestDraw();
      requestSnapDraw();
    }
  }
);

/** 调试 HUD 数字：只在 debug 时由模板读。 */
const debugHud = computed(() => ({
  objectCount: document.currentPage?.components.length ?? 0,
  visibleCount: visibleNodes.value.length,
  renderCount: renderNodes.value.length,
  batchCap: renderBatchCount.value,
  spatialSize: hitSpatial.size,
  spatialCells: debugSpatialCellCount.value,
  snapCandidates: debugSnapCandidateCount.value,
  zoomPercent: Math.round((viewport.view.zoom || 1) * 100)
}));

// 进退容器 / 图层点选逃出时重建命中并修剪深度栈。20260922-chenweihua
watch(
  () => [selection.depthTop, selection.selectedIds] as const,
  () => {
    if (props.readonly) return;
    const parentOf = buildParentMap(document.orderedComponents);
    const pruned = pruneDepthStack(selection.depthStack, selection.selectedIds, parentOf);
    if (pruned.length !== selection.depthStack.length || pruned.some((id, i) => id !== selection.depthStack[i])) {
      selection.replaceDepth(pruned);
    }
    rebuildHitSpatial();
  }
);

// 指针与滚轮

/**
 * 20261101-chenweihua
 * 可被滚轮驱动的 overflow 取值。visible/hidden 都不算 —— 内容溢出但滚不了。
 */
const WHEEL_SCROLL_OVERFLOW = new Set(['auto', 'scroll', 'overlay']);

/**
 * 20261101-chenweihua
 * 预览态滚轮放行判定：落点向上存在「该方向可滚动」的祖先时返回 true，
 * 把滚轮交还浏览器原生滚动（大厅 .hall-content、办事通 .bst-scroll 等）。
 *
 * 只给只读态用：编辑态的滚轮恒为画布缩放/平移，不参与业务组件滚动。
 * 扫描边界是画布视口本身（它自己 overflow:hidden，永远不该被滚）。
 */
function wheelHitsScrollable(event: WheelEvent): boolean {
  const boundary = viewportEl.value;
  const target = event.target;
  if (!boundary || !(target instanceof Element) || !boundary.contains(target)) return false;
  // 主轴判断：竖直滚动看 overflow-y，横向看 overflow-x（触控板斜滑取绝对值大的一侧）
  const vertical = Math.abs(event.deltaY) >= Math.abs(event.deltaX);
  for (let node: Element | null = target; node && node !== boundary; node = node.parentElement) {
    if (node instanceof HTMLElement) {
      const overflow = getComputedStyle(node).getPropertyValue(vertical ? 'overflow-y' : 'overflow-x');
      if (WHEEL_SCROLL_OVERFLOW.has(overflow)) {
        // 先看有没有滚动余量，再放行：没有余量的层滚不动，仍归画布处理
        const rest = vertical ? node.scrollHeight - node.clientHeight : node.scrollWidth - node.clientWidth;
        if (rest > 0) return true;
      }
    }
  }
  return false;
}

/**
 * 滚轮：Ctrl/Cmd 是缩放（以光标为锚点），否则平移。
 *
 * 必须 `passive: false` 才能 preventDefault —— 浏览器的 wheel 默认 passive，
 * 不显式声明时 preventDefault 无效，页面会跟着一起滚。
 */
function handleWheel(event: WheelEvent) {
  // 预览禁止缩放/平移。20260923-chenweihua
  if (props.readonly) {
    // 20261101-chenweihua：落点在业务组件内部的可滚动层上就交给原生滚动，
    // 否则这里的 preventDefault 会把整棵列表一起锁死 —— 用户表现为「预览时不能鼠标下拉」。
    // Ctrl/⌘ 仍一律拦下：预览禁缩放，也不能让浏览器做整页缩放。
    if (event.ctrlKey || event.metaKey || !wheelHitsScrollable(event)) {
      event.preventDefault();
    }
    return;
  }
  event.preventDefault();
  const el = viewportEl.value;
  if (!el) return;
  const rect = peekViewportRect(el);
  const localX = event.clientX - rect.left;
  const localY = event.clientY - rect.top;

  if (event.ctrlKey || event.metaKey) {
    const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
    viewport.zoomTo(viewport.peek().zoom * factor, localX, localY);
    return;
  }
  const current = viewport.peek();
  viewport.preview({
    x: current.x - event.deltaX,
    y: current.y - event.deltaY,
    zoom: current.zoom
  });
  schedulePanPaint();
  scheduleWheelCommit();
}

/** 中键拖动画布平移。中键是设计工具惯例，与框选的左键不冲突 */
let panning = false;
let panStart = { x: 0, y: 0 };
/** 悬停用的 pointermove。平移期间摘掉，避免每动一下都做命中。20260921-chenweihua */
let hoverMoveOn = true;

function setHoverMove(on: boolean) {
  const el = viewportEl.value;
  if (!el || hoverMoveOn === on) return;
  hoverMoveOn = on;
  if (on) el.addEventListener('pointermove', handleViewportMove);
  else el.removeEventListener('pointermove', handleViewportMove);
}

function beginCanvasPan(clientX: number, clientY: number) {
  panning = true;
  panStart = { x: clientX, y: clientY };
  viewportEl.value?.classList.add('is-panning');
  setHoverMove(false);
  window.addEventListener('pointermove', onPanMove);
  window.addEventListener('pointerup', onPanEnd);
}

/** 预览：区分短按点击 / 长按 / 微移取消（屏幕像素阈值） */
const READONLY_CLICK_SLOP = 5;
const LONG_PRESS_DEFAULT_MS = 500;
let readonlyGesture: {
  x: number;
  y: number;
  moved: boolean;
  nodeId: string | null;
  longFired: boolean;
} | null = null;
/** 预览悬停当前节点；与 click 共用 hitNodeAt，rAF 合帧。20260923-chenweihua */
let readonlyHoverId: string | null = null;
let readonlyHoverRaf = 0;
let readonlyLongTimer: number | null = null;

function clearReadonlyLongTimer() {
  if (readonlyLongTimer != null) {
    window.clearTimeout(readonlyLongTimer);
    readonlyLongTimer = null;
  }
}

/** 节点是否配置了长按事件；并解析时长。20260923-chenweihua */
function readonlyLongPressMs(nodeId: string | null): number | null {
  if (!nodeId) return null;
  const node = document.getComponentsByIds([nodeId])[0];
  const list = node?.events;
  if (!list?.length) return null;
  let ms: number | null = null;
  for (let i = 0; i < list.length; i += 1) {
    const e = list[i]!;
    if (e.trigger !== 'longPress' || e.enabled === false) continue;
    if (typeof e.triggerParam === 'number' && Number.isFinite(e.triggerParam)) {
      ms = Math.max(0, e.triggerParam);
    } else if (ms == null) {
      ms = LONG_PRESS_DEFAULT_MS;
    }
  }
  return ms;
}

function hitReadonlyAt(clientX: number, clientY: number): string | null {
  const el = viewportEl.value;
  if (!el) return null;
  const rect = peekViewportRect(el);
  const world = clientToWorld({ x: clientX, y: clientY }, rect, viewport.view);
  return hitNodeAt(world, true)?.id ?? null;
}

function beginReadonlyPointer(event: PointerEvent) {
  const nodeId = hitReadonlyAt(event.clientX, event.clientY);
  readonlyGesture = {
    x: event.clientX,
    y: event.clientY,
    moved: false,
    nodeId,
    longFired: false
  };
  clearReadonlyLongTimer();
  const wait = readonlyLongPressMs(nodeId);
  if (nodeId && wait != null) {
    const scheduledId = nodeId;
    readonlyLongTimer = window.setTimeout(() => {
      readonlyLongTimer = null;
      const g = readonlyGesture;
      if (!g || g.moved || g.nodeId !== scheduledId) return;
      g.longFired = true;
      emit('prototypeLongPress', scheduledId);
    }, wait);
  }
  window.addEventListener('pointermove', onReadonlyMove);
  window.addEventListener('pointerup', onReadonlyUp);
}

function onReadonlyMove(event: PointerEvent) {
  const g = readonlyGesture;
  if (!g) return;
  const dx = event.clientX - g.x;
  const dy = event.clientY - g.y;
  // 超过阈值取消点击与长按（预览禁止拖平移）
  if (!g.moved && dx * dx + dy * dy >= READONLY_CLICK_SLOP * READONLY_CLICK_SLOP) {
    g.moved = true;
    clearReadonlyLongTimer();
  }
}

function onReadonlyUp(event: PointerEvent) {
  window.removeEventListener('pointermove', onReadonlyMove);
  window.removeEventListener('pointerup', onReadonlyUp);
  clearReadonlyLongTimer();
  const g = readonlyGesture;
  readonlyGesture = null;
  if (!g || g.moved || g.longFired) return;
  const el = viewportEl.value;
  if (!el) {
    emit('prototypeClick', null);
    return;
  }
  const id = hitReadonlyAt(event.clientX, event.clientY);
  emit('prototypeClick', id);
}

function emitReadonlyHover(clientX: number, clientY: number) {
  const el = viewportEl.value;
  if (!el) return;
  const rect = peekViewportRect(el);
  const world = clientToWorld({ x: clientX, y: clientY }, rect, viewport.view);
  const hit = hitNodeAt(world, true);
  const id = hit?.id ?? null;
  if (id === readonlyHoverId) return;
  readonlyHoverId = id;
  emit('prototypeHover', id);
}

function onReadonlyHoverMove(event: PointerEvent) {
  if (!props.readonly || readonlyGesture) return;
  const cx = event.clientX;
  const cy = event.clientY;
  if (readonlyHoverRaf) return;
  readonlyHoverRaf = requestAnimationFrame(() => {
    readonlyHoverRaf = 0;
    emitReadonlyHover(cx, cy);
  });
}

function onReadonlyPointerLeave() {
  if (!props.readonly) return;
  if (readonlyHoverId == null) return;
  readonlyHoverId = null;
  emit('prototypeHover', null);
}

/** 从表单事件目标向上找 data-node-id。20260923-chenweihua */
function nodeIdFromEventTarget(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest('[data-node-id]');
  if (!(el instanceof HTMLElement)) return null;
  return el.dataset.nodeId ?? null;
}

function onReadonlyFocusIn(event: FocusEvent) {
  if (!props.readonly) return;
  const id = nodeIdFromEventTarget(event.target);
  if (id) emit('prototypeForm', id, 'focus');
}

function onReadonlyFocusOut(event: FocusEvent) {
  if (!props.readonly) return;
  const id = nodeIdFromEventTarget(event.target);
  if (id) emit('prototypeForm', id, 'blur');
}

function onReadonlyChange(event: Event) {
  if (!props.readonly) return;
  const id = nodeIdFromEventTarget(event.target);
  if (id) emit('prototypeForm', id, 'change');
}

function onReadonlyInput(event: Event) {
  if (!props.readonly) return;
  const id = nodeIdFromEventTarget(event.target);
  if (id) emit('prototypeForm', id, 'input');
}

function bindReadonlyHover(on: boolean) {
  const el = viewportEl.value;
  if (!el) return;
  if (on) {
    el.addEventListener('pointermove', onReadonlyHoverMove);
    el.addEventListener('pointerleave', onReadonlyPointerLeave);
    el.addEventListener('focusin', onReadonlyFocusIn);
    el.addEventListener('focusout', onReadonlyFocusOut);
    el.addEventListener('change', onReadonlyChange);
    el.addEventListener('input', onReadonlyInput);
  } else {
    el.removeEventListener('pointermove', onReadonlyHoverMove);
    el.removeEventListener('pointerleave', onReadonlyPointerLeave);
    el.removeEventListener('focusin', onReadonlyFocusIn);
    el.removeEventListener('focusout', onReadonlyFocusOut);
    el.removeEventListener('change', onReadonlyChange);
    el.removeEventListener('input', onReadonlyInput);
    if (readonlyHoverRaf) {
      cancelAnimationFrame(readonlyHoverRaf);
      readonlyHoverRaf = 0;
    }
    readonlyHoverId = null;
  }
}

/**
 * 空格键临时平移（Figma 行为：按住空格光标变抓手，左键拖动画布）。
 * keydown 挂在 window 上，不依赖画布焦点；检测到输入类元素聚焦时让位，
 * 避免「双击编辑文本时按空格」误触发平移。
 */
let spaceDown = false;

/** 焦点是否在可编辑元素上（输入框 / 文本域 / contenteditable） */
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

function handleKeyDown(event: KeyboardEvent) {
  if (props.readonly) return;
  if (event.code !== 'Space') return;
  // 正在编辑文本时，空格是正常输入字符，不进入平移态
  if (isEditableTarget(event.target)) return;
  if (!spaceDown) {
    spaceDown = true;
    // 阻止空格滚动页面 / 激活聚焦按钮等浏览器默认行为
    event.preventDefault();
    viewportEl.value?.classList.add('is-space-pan');
    // 按下空格就停掉悬停命中，等松手再恢复。20260921-chenweihua
    setHoverMove(false);
  }
}

function handleKeyUp(event: KeyboardEvent) {
  if (props.readonly) return;
  if (event.code !== 'Space') return;
  spaceDown = false;
  viewportEl.value?.classList.remove('is-space-pan');
  if (!panning) setHoverMove(true);
}

/** 窗口失焦时清空空格态与 Alt 吸附压制，避免切走再切回时被「卡住」 */
function handleWindowBlur() {
  spaceDown = false;
  clearSnapSuppress();
  viewportEl.value?.classList.remove('is-space-pan');
  if (!panning) setHoverMove(true);
}

/**
 * 空格平移必须在捕获阶段拦截左键按下：
 * 节点上的 es-drager 绑定在子元素（冒泡阶段先于父级触发），
 * 若等模板上的 @pointerdown 冒泡到视口再处理，节点拖拽已经启动了。
 */
function onCanvasPointerDownCapture(event: PointerEvent) {
  if (props.readonly) return;
  if (event.button !== 0 || !spaceDown) return;
  event.preventDefault();
  event.stopPropagation();
  beginCanvasPan(event.clientX, event.clientY);
}

/**
 * 本次按下是否落在空白处。
 * 用来区分「点空白」与「点组件」：只有前者才在松手时清空选中，
 * 否则点一下组件就会把刚选中的对象清掉。
 */
let downOnEmpty = false;

/** 本次按下时的世界坐标。创建类工具用它决定新节点的落点 */
let downWorld: Point = { x: 0, y: 0 };

function isBackground(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target === viewportEl.value || target.classList.contains('studio-world');
}

/** 事件客户端坐标 → 画布世界坐标（所有工具行为的落点都从这里取） */
function eventWorld(event: PointerEvent): Point {
  const el = viewportEl.value;
  if (!el) return { x: 0, y: 0 };
  const rect = peekViewportRect(el);
  return clientToWorld({ x: event.clientX, y: event.clientY }, rect, viewport.peek());
}

/** 从顶层找命中：非隐藏、非锁定。橡皮点击删除用它（空间索引） */
function hitTopNode(world: Point): ComponentSchema | null {
  return hitNodeAt(world, true);
}

/**
 * 右键命中：含锁定（可解锁）、不含隐藏。空间索引 + AABB 精判。
 * 20260918-chenweihua
 */
function hitTopNodeForMenu(world: Point): ComponentSchema | null {
  return hitNodeAt(world, false);
}

/**
 * 画布右键：节点 / 空白 / 参考线 → 开菜单；拦浏览器默认菜单。
 * 20260918-chenweihua
 *
 * 20261013-chenweihua 改：预览态不再无条件 preventDefault。
 * 原先这句在 readonly 分支之前，于是预览页右键被编辑器菜单吞掉，
 * 浏览器自带的复制/粘贴/另存为/翻译全没了 —— 用户反馈「常规网页都有怎么这里没有」。
 * 现在改成先判「要不要拦」：预览态只有命中节点真配了 contextMenu 动作才拦，
 * 其余一律放行。判据见 core/interactive/contextMenuPolicy.ts（有单测）。
 */
function onContextMenu(event: MouseEvent) {
  // 预览：右键派发组件 contextMenu 事件。20260923-chenweihua
  if (props.readonly) {
    const id = hitReadonlyAt(event.clientX, event.clientY);
    const node = id ? (document.getComponentsByIds([id])[0] ?? null) : null;
    // 没配动作就别拦浏览器菜单，否则用户连复制文字都做不到
    if (!shouldSwallowContextMenu(node)) return;
    event.preventDefault();
    event.stopPropagation();
    if (id) emit('prototypeContextMenu', id);
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  const el = viewportEl.value;
  if (!el) return;
  const rect = peekViewportRect(el);
  const world = clientToWorld({ x: event.clientX, y: event.clientY }, rect, viewport.view);

  if (prefs.prefs.guidesVisible) {
    const threshold = GUIDE_HIT_SCREEN / viewport.view.zoom;
    const hitId = hitTestGuide(guidesStore.pageGuides, world, threshold);
    if (hitId) {
      guidesStore.select([hitId]);
      selection.clear();
      contextMenu.openAt({
        kind: 'guide',
        screenX: event.clientX,
        screenY: event.clientY,
        worldX: world.x,
        worldY: world.y,
        guideId: hitId
      });
      return;
    }
  }

  const hit = hitTopNodeForMenu(world);
  if (hit) {
    if (!selection.isSelected(hit.id)) {
      selection.select(hit.id);
    }
    guidesStore.clearSelection();
    contextMenu.openAt({
      kind: 'node',
      screenX: event.clientX,
      screenY: event.clientY,
      worldX: world.x,
      worldY: world.y
    });
    return;
  }

  selection.clear();
  guidesStore.clearSelection();
  contextMenu.openAt({
    kind: 'empty',
    screenX: event.clientX,
    screenY: event.clientY,
    worldX: world.x,
    worldY: world.y
  });
}

// 工具行为（从 miro-whiteboard 迁移的 13 工具，2026-09-17）

/**
 * 点击空白处放置一个素材节点（默认尺寸、以落点为中心）。
 * 返回 true 表示已创建并选中。素材缺失时返回 false。
 * 落点走 core/toolPlace，与 Canvas2D 同口径。20260923-chenweihua
 */
function placeFromTool(world: Point): boolean {
  const key = materialKeyForTool(tool.tool, tool.shape);
  if (!key) return false;
  const node = createPlacedNode(key, world, canvasSize.value, 'center');
  if (!node) return false;
  if (!document.addComponent(node)) return false;
  selection.select(node.id);
  return true;
}

/** 拖出矩形创建；失败则 false。20260924-chenweihua（D3.13） */
function placeFromDragRect(rect: { left: number; top: number; width: number; height: number }): boolean {
  const key = materialKeyForTool(tool.tool, tool.shape);
  if (!key) return false;
  const node = createNodeFromRect(key, rect, canvasSize.value);
  if (!node) return false;
  if (!document.addComponent(node)) return false;
  selection.select(node.id);
  return true;
}

function onDragCreateMove(event: PointerEvent) {
  if (!dragCreate) return;
  dragCreate.current = eventWorld(event);
  overlayRef.value?.requestDraw();
}

function onDragCreateModKey() {
  if (!dragCreate) return;
  overlayRef.value?.requestDraw();
}

function onDragCreateEnd(event: PointerEvent) {
  window.removeEventListener('pointermove', onDragCreateMove);
  window.removeEventListener('pointerup', onDragCreateEnd);
  window.removeEventListener('keydown', onDragCreateModKey, true);
  window.removeEventListener('keyup', onDragCreateModKey, true);
  if (!dragCreate) return;
  const session = dragCreate;
  dragCreate = null;
  overlayRef.value?.requestDraw();
  const current = eventWorld(event);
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
  downOnEmpty = false;
}

/**
 * 画笔 / 连线的拖拽绘制会话。
 * kind 决定提交语义：pen 提交折线 points，connector 提交首尾两点连线。
 * drawing 变量已在覆盖层绘制段提前声明。
 */

function onDrawMove(event: PointerEvent) {
  if (!drawing) return;
  drawing.pts.push(eventWorld(event));
  overlayRef.value?.requestDraw();
}

function onDrawEnd() {
  window.removeEventListener('pointermove', onDrawMove);
  window.removeEventListener('pointerup', onDrawEnd);
  if (!drawing) return;
  const draft = drawing;
  drawing = null;
  overlayRef.value?.requestDraw();
  commitDrawing(draft);
}

function commitDrawing(draft: { kind: 'pen' | 'connector'; pts: Point[] }) {
  const pts = draft.pts;
  if (pts.length < 2) return;
  // 起终点几乎重合视为误点击（拖拽轨迹至少要有肉眼可见的跨度），丢弃
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (Math.hypot(last.x - first.x, last.y - first.y) < 4) return;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }

  const rect = clampToCanvas(
    {
      left: Math.floor(minX),
      top: Math.floor(minY),
      width: Math.max(1, Math.ceil(maxX - minX)),
      height: Math.max(1, Math.ceil(maxY - minY))
    },
    canvasSize.value
  );

  // 以素材工厂为基座：id 前缀、默认样式、style 字段与左面板拖入的画笔/连线完全一致，
  // 只有几何与轨迹被覆盖成用户刚画的内容
  const material = getMaterial(draft.kind === 'pen' ? 'whiteboard.pen' : 'whiteboard.connector');
  if (!material) return;
  const node = material.create(rect.left, rect.top);
  node.width = rect.width;
  node.height = rect.height;
  if (draft.kind === 'pen') {
    node.points = pts.flatMap(p => [Math.round(p.x - rect.left), Math.round(p.y - rect.top)]);
  } else if (draft.kind === 'connector') {
    node.from = { x: Math.round(first.x - rect.left), y: Math.round(first.y - rect.top) };
    node.to = { x: Math.round(last.x - rect.left), y: Math.round(last.y - rect.top) };
    const nodes = document.currentPage?.components ?? [];
    const hitFrom = pickAttachTarget(nodes, first);
    const hitTo = pickAttachTarget(nodes, last);
    if (hitFrom && hitFrom.id !== hitTo?.id) {
      node.from = { ...node.from, id: hitFrom.id, port: nearestPort(hitFrom, last) };
    }
    if (hitTo && hitTo.id !== hitFrom?.id) {
      node.to = { ...node.to, id: hitTo.id, port: nearestPort(hitTo, first) };
    }
    // 与 Canvas2D 同口径：写入工具路由；自由/挂端口均收盒。20260923-chenweihua（T28-05）
    node.props = { ...(node.props ?? {}), route: getConnToolRoute() };
    layoutConnector(node, new Map(nodes.map(item => [item.id, item])));
    setConnToolRoute(node.props?.route);
  }
  if (!document.addComponent(node)) return;
  selection.select(node.id);
}

/**
 * 激光笔轨迹（屏幕局部坐标）与淡出定时器。
 * 轨迹画在覆盖层上（drawLaser），850ms 无新点则整段清空 —— 与 miro 的激光衰减一致。
 * drawing / laserPts 已在上方提前声明。
 */
/** 视口 rect 帧内缓存，避免每 pointermove 强制布局。20260923-chenweihua（审计 P1） */
let viewportRectCache: DOMRect | null = null;
let viewportRectCacheAt = 0;
function peekViewportRect(el: HTMLElement): DOMRect {
  const now = performance.now();
  if (viewportRectCache && now - viewportRectCacheAt < 16) return viewportRectCache;
  viewportRectCache = el.getBoundingClientRect();
  viewportRectCacheAt = now;
  return viewportRectCache;
}
function invalidateViewportRectCache() {
  viewportRectCache = null;
}

function handleViewportMove(event: PointerEvent) {
  if (props.readonly) return;
  // 平移时不要量布局，也不要发光标。getBoundingClientRect 会把整页节点强制重排。20260921-chenweihua
  if (panning || spaceDown || viewport.isPreviewing()) {
    selection.setHover(null);
    return;
  }
  const el = viewportEl.value;
  if (!el) return;
  const rect = peekViewportRect(el);
  const world = clientToWorld({ x: event.clientX, y: event.clientY }, rect, viewport.view);
  publishCursor(world.x, world.y);
  // 悬停信息：与激光无关，rAF 合帧写 hoverId。20260923-chenweihua（P2-T35-03）
  scheduleHoverHit(world);
  // 空格平移期间不收集激光轨迹（Figma：平移与绘制互斥）
  if (spaceDown) return;
  if (tool.tool !== 'laser') return;
  // 按住左键才画（与 miro 的 downLaser 只在按下时收集一致），松手即停
  // buttons 的低位表示左键；不用位运算以过 no-bitwise
  const leftPressed = event.buttons % 2 === 1;
  if (!leftPressed) return;
  laserPts.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  if (laserPts.length > 60) laserPts.shift();
  overlayRef.value?.requestDraw();

  // 重置淡出计时：连续挥动时轨迹不断，停顿 850ms 后整体消失
  if (laserTimer !== null) window.clearTimeout(laserTimer);
  laserTimer = window.setTimeout(() => {
    laserTimer = null;
    laserPts.length = 0;
    overlayRef.value?.requestDraw();
  }, 850);
}

/** 悬停命中合帧，避免每 pointermove 扫空间索引。20260923-chenweihua */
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
    const hit = hitNodeAt(pt, true);
    selection.setHover(hit?.id ?? null);
  });
}

function onViewportPointerLeave() {
  hoverHitWorld = null;
  if (hoverHitRaf) {
    window.cancelAnimationFrame(hoverHitRaf);
    hoverHitRaf = 0;
  }
  selection.setHover(null);
}

function onPointerDown(event: PointerEvent) {
  // 预览只读：仅短按触发原型点击，禁止拖平移/中键平移。20260923-chenweihua
  if (props.readonly) {
    // 这里不能 preventDefault。20261013-chenweihua
    // DOM 规范：pointerdown 的默认行为包含「启动文本划选」与「聚焦可聚焦元素」，
    // 一旦被 preventDefault，两者都不会发生。此前只对真表单控件让路
    // （hasNativeFormControl），普通文字仍走 preventDefault ⇒
    // 用户反馈「预览页文字还是选不了」——CSS 早已放行 user-select，
    // 但事件层把它拦死了，表现为 CSS 改了却完全没效果。
    //
    // beginReadonlyPointer 只做记录 + 监听 pointermove/up 来判定
    // 「短按=click / 长按=longPress / 拖过=取消」，不依赖任何默认行为，
    // 因此去掉 preventDefault 不影响原型手势。
    if (event.button === 0) beginReadonlyPointer(event);
    return;
  }
  // 中键一贯是平移；左键在手型工具下也平移（miro 的手型 = 左键拖画布）
  if (event.button === 1 || (event.button === 0 && tool.tool === 'hand')) {
    event.preventDefault();
    beginCanvasPan(event.clientX, event.clientY);
    return;
  }
  if (event.button !== 0) return;

  downOnEmpty = isBackground(event.target);
  downWorld = eventWorld(event);

  // 裁剪模式中点到画布空白：直接退出（放弃本次草稿，不提交）。20260929-chenweihua
  if (cropsEdit.nodeId && downOnEmpty) {
    cropsEdit.exit();
    return;
  }

  if (isSelectLikeTool(tool.tool)) {
    const hit = hitCommentRoot(document.currentPage?.comments ?? [], downWorld.x, downWorld.y, viewport.view.zoom);
    if (hit) {
      downOnEmpty = false;
      focusComment(hit.id);
      // 评论入口已注释关闭：左侧「评论」页签已撤下，再切过去会出现「面板打开了却没有高亮页签、
      // 标题还回退成结构」的悬空态。只保留钉的高亮定位。
      // ui.setLeftTab('comments');
      event.preventDefault();
      return;
    }
  }

  // 钢笔：空白点击起笔或追加锚点（不占用白板画笔工具 P）
  if (vectorEdit.penArmed && downOnEmpty && tool.tool === 'select') {
    event.preventDefault();
    if (!vectorEdit.nodeId) {
      const id = document.beginVectorPen(downWorld);
      if (id) {
        vectorEdit.enter(id);
        vectorEdit.penArmed = true;
        selection.set([id]);
      }
      return;
    }
    const closed = document.appendVectorPen(vectorEdit.nodeId, downWorld, 8 / viewport.view.zoom);
    if (closed) vectorEdit.penArmed = false;
    return;
  }

  // 持久参考线命中：优先于框选 / 空白点击
  if (prefs.prefs.guidesVisible && isSelectLikeTool(tool.tool) && downOnEmpty) {
    const threshold = GUIDE_HIT_SCREEN / viewport.view.zoom;
    const hitId = hitTestGuide(guidesStore.pageGuides, downWorld, threshold);
    if (hitId) {
      const guide = guidesStore.pageGuides.find(g => g.id === hitId);
      if (guide && !guide.locked) {
        selection.clear();
        guidesStore.select([hitId]);
        guidesStore.setTransient({
          axis: guide.axis,
          position: guide.position,
          id: hitId,
          copying: event.altKey
        });
        window.addEventListener('pointermove', onGuideMove);
        window.addEventListener('pointerup', onGuideUp);
        event.preventDefault();
        return;
      }
    }
    guidesStore.clearSelection();
  }

  // 橡皮：点中节点即删除（锁定节点不受影响）。命中后不再进框选，
  // 否则一次点击会同时完成「删除」和「启动 marquee」两件事
  if (tool.tool === 'eraser') {
    const hit = hitTopNode(downWorld);
    if (hit) {
      selection.clear();
      document.removeComponents([hit.id]);
      return;
    }
    marquee.onPointerDown(event);
    return;
  }

  // 画笔 / 连线：只在空白处起笔（画到节点上 = 触发既有选择/拖拽逻辑）
  if ((tool.tool === 'pen' || tool.tool === 'connector') && downOnEmpty) {
    drawing = { kind: tool.tool, pts: [downWorld] };
    window.addEventListener('pointermove', onDrawMove);
    window.addEventListener('pointerup', onDrawEnd);
    event.preventDefault();
    return;
  }

  // 图形等创建类：空白拖拽定尺寸（Shift 正方 / Alt 从中心）。20260924-chenweihua（D3.13/3.14）
  if (downOnEmpty && canDragCreateTool(tool.tool)) {
    dragCreate = { origin: downWorld, current: downWorld };
    window.addEventListener('pointermove', onDragCreateMove);
    window.addEventListener('pointerup', onDragCreateEnd);
    window.addEventListener('keydown', onDragCreateModKey, true);
    window.addEventListener('keyup', onDragCreateModKey, true);
    event.preventDefault();
    return;
  }

  marquee.onPointerDown(event);
}

function onGuideMove(event: PointerEvent) {
  const tr = guidesStore.transient;
  if (!tr?.id) return;
  const world = eventWorld(event);
  let position = tr.axis === 'x' ? world.x : world.y;
  // Alt = 复制，同时作强制不吸附；否则吸到其它参考线 / 可见对象边中线
  if (!event.altKey && prefs.prefs.snapToGuide && prefs.prefs.guidesVisible) {
    const others = guidesStore.pageGuides.filter(g => g.id !== tr.id && g.axis === tr.axis).map(g => g.position);
    const inherit = inheritById.value;
    const nodes = document.orderedComponents.filter(n => !inheritOf(inherit, n.id).effectiveHidden);
    const targets = [...others, ...nodeAxisTargets(nodes, tr.axis)];
    position = snapGuidePosition({
      position,
      targets,
      thresholdWorld: SNAP_THRESHOLD_SCREEN / viewport.view.zoom
    });
  }
  guidesStore.setTransient({ ...tr, position, copying: event.altKey || tr.copying });
  overlayRef.value?.requestDraw();
}

function onGuideUp(event: PointerEvent) {
  window.removeEventListener('pointermove', onGuideMove);
  window.removeEventListener('pointerup', onGuideUp);
  const tr = guidesStore.transient;
  if (!tr?.id) {
    guidesStore.setTransient(null);
    return;
  }
  const el = viewportEl.value;
  let nearRuler = false;
  if (el) {
    const rect = peekViewportRect(el);
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    if (tr.axis === 'x' && localX < GUIDE_DELETE_NEAR_SCREEN) nearRuler = true;
    if (tr.axis === 'y' && localY < GUIDE_DELETE_NEAR_SCREEN) nearRuler = true;
  }
  guidesStore.commitMove({ id: tr.id, position: tr.position, remove: nearRuler, copy: tr.copying });
  overlayRef.value?.requestDraw();
}

function onPointerUp(event: PointerEvent) {
  if (props.readonly) return;
  if (event.button !== 0 || !downOnEmpty) return;
  // 拖拽创建已在 onDragCreateEnd 收尾
  if (dragCreate) return;
  downOnEmpty = false;
  // 没有产生框选区域 = 只是点了一下空白。
  // Shift 时保留选中（用户正在加选）；否则创建类工具在此放置节点，
  // 非创建类工具维持原行为（清空选中）。
  if (!marquee.rect.value && !event.shiftKey) {
    if (tool.tool === 'comment') {
      const id = document.addCommentPin(downWorld.x, downWorld.y);
      if (id) {
        focusComment(id);
        ui.setLeftTab('comments');
      }
      tool.setTool('select');
      return;
    }
    // shape/frame 等已走 dragCreate；此处仅 text 等点放
    if (canDragCreateTool(tool.tool)) return;
    const created = placeFromTool(downWorld);
    if (created) {
      tool.setTool('select');
    } else {
      selection.clear();
    }
  }
}

/**
 * 双击空白：创建文本并进入就地编辑（文档 11 §7.3 4.35 / P1-T26-06）。
 * 仅选择/文本工具；点在节点上由 DomNode 自己处理。20260922-chenweihua
 */
function onViewportDblClick(event: MouseEvent) {
  // 预览：双击命中节点 → doubleClick。20260923-chenweihua
  if (props.readonly) {
    event.preventDefault();
    const id = hitReadonlyAt(event.clientX, event.clientY);
    if (id) emit('prototypeDoubleClick', id);
    return;
  }
  if (event.button !== 0) return;
  if (tool.tool !== 'select' && tool.tool !== 'text') return;
  if (!isBackground(event.target)) return;
  if (spaceDown || transient.isDragging) return;

  const material = getMaterial('basic.text');
  if (!material) return;
  event.preventDefault();
  const el = viewportEl.value;
  if (!el) return;
  const rect = peekViewportRect(el);
  const world = clientToWorld({ x: event.clientX, y: event.clientY }, rect, viewport.peek());
  const size = material.defaultSize;
  const box = clampToCanvas(
    { left: world.x - size.width / 2, top: world.y - size.height / 2, width: size.width, height: size.height },
    canvasSize.value
  );
  const node = material.create(box.left, box.top);
  // 新建即进编辑：占位文案清空，避免用户先删再打字
  if (node.props) node.props = { ...node.props, text: '' };
  if (!document.addComponent(node)) return;
  selection.select(node.id);
  tool.setTool('select');
  void nextTick(() => requestTextEdit(node.id));
}

function onPanMove(event: PointerEvent) {
  if (!panning) return;
  const current = viewport.peek();
  viewport.preview({
    x: current.x + (event.clientX - panStart.x),
    y: current.y + (event.clientY - panStart.y),
    zoom: current.zoom
  });
  panStart = { x: event.clientX, y: event.clientY };
  schedulePanPaint();
}

function onPanEnd() {
  panning = false;
  if (wheelCommitTimer) {
    window.clearTimeout(wheelCommitTimer);
    wheelCommitTimer = 0;
  }
  clearPanPaint();
  paintWorldTransform();
  viewport.commitPreview();
  // 视图没变时 watch 不会跑；清掉平移跟随，并按最终视口补画刚露出来的缝。20260922-chenweihua
  requestSnapDraw();
  viewportEl.value?.classList.remove('is-panning');
  if (!spaceDown) setHoverMove(true);
  window.removeEventListener('pointermove', onPanMove);
  window.removeEventListener('pointerup', onPanEnd);
}

// 生命周期

let resizeObserver: ResizeObserver | null = null;

/**
 * 编辑态被动监听的挂/摘（内容就是原来 onMounted 尾部那一段，逐字搬过来）。
 *
 * 为什么要抽成函数：readonly 现在会在运行中翻转（本页锁定↔解锁、协同占用↔抢占编辑权），
 * 而只读态刻意不挂这些监听。若只在 onMounted 判一次，就会出现
 * 「从锁定页进编辑器 → 解锁后画布拖不动、快捷键全无反应」——监听已经少挂了一批，
 * 而各 handler 内部的 props.readonly 判定此时全放行，等于永久缺一截交互。
 * 20261216-chenweihua
 */
function bindEditListeners() {
  const el = viewportEl.value;
  if (!el) return;
  el.addEventListener('pointerdown', onCanvasPointerDownCapture, true);
  el.addEventListener('pointermove', handleViewportMove);
  el.addEventListener('pointerleave', onViewportPointerLeave);
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('keydown', onSnapModifierKey);
  window.addEventListener('keyup', onSnapModifierKey);
  window.addEventListener('blur', handleWindowBlur);
}

function unbindEditListeners() {
  const el = viewportEl.value;
  el?.removeEventListener('pointerdown', onCanvasPointerDownCapture, true);
  el?.removeEventListener('pointermove', handleViewportMove);
  el?.removeEventListener('pointerleave', onViewportPointerLeave);
  window.removeEventListener('keydown', handleKeyDown);
  window.removeEventListener('keyup', handleKeyUp);
  window.removeEventListener('keydown', onSnapModifierKey);
  window.removeEventListener('keyup', onSnapModifierKey);
  window.removeEventListener('blur', handleWindowBlur);
}

/** 只读结论翻转时同步换一套监听；addEventListener 同 (类型,函数,capture) 天然幂等，不会重复挂。 */
watch(
  () => props.readonly,
  readonly => {
    const el = viewportEl.value;
    if (!el) return;
    if (readonly) {
      unbindEditListeners();
      bindReadonlyHover(true);
      return;
    }
    bindReadonlyHover(false);
    bindEditListeners();
    overlayRef.value?.requestDraw();
    requestSnapDraw();
  }
);

onMounted(() => {
  const el = viewportEl.value;
  if (!el) return;
  el.addEventListener('wheel', handleWheel, { passive: false });
  // 视口尺寸变化要同步给 store：顶栏缩放按钮以视口中心为锚点，依赖这份尺寸。
  // 用 ResizeObserver 而不是 window.resize —— 面板折叠也会改变画布宽度，那时窗口尺寸没变。
  viewport.setSize({ width: el.clientWidth, height: el.clientHeight });
  snapCss = { width: el.clientWidth, height: el.clientHeight };
  resizeObserver = new ResizeObserver(entries => {
    const rect = entries[0]?.contentRect;
    const width = rect && rect.width > 0 ? rect.width : el.clientWidth;
    const height = rect && rect.height > 0 ? rect.height : el.clientHeight;
    viewport.setSize({ width, height });
    snapCss = { width, height };
    invalidateViewportRectCache();
    if (props.readonly) return;
    overlayRef.value?.requestDraw();
    requestSnapDraw();
  });
  resizeObserver.observe(el);
  // 预览：不挂编辑监听（空格/Alt/激光/捕获平移）；只留 wheel + 悬停命中。20260923-chenweihua
  if (props.readonly) {
    bindReadonlyHover(true);
    return;
  }
  bindEditListeners();
  overlayRef.value?.requestDraw();
});

onBeforeUnmount(() => {
  cancelPendingRefresh();
  if (zoomMarkTimer) window.clearTimeout(zoomMarkTimer);
  zoomMarkTimer = 0;
  if (spacingWarmTimer) window.clearTimeout(spacingWarmTimer);
  spacingWarmTimer = 0;
  clearPanPaint();
  stopRenderBatch();
  if (peerCursorRaf) {
    cancelAnimationFrame(peerCursorRaf);
    peerCursorRaf = 0;
  }
  peerCursorRender.clear();
  bindReadonlyHover(false);
  clearReadonlyLongTimer();
  readonlyGesture = null;
  window.removeEventListener('pointermove', onReadonlyMove);
  window.removeEventListener('pointerup', onReadonlyUp);
  if (snapRaf) cancelAnimationFrame(snapRaf);
  snapRaf = 0;
  if (wheelCommitTimer) window.clearTimeout(wheelCommitTimer);
  wheelCommitTimer = 0;
  viewportEl.value?.removeEventListener('wheel', handleWheel);
  viewportEl.value?.removeEventListener('pointerdown', onCanvasPointerDownCapture, true);
  viewportEl.value?.removeEventListener('pointermove', handleViewportMove);
  viewportEl.value?.removeEventListener('pointerleave', onViewportPointerLeave);
  selection.setHover(null);
  if (hoverHitRaf) {
    window.cancelAnimationFrame(hoverHitRaf);
    hoverHitRaf = 0;
  }
  window.removeEventListener('keydown', handleKeyDown);
  window.removeEventListener('keyup', handleKeyUp);
  window.removeEventListener('keydown', onSnapModifierKey);
  window.removeEventListener('keyup', onSnapModifierKey);
  window.removeEventListener('blur', handleWindowBlur);
  resizeObserver?.disconnect();
  resizeObserver = null;
  window.removeEventListener('pointermove', onPanMove);
  window.removeEventListener('pointerup', onPanEnd);
  window.removeEventListener('pointermove', onDrawMove);
  window.removeEventListener('pointerup', onDrawEnd);
});
</script>

<template>
  <div
    ref="viewportEl"
    class="studio-viewport"
    :class="{ 'is-readonly': readonly, 'is-event-hit-viz': ui.eventHitViz }"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @dblclick="onViewportDblClick"
    @contextmenu="onContextMenu"
  >
    <div ref="worldEl" class="studio-world" :style="worldStyle">
      <!-- 背景层必须排在节点之前：它属于画布内容，要随缩放平移与节点严格同步 -->
      <CanvasBackground
        :background="document.effectiveBackground"
        :width="canvasSize.width"
        :height="canvasSize.height"
        :zoom="viewport.view.zoom"
      />

      <!-- 预览不靠 dragBlocked：es-drager.disabled 会 opacity:.4 洗色；只读用 pointer-events。20260923-chenweihua -->
      <DomNode
        v-for="node in renderNodes"
        :key="node.id"
        :node="node"
        :zoom="viewport.view.zoom"
        :selected="!readonly && selection.isSelected(node.id)"
        :marquee-hit="!readonly && marqueeHits.has(node.id)"
        :revision="nodeRevisionFor(node)"
        :path-editing="!readonly && vectorEdit.nodeId === node.id"
        :crop-editing="!readonly && cropsEdit.nodeId === node.id"
        :readonly="readonly"
        :select-blocked="inheritOf(inheritById, node.id).selectBlocked"
        :drag-blocked="inheritOf(inheritById, node.id).dragBlocked"
        @transform-end="onTransformEnd"
        @select="onSelect"
        @enter-path-edit="onEnterPathEdit"
        @enter-crop-edit="onEnterCropEdit"
        @drag-start="onNodeDragStart"
        @drag="onNodeDrag"
        @drag-end="onNodeDragEnd"
        @resize-start="onNodeResizeStart"
        @resize="onNodeResize"
        @resize-end="onNodeResizeEnd"
      />
    </div>

    <!-- 空画布引导提示（T11）：仅在非只读、非加载、无节点时显示 -->
    <div v-if="renderNodes.length === 0 && !readonly" class="studio-canvas__empty-hint">
      <div class="studio-canvas__empty-card">
        <span class="i-lucide-mouse-pointer-2" aria-hidden="true" />
        <b>这块画布还是空的</b>
        <span>
          按
          <kbd>N</kbd>
          放便签，
          <kbd>R</kbd>
          画图形，
          <kbd>T</kbd>
          写文字开始创作。
        </span>
      </div>
    </div>

    <!-- 覆盖层 / 吸附层：预览不挂，避免辅助线与合成发虚。20260923-chenweihua -->
    <OverlayCanvas
      v-if="!readonly"
      ref="overlayRef"
      :painter="paintOverlay"
      :theme="prefs.resolvedTheme"
      :grid-color="prefs.prefs.gridColor"
    />
    <canvas v-if="!readonly" ref="snapEl" class="studio-snap" />
    <VectorOverlay v-if="!readonly" :to-world="eventWorld" />
    <CropOverlay v-if="!readonly" :to-world="eventWorld" />
    <DebugHud
      v-if="debug && !readonly"
      :object-count="debugHud.objectCount"
      :visible-count="debugHud.visibleCount"
      :render-count="debugHud.renderCount"
      :batch-cap="debugHud.batchCap"
      :spatial-size="debugHud.spatialSize"
      :spatial-cells="debugHud.spatialCells"
      :snap-candidates="debugHud.snapCandidates"
      :zoom-percent="debugHud.zoomPercent"
    />
  </div>
</template>
