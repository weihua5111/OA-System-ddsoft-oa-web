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
 *   3. 节点渲染跳过 hidden：隐藏节点既不显示，也不该参与命中与对齐（需求第 9 条）。
 *   4. 画布本身是 pragmatic D&D 的投放目标；画布内的节点各自绑 es-drager，
 *      两者不共存于同一元素（DOM 隔离）。
 *   5. 框选矩形画在 `.studio-overlay` 上，**该 canvas 不能放进 `.world`** ——
 *      放进去会跟着缩放，线宽在 400% 下变粗到 4px，视觉上完全不对。
 *      覆盖层用屏幕像素绘制，线宽恒定。
 *   6. **吸附修正只能写在 es-drager 传出的 payload 上**（它是库内部 dragData 的活引用）。
 *      去改节点的 el.style 会被库随后那次渲染覆盖回来 —— 表现为「吸住了又弹开」。
 */

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useDocumentStore, usePrefsStore, useSelectionStore, useTransientStore, useViewportStore } from '../../stores';
import { useCanvasDropTarget } from '../../composables/useDragFromPanel';
import { useBatchDrag } from '../../composables/useBatchDrag';
import type { DragPayload } from '../../composables/useBatchDrag';
import { useSnapEngine } from '../../composables/useSnapEngine';
import { useMarquee } from '../../composables/useMarquee';
import { clampToCanvas } from '../../core/coords';
import type { ContainerSize } from '../../core/coords';
import { boxRect, rectContainsPoint } from '../../core/geometry';
import { inferResizeSide } from '../../core/snap';
import { ZOOM_STEP } from '../../core/constants';
import { getMaterial } from '../../materials';
import type { Point, Rect } from '../../types/geometry';
import type { ComponentSchema, NodeBox } from '../../types/schema';
import CanvasBackground from './CanvasBackground.vue';
import DomNode from './DomNode.vue';
import OverlayCanvas from './OverlayCanvas.vue';
import { drawGaps, drawGrid, drawGuides, drawMarquee } from './overlayPainter';
import type { OverlayPalette } from './overlayPainter';

defineOptions({ name: 'StudioCanvasDom' });

const document = useDocumentStore();
const viewport = useViewportStore();
const selection = useSelectionStore();
const prefs = usePrefsStore();
const transient = useTransientStore();

const viewportEl = ref<HTMLElement | null>(null);
const overlayRef = ref<InstanceType<typeof OverlayCanvas> | null>(null);

/** 画布逻辑尺寸。没有文档时给默认尺寸，避免 world 层塌成 0×0 */
const canvasSize = computed(() => ({
  width: document.doc?.width ?? 0,
  height: document.doc?.height ?? 0
}));

/** 世界层变换。先平移后缩放，与 coords.ts 的推导保持一致 */
const worldStyle = computed(() => {
  const view = viewport.view;
  return {
    width: `${canvasSize.value.width}px`,
    height: `${canvasSize.value.height}px`,
    transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
    transformOrigin: '0 0'
  };
});

const visibleNodes = computed(() => document.orderedComponents.filter(node => !node.hidden));

// ============================================================
// 投放
// ============================================================

useCanvasDropTarget({
  canvas: viewportEl,
  scroll: viewportEl,
  getView: () => viewport.view,
  onDrop: (materialKey, world) => {
    const material = getMaterial(materialKey);
    if (!material) return;
    const size = material.defaultSize;
    // 边界约束：投放点可能在画布外，直接落库会得到负坐标节点（需求第 8 条）
    const rect = clampToCanvas(
      { left: world.x, top: world.y, width: size.width, height: size.height },
      canvasSize.value
    );
    const node = material.create(rect.left, rect.top);
    document.addComponent(node);
    selection.select(node.id);
  }
});

// ============================================================
// 选中与变换
// ============================================================

/** 提交几何。三个变换事件共用，见 DomNode.vue 的说明 */
function onTransformEnd(
  node: ComponentSchema,
  data: { left: number; top: number; width: number; height: number; angle: number }
) {
  const rect = clampToCanvas(
    { left: data.left, top: data.top, width: data.width, height: data.height },
    canvasSize.value
  );
  document.commitGeometry(node.id, { ...rect, rotate: data.angle });
}

