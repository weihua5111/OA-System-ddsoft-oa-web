<script setup lang="ts">
/**
 * 20261215
 * 运行态画布：只渲染 + 原型事件，不含设计态交互层。
 *
 * 为什么单独一个组件：CanvasDom 把吸附 / 间距 / 标尺 / 覆盖层 / 选择 / 拖拽 / 框选 / 矢量与裁剪覆盖层
 * 全部静态 import 并在 setup 里无条件构造，预览页复用它 ⇒ 设计态代码进运行态包体，且每次几何变化
 * 都在跑设计态的索引与预热。这里只保留运行态真正要的那几条链，节点视觉仍由 DomNode 渲染 ——
 * **不复制视觉逻辑**，设计态与运行态共用同一份渲染，能力不会漂移。
 *
 * 依赖：stores/、core/culling、core/containerQueries、core/data/*、core/lockHideInherit、
 *       core/spatial、core/coords、core/interactive/contextMenuPolicy、./DomNode.vue、./CanvasBackground.vue
 * 被依赖：preview/index.vue
 * 约束：
 *   1. 世界变换与 CanvasDom 同源（translate3d + scale，origin 0 0），改这里必须同步改 core/coords。
 *   2. `.studio-world` 类名是预览页过渡层的克隆锚点（preview/index.vue 读它），不可改名。
 *   3. 只读：不写文档、不选中、不变换；滚轮只放行业务组件内部的可滚动层。
 *   4. 命中一律走空间索引（skipLocked=true），与 CanvasDom 只读分支同口径。
 */

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useDocumentStore, useViewportStore } from '../../stores';
import { buildInheritMap, inheritOf } from '../../core/lockHideInherit';
import { buildDataRoots } from '../../core/data/buildContext';
import { expandRepeatsForPreview } from '../../core/data/expandRepeat';
import { filterContainerQueryNodes } from '../../core/containerQueries';
import { cullVisibleNodes, viewportWorldRect } from '../../core/culling';
import { buildSpatialIndex, hitTopIdAt } from '../../core/spatial';
import type { HitNodeBox, SpatialIndex } from '../../core/spatial';
import { clientToWorld } from '../../core/coords';
import { shouldSwallowContextMenu } from '../../core/interactive/contextMenuPolicy';
import type { ComponentSchema } from '../../types/schema';
import DomNode from './DomNode.vue';
import CanvasBackground from './CanvasBackground.vue';

const emit = defineEmits<{
  prototypeClick: [nodeId: string | null];
  prototypeHover: [nodeId: string | null];
  prototypeLongPress: [nodeId: string];
  prototypeDoubleClick: [nodeId: string];
  prototypeContextMenu: [nodeId: string];
  prototypeForm: [nodeId: string, trigger: 'focus' | 'blur' | 'change' | 'input'];
}>();

defineOptions({ name: 'StudioRuntimeCanvas' });

const document = useDocumentStore();
const viewport = useViewportStore();

const viewportEl = ref<HTMLElement | null>(null);

const canvasSize = computed(() => ({
  width: document.doc?.width ?? 0,
  height: document.doc?.height ?? 0
}));