function onSelect(id: string, additive: boolean) {
  // 点组内任一成员即选中整组（Figma 行为）。未分组的对象原样返回
  const ids = document.expandToGroups([id]);

  // 按下**已在选中集内**的对象（未按 Shift）时，保持多选不变 ——
  // 这是批量拖动的关键：框选了好几个对象后，按下其中任意一个拖动，
  // 其余对象必须跟着动。若这里每次都 selection.set 重置成单个，
  // 多选会在 mousedown 的瞬间被打散，批量移动永远只能移动一个。
  if (!additive && ids.some(member => selection.isSelected(member))) return;

  if (additive) selection.set([...new Set([...selection.selectedIds, ...ids])]);
  else selection.set(ids);
}

// ============================================================
// 批量移动（多选后拖动任一成员，其余跟随）
// ============================================================

const batchDrag = useBatchDrag({
  getSelectedIds: () => [...selection.selectedIds],
  getNode: id => document.orderedComponents.find(node => node.id === id) ?? null,
  commitMany: entries => document.commitGeometries(entries),
  // 选中即置顶只在拖拽开始这一个时机做，避免每次点选都改写 zIndex（文档 04 §6.4）
  bringToFront: id => document.bringToFront(id)
});

// ============================================================
// 吸附（参考线 / 等间距 / 网格，见文档 09）
// ============================================================

const snap = useSnapEngine({
  getView: () => viewport.view,
  getPrefs: () => ({
    guideEnabled: prefs.prefs.snapToGuide,
    gridEnabled: prefs.prefs.snapToGrid,
    gridSize: prefs.prefs.gridSize
  }),
  // 参考线数据刻意不进响应式，所以这里要显式通知覆盖层重绘
  onInvalidate: () => overlayRef.value?.requestDraw()
});

/** 静态候选池：隐藏节点不参与对齐，被拖对象自身也不能当成参照 */
function staticPool(own: Set<string>): NodeBox[] {
  return document.orderedComponents
    .filter(node => !node.hidden && !own.has(node.id))
    .map(node => ({ id: node.id, left: node.left, top: node.top, width: node.width, height: node.height }));
}

/** 多选拖拽：用 transient 里的成员起始快照建会话 */
function beginDragSession() {
  const ids = transient.members.map(member => member.id);
  const own = new Set(ids);
  const boxes: NodeBox[] = [];
  for (const member of transient.members) {
    const item = document.orderedComponents.find(node => node.id === member.id);
    if (item) {
      boxes.push({
        id: member.id,
        left: member.startLeft,
        top: member.startTop,
        width: item.width,
        height: item.height
      });
    }
  }
  snap.begin({ ids, boxes, pool: staticPool(own), viewSize: viewport.size });
}

/** 单选缩放：只有这一个对象在动 */
function beginResizeSession(node: ComponentSchema) {
  snap.begin({
    ids: [node.id],
    boxes: [{ id: node.id, left: node.left, top: node.top, width: node.width, height: node.height }],
    pool: staticPool(new Set([node.id])),
    viewSize: viewport.size
  });
}

function onNodeDragStart(node: ComponentSchema) {
  batchDrag.onDragStart(node);
  beginDragSession();
}

function onNodeDrag(node: ComponentSchema, payload: DragPayload) {
  const start = transient.primaryStart;
  if (start) {
    // 修正量直接叠加到 payload：它是 es-drager 内部 dragData 的活引用，
    // 改它既改变了本帧渲染，也会带进 drag-end 的最终提交值（见文件头约束 6）
    const adjust = snap.move({ dx: payload.left - start.left, dy: payload.top - start.top });
    payload.left += adjust.dx;
    payload.top += adjust.dy;
  }
  batchDrag.onDrag(node, payload);
}

function onNodeDragEnd(node: ComponentSchema, payload: DragPayload) {
  // 不再重复算一次吸附：drag-end 的 payload 就是最后一次 drag 里被改过的那个对象，
  // 已经带上了修正量，再算一遍会变成双倍偏移
  snap.end();
  batchDrag.onDragEnd(node, payload);
}

// ============================================================
// 缩放吸附（es-drager 完全不做 resize 对齐，必须自研）
// ============================================================

/** resize 起手时的盒子，用来反推抓的是哪条边 */
let resizeStart: Rect | null = null;

function onNodeResizeStart(node: ComponentSchema, payload: DragPayload) {
  resizeStart = { left: payload.left, top: payload.top, width: payload.width, height: payload.height };
  beginResizeSession(node);
}

function onNodeResize(_node: ComponentSchema, payload: DragPayload) {
  if (!resizeStart) return;
  const current: Rect = { left: payload.left, top: payload.top, width: payload.width, height: payload.height };
  const side = inferResizeSide(resizeStart, current);
  if (!side) return;
  const decision = snap.resize(side, current);
  payload.left += decision.dLeft;
  payload.top += decision.dTop;
  payload.width += decision.dWidth;
  payload.height += decision.dHeight;
}

function onNodeResizeEnd(node: ComponentSchema, payload: DragPayload) {
  snap.end();
  resizeStart = null;
  onTransformEnd(node, payload);
}

// ============================================================
// 框选
// ============================================================

/** 供框选做命中测试：世界坐标是否落在某个可见节点上（用 AABB，旋转对象走包围盒） */
function hitTest(world: Point): boolean {
  return document.orderedComponents.some(node => !node.hidden && rectContainsPoint(boxRect(node), world));
}

/** 框选候选：隐藏节点不参与（需求第 9 条） */
function marqueeNodes(): NodeBox[] {
  return document.orderedComponents
    .filter(node => !node.hidden)
    .map(node => ({ id: node.id, left: node.left, top: node.top, width: node.width, height: node.height }));
}

const marquee = useMarquee({
  viewport: () => viewportEl.value,
  getView: () => viewport.view,
  getNodes: marqueeNodes,
  hitTest,
  onCommit: (ids, additive) => {
    // 空框选不改动选中集：Shift 加选途中松手不该把已有选中清掉
    if (ids.length === 0) return;
    if (additive) selection.set([...new Set([...selection.selectedIds, ...ids])]);
    else selection.set(ids);
  }
});

/** 框选命中集合。用 Set 做 O(1) 查询，节点数多时逐节点 includes 会退化成 O(n²) */
const marqueeHits = computed(() => new Set(marquee.hits.value));

// ============================================================
// 覆盖层绘制（框选 + 参考线 + 等间距）
// ============================================================

/**
 * 覆盖层绘制回调。**必须是稳定引用**（在 setup 里只定义一次），
 * 否则每次渲染都会让 OverlayCanvas 重新挂 watch。
 *
 * 顺序固定为「网格 → 框选 → 参考线 → 间距标记」：
 * 网格是最底层参照，参考线与数值标签必须压在最上面才不会被盖住（文档 09 §3.3）。
 */
function paintOverlay(ctx: CanvasRenderingContext2D, size: ContainerSize, palette: OverlayPalette) {
  const target = { ctx, size, view: viewport.view, palette };
  drawGrid(target, prefs.prefs.gridSize, prefs.prefs.showGrid);
  drawMarquee(target, marquee.rect.value);
  drawGuides(target, snap.frame.lines);
  drawGaps(target, snap.frame.gaps);
}

// 框选区域、视图变化与网格偏好都要重画覆盖层。参考线变化由 useSnapEngine 的
// onInvalidate 主动通知，不进响应式 —— 拖拽中每帧写 ref 会拖垮帧率（文档 09 §4-P1）。
watch([() => marquee.rect.value, () => viewport.view, () => prefs.prefs.showGrid, () => prefs.prefs.gridSize], () =>
  overlayRef.value?.requestDraw()
);

// ============================================================
// 指针与滚轮
// ============================================================

/**
 * 滚轮：Ctrl/Cmd 是缩放（以光标为锚点），否则平移。
 *
 * 必须 `passive: false` 才能 preventDefault —— 浏览器的 wheel 默认 passive，
 * 不显式声明时 preventDefault 无效，页面会跟着一起滚。
 */
function handleWheel(event: WheelEvent) {
  event.preventDefault();
  const el = viewportEl.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const localX = event.clientX - rect.left;
  const localY = event.clientY - rect.top;

  if (event.ctrlKey || event.metaKey) {
    const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
    viewport.zoomTo(viewport.view.zoom * factor, localX, localY);
    return;
  }
  viewport.panBy(-event.deltaX, -event.deltaY);
}