const worldStyle = computed(() => {
  const view = viewport.view;
  return {
    width: `${canvasSize.value.width}px`,
    height: `${canvasSize.value.height}px`,
    transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.zoom})`,
    transformOrigin: '0 0'
  };
});

// 显示源：实例展开（store）→ 预览列表展开 → 容器查询过滤。与 CanvasDom 只读分支同口径。
function buildPreviewDataRoots() {
  return buildDataRoots({
    dataSources: document.doc?.dataSources ?? [],
    variables: [...(document.doc?.variables ?? []), ...(document.currentPage?.variables ?? [])],
    editor: false
  });
}

const canvasDisplayComponents = computed(() => {
  void document.version;
  return filterContainerQueryNodes(expandRepeatsForPreview(document.displayComponents, buildPreviewDataRoots()));
});

const inheritById = computed(() => {
  void document.version;
  return buildInheritMap(canvasDisplayComponents.value);
});

// 空间索引：命中（原型手势）与裁剪各一张，都只在几何变化时重建。
let hitSpatial: SpatialIndex = buildSpatialIndex([]);
let cullSpatial: SpatialIndex = buildSpatialIndex([]);
let hitById = new Map<string, HitNodeBox>();
let hitZOrder = new Map<string, number>();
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

function rebuildHitSpatial() {
  const inherit = inheritById.value;
  hitById = new Map();
  hitZOrder = new Map();
  const boxes: HitNodeBox[] = [];
  let order = 0;
  for (const node of document.orderedComponents) {
    const st = inheritOf(inherit, node.id);
    if (st.effectiveHidden || st.selectBlocked) continue;
    hitById.set(node.id, node);
    hitZOrder.set(node.id, order);
    boxes.push(node);
    order += 1;
  }
  hitSpatial = buildSpatialIndex(boxes);
}

function rebuildCullSpatial() {
  const nodes = canvasDisplayComponents.value;
  if (sameCullGeometry(cullSpatialNodes, nodes)) return;
  cullSpatialNodes = nodes;
  cullSpatial = buildSpatialIndex(nodes);
}

watch(
  () => document.geometryVersion,
  () => {
    rebuildHitSpatial();
    rebuildCullSpatial();
  },
  { immediate: true }
);

// 视口裁剪 + 分批装载：一次挂载过多 DOM 会卡死首帧，超预算后每帧放行一批。
const viewportWorldRectCulled = computed(() => viewportWorldRect(viewport.view, viewport.size));

const visibleNodes = computed(() => {
  const inherit = inheritById.value;
  return cullVisibleNodes(
    canvasDisplayComponents.value,
    viewportWorldRectCulled.value,
    new Set<string>(),
    canvasSize.value,
    node => !inheritOf(inherit, node.id).effectiveHidden,
    { index: cullSpatial }
  );
});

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

watch(
  () => visibleNodes.value.length,
  () => {
    if (visibleNodes.value.length > renderBatchCount.value) pumpRenderBatch();
  }
);

const renderNodes = computed(() => {
  const nodes = visibleNodes.value;
  return nodes.length <= renderBatchCount.value ? nodes : nodes.slice(0, renderBatchCount.value);
});

// 节点级失效信号：DomNode 的缓存槽以 revision 为键，逐字段比对避免整页缓存同时失效。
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
    if (same && Object.keys(record).length === slot.keys.length) return slot.rev;
  }
  const keys = Object.keys(node as object);
  const record = node as unknown as Record<string, unknown>;
  nodeRevisionSeq += 1;
  nodeRevisionSlots.set(node, { rev: nodeRevisionSeq, keys, values: keys.map(key => record[key]) });
  return nodeRevisionSeq;
}

// 命中与原型手势

let viewportRectCache: DOMRect | null = null;
let viewportRectCacheAt = 0;

function peekViewportRect(el: HTMLElement): DOMRect {
  const now = performance.now();
  if (viewportRectCache && now - viewportRectCacheAt < 16) return viewportRectCache;
  viewportRectCache = el.getBoundingClientRect();
  viewportRectCacheAt = now;
  return viewportRectCache;
}

function hitReadonlyAt(clientX: number, clientY: number): string | null {
  const el = viewportEl.value;
  if (!el) return null;
  const world = clientToWorld({ x: clientX, y: clientY }, peekViewportRect(el), viewport.view);
  const id = hitTopIdAt(hitSpatial, world, { byId: hitById, zOrder: hitZOrder, skipLocked: true });
  return id ?? null;
}

const READONLY_CLICK_SLOP = 5;
const LONG_PRESS_DEFAULT_MS = 500;
let readonlyGesture: { x: number; y: number; moved: boolean; nodeId: string | null; longFired: boolean } | null = null;
let readonlyHoverId: string | null = null;
let readonlyHoverRaf = 0;
let readonlyLongTimer: number | null = null;

function clearReadonlyLongTimer() {
  if (readonlyLongTimer != null) {
    window.clearTimeout(readonlyLongTimer);
    readonlyLongTimer = null;
  }
}

/** 节点是否配了长按事件；返回要等的毫秒数，没配返回 null */
function readonlyLongPressMs(nodeId: string | null): number | null {
  if (!nodeId) return null;
  const list = document.getComponentsByIds([nodeId])[0]?.events;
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

function onReadonlyMove(event: PointerEvent) {
  const g = readonlyGesture;
  if (!g) return;
  const dx = event.clientX - g.x;
  const dy = event.clientY - g.y;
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
  emit('prototypeClick', hitReadonlyAt(event.clientX, event.clientY));
}

function beginReadonlyPointer(event: PointerEvent) {
  const nodeId = hitReadonlyAt(event.clientX, event.clientY);
  readonlyGesture = { x: event.clientX, y: event.clientY, moved: false, nodeId, longFired: false };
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

function onPointerDown(event: PointerEvent) {
  // 不 preventDefault：默认行为包含启动文本划选与聚焦，拦掉预览页就选不了字、点不动输入框。
  if (event.button === 0) beginReadonlyPointer(event);
}

function onViewportDblClick(event: MouseEvent) {
  event.preventDefault();
  const id = hitReadonlyAt(event.clientX, event.clientY);
  if (id) emit('prototypeDoubleClick', id);
}

function onContextMenu(event: MouseEvent) {
  const id = hitReadonlyAt(event.clientX, event.clientY);
  const node = id ? (document.getComponentsByIds([id])[0] ?? null) : null;
  // 没配动作就放行浏览器菜单，否则用户连复制文字都做不到
  if (!shouldSwallowContextMenu(node)) return;
  event.preventDefault();
  event.stopPropagation();
  if (id) emit('prototypeContextMenu', id);
}

function onReadonlyHoverMove(event: PointerEvent) {
  if (readonlyGesture) return;
  const cx = event.clientX;
  const cy = event.clientY;
  if (readonlyHoverRaf) return;
  readonlyHoverRaf = requestAnimationFrame(() => {
    readonlyHoverRaf = 0;
    const id = hitReadonlyAt(cx, cy);
    if (id === readonlyHoverId) return;
    readonlyHoverId = id;
    emit('prototypeHover', id);
  });
}

function onReadonlyPointerLeave() {
  if (readonlyHoverId == null) return;
  readonlyHoverId = null;
  emit('prototypeHover', null);
}

function nodeIdFromEventTarget(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest('[data-node-id]');
  if (!(el instanceof HTMLElement)) return null;
  return el.dataset.nodeId ?? null;
}

function onReadonlyFocusIn(event: FocusEvent) {
  const id = nodeIdFromEventTarget(event.target);
  if (id) emit('prototypeForm', id, 'focus');
}

function onReadonlyFocusOut(event: FocusEvent) {
  const id = nodeIdFromEventTarget(event.target);
  if (id) emit('prototypeForm', id, 'blur');
}

function onReadonlyChange(event: Event) {
  const id = nodeIdFromEventTarget(event.target);
  if (id) emit('prototypeForm', id, 'change');
}

function onReadonlyInput(event: Event) {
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
    return;
  }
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

// 滚轮：运行态禁缩放/平移，但业务组件内部的可滚动层要放行，否则整棵列表滚不动。
const WHEEL_SCROLL_OVERFLOW = new Set(['auto', 'scroll', 'overlay']);

function wheelHitsScrollable(event: WheelEvent): boolean {
  const boundary = viewportEl.value;
  const target = event.target;
  if (!boundary || !(target instanceof Element) || !boundary.contains(target)) return false;
  const vertical = Math.abs(event.deltaY) >= Math.abs(event.deltaX);
  for (let node: Element | null = target; node && node !== boundary; node = node.parentElement) {
    if (node instanceof HTMLElement) {
      const overflow = getComputedStyle(node).getPropertyValue(vertical ? 'overflow-y' : 'overflow-x');
      if (WHEEL_SCROLL_OVERFLOW.has(overflow)) {
        const rest = vertical ? node.scrollHeight - node.clientHeight : node.scrollWidth - node.clientWidth;
        if (rest > 0) return true;
      }
    }
  }
  return false;
}

function handleWheel(event: WheelEvent) {
  if (event.ctrlKey || event.metaKey || !wheelHitsScrollable(event)) event.preventDefault();
}

let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  const el = viewportEl.value;
  if (!el) return;
  el.addEventListener('wheel', handleWheel, { passive: false });
  viewport.setSize({ width: el.clientWidth, height: el.clientHeight });
  resizeObserver = new ResizeObserver(entries => {
    const rect = entries[0]?.contentRect;
    const width = rect && rect.width > 0 ? rect.width : el.clientWidth;
    const height = rect && rect.height > 0 ? rect.height : el.clientHeight;
    viewport.setSize({ width, height });
    viewportRectCache = null;
  });
  resizeObserver.observe(el);
  bindReadonlyHover(true);
});

onBeforeUnmount(() => {
  if (renderBatchRaf) cancelAnimationFrame(renderBatchRaf);
  renderBatchRaf = 0;
  resizeObserver?.disconnect();
  resizeObserver = null;
  viewportEl.value?.removeEventListener('wheel', handleWheel);
  bindReadonlyHover(false);
  clearReadonlyLongTimer();
  readonlyGesture = null;
  window.removeEventListener('pointermove', onReadonlyMove);
  window.removeEventListener('pointerup', onReadonlyUp);
});
</script>

<template>
  <div
    ref="viewportEl"
    class="studio-viewport is-readonly"
    @pointerdown="onPointerDown"
    @dblclick="onViewportDblClick"
    @contextmenu="onContextMenu"
  >
    <div class="studio-world" :style="worldStyle">
      <!-- 背景层必须排在节点之前：它属于画布内容，要随缩放平移与节点严格同步 -->
      <CanvasBackground
        :background="document.effectiveBackground"
        :width="canvasSize.width"
        :height="canvasSize.height"
        :zoom="viewport.view.zoom"
      />

      <DomNode
        v-for="node in renderNodes"
        :key="node.id"
        :node="node"
        :zoom="viewport.view.zoom"
        :selected="false"
        :marquee-hit="false"
        :revision="nodeRevisionFor(node)"
        readonly
        :select-blocked="inheritOf(inheritById, node.id).selectBlocked"
        :drag-blocked="inheritOf(inheritById, node.id).dragBlocked"
      />
    </div>
  </div>
</template>