/** 中键拖动画布平移。中键是设计工具惯例，与框选的左键不冲突 */
let panning = false;
let panStart = { x: 0, y: 0 };

/**
 * 本次按下是否落在空白处。
 * 用来区分「点空白」与「点组件」：只有前者才在松手时清空选中，
 * 否则点一下组件就会把刚选中的对象清掉。
 */
let downOnEmpty = false;

function isBackground(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target === viewportEl.value || target.classList.contains('studio-world');
}

function onPointerDown(event: PointerEvent) {
  if (event.button === 1) {
    event.preventDefault();
    panning = true;
    panStart = { x: event.clientX, y: event.clientY };
    window.addEventListener('pointermove', onPanMove);
    window.addEventListener('pointerup', onPanEnd);
    return;
  }
  if (event.button !== 0) return;
  downOnEmpty = isBackground(event.target);
  marquee.onPointerDown(event);
}

function onPointerUp(event: PointerEvent) {
  if (event.button !== 0 || !downOnEmpty) return;
  downOnEmpty = false;
  // 没有产生框选区域 = 只是点了一下空白。Shift 时保留选中（用户正在加选）
  if (!marquee.rect.value && !event.shiftKey) selection.clear();
}

function onPanMove(event: PointerEvent) {
  if (!panning) return;
  viewport.panBy(event.clientX - panStart.x, event.clientY - panStart.y);
  panStart = { x: event.clientX, y: event.clientY };
}

function onPanEnd() {
  panning = false;
  window.removeEventListener('pointermove', onPanMove);
  window.removeEventListener('pointerup', onPanEnd);
}

// ============================================================
// 生命周期
// ============================================================

let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  const el = viewportEl.value;
  if (!el) return;
  el.addEventListener('wheel', handleWheel, { passive: false });

  // 视口尺寸变化要同步给 store：顶栏缩放按钮以视口中心为锚点，依赖这份尺寸。
  // 用 ResizeObserver 而不是 window.resize —— 面板折叠也会改变画布宽度，那时窗口尺寸没变。
  viewport.setSize({ width: el.clientWidth, height: el.clientHeight });
  resizeObserver = new ResizeObserver(() => {
    viewport.setSize({ width: el.clientWidth, height: el.clientHeight });
    overlayRef.value?.requestDraw();
  });
  resizeObserver.observe(el);
  overlayRef.value?.requestDraw();
});

onBeforeUnmount(() => {
  viewportEl.value?.removeEventListener('wheel', handleWheel);
  resizeObserver?.disconnect();
  resizeObserver = null;
  window.removeEventListener('pointermove', onPanMove);
  window.removeEventListener('pointerup', onPanEnd);
});
</script>

<template>
  <div ref="viewportEl" class="studio-viewport" @pointerdown="onPointerDown" @pointerup="onPointerUp">
    <div class="studio-world" :style="worldStyle">
      <!-- 背景层必须排在节点之前：它属于画布内容，要随缩放平移与节点严格同步 -->
      <CanvasBackground
        :background="document.effectiveBackground"
        :width="canvasSize.width"
        :height="canvasSize.height"
        :zoom="viewport.view.zoom"
      />

      <DomNode
        v-for="node in visibleNodes"
        :key="node.id"
        :node="node"
        :zoom="viewport.view.zoom"
        :selected="selection.isSelected(node.id)"
        :marquee-hit="marqueeHits.has(node.id)"
        :revision="document.version"
        @transform-end="onTransformEnd"
        @select="onSelect"
        @drag-start="onNodeDragStart"
        @drag="onNodeDrag"
        @drag-end="onNodeDragEnd"
        @resize-start="onNodeResizeStart"
        @resize="onNodeResize"
        @resize-end="onNodeResizeEnd"
      />
    </div>

    <!-- 覆盖层：必须在 .world 之外，否则线宽会跟着缩放变粗 -->
    <OverlayCanvas ref="overlayRef" :painter="paintOverlay" :theme="prefs.resolvedTheme" />
  </div>
</template>
