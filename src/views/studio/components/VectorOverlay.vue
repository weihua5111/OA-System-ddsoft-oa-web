<script setup lang="ts">
/**
 * 矢量路径编辑覆盖层（文档 07 §1.2 / M9 二期）。
 *
 * 依赖：stores/vectorEdit、document、viewport、core/geom
 * 被依赖：CanvasDom.vue
 * 约束：
 *   1. 挂在 .world 之外，锚点尺寸是屏幕像素，不随缩放变粗。
 *   2. 锚点拖拽只用 pointer + setPointerCapture，不引入拖拽库。
 *   3. pointerup 才提交 schema（一条撤销）；拖动中只改本层与节点 path 的 d。
 *   4. move/up 挂 window：capture 后事件不一定冒泡到 svg。
 * 20260918-chenweihua
 * 20260924-chenweihua：端点三态视觉 + 双击轮换（D3.20）；钢笔橡皮筋预览。
 */

import { computed, onBeforeUnmount, ref } from 'vue';
import { worldToLocal } from '../core/coords';
import { closestPoint } from '../core/geom/bezier';
import { worldToLocalPoint } from '../core/geom/bool';
import {
  cloneSubPath,
  cycleAnchorKind,
  dragHandle,
  insertAnchor,
  mapAnchorsInSub,
  resolveAnchorKind
} from '../core/geom/pathEdit';
import { subPathToCubics } from '../core/geom/pathFlat';
import { subPathsToD } from '../core/geom/pathSvg';
import { nodeRegistry } from '../engine/dom/nodeRegistry';
import { useDocumentStore } from '../stores/document';
import { useVectorEditStore } from '../stores/vectorEdit';
import { useViewportStore } from '../stores/viewport';
import type { Point } from '../types/geometry';
import type { SubPath, VectorNode } from '../types/schema';

const props = defineProps<{
  toWorld: (event: PointerEvent) => Point;
}>();

defineOptions({ name: 'StudioVectorOverlay' });

const document = useDocumentStore();
const viewport = useViewportStore();
const vectorEdit = useVectorEditStore();

const draft = ref<SubPath[] | null>(null);
const draftTick = ref(0);
/** 钢笔追加预览：光标世界坐标。20260924-chenweihua（D3.20） */
const penCursor = ref<Point | null>(null);

const node = computed(() => {
  const id = vectorEdit.nodeId;
  if (!id) return null;
  const found = document.currentPage?.components.find(item => item.id === id);
  if (!found || found.type !== 'vector') return null;
  return found as VectorNode;
});

const subs = computed(() => {
  // 空读取：只用于把 draftTick 登记为本 computed 的依赖（钢笔追加后重算子路径）
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  draftTick.value;
  return draft.value ?? node.value?.subPaths ?? [];
});

interface HandleView {
  key: string;
  kind: 'anchor' | 'in' | 'out';
  subIndex: number;
  anchorId: string;
  x: number;
  y: number;
  selected: boolean;
  /** 仅锚点：角点/平滑/对称外形 */
  anchorKind?: 'corner' | 'smooth' | 'symmetric';
  lineX?: number;
  lineY?: number;
}

function screenOf(local: Point, host: VectorNode): Point {
  const world = {
    x: host.left + local.x,
    y: host.top + local.y
  };
  if (host.rotate) {
    const rad = (host.rotate * Math.PI) / 180;
    const cx = host.left + host.width / 2;
    const cy = host.top + host.height / 2;
    const dx = local.x - host.width / 2;
    const dy = local.y - host.height / 2;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    world.x = cx + dx * cos - dy * sin;
    world.y = cy + dx * sin + dy * cos;
  }
  return worldToLocal(world, viewport.view);
}

const handles = computed<HandleView[]>(() => {
  const host = node.value;
  if (!host) return [];
  const selected = new Set(vectorEdit.anchorIds);
  const out: HandleView[] = [];
  subs.value.forEach((sub, subIndex) => {
    for (const anchor of sub.anchors) {
      const p = screenOf(anchor, host);
      out.push({
        key: anchor.id,
        kind: 'anchor',
        subIndex,
        anchorId: anchor.id,
        x: p.x,
        y: p.y,
        selected: selected.has(anchor.id),
        anchorKind: resolveAnchorKind(anchor)
      });
      if (selected.has(anchor.id) && anchor.hIn) {
        const h = screenOf({ x: anchor.x + anchor.hIn.x, y: anchor.y + anchor.hIn.y }, host);
        out.push({
          key: `${anchor.id}:in`,
          kind: 'in',
          subIndex,
          anchorId: anchor.id,
          x: h.x,
          y: h.y,
          selected: false,
          lineX: p.x,
          lineY: p.y
        });
      }
      if (selected.has(anchor.id) && anchor.hOut) {
        const h = screenOf({ x: anchor.x + anchor.hOut.x, y: anchor.y + anchor.hOut.y }, host);
        out.push({
          key: `${anchor.id}:out`,
          kind: 'out',
          subIndex,
          anchorId: anchor.id,
          x: h.x,
          y: h.y,
          selected: false,
          lineX: p.x,
          lineY: p.y
        });
      }
    }
  });
  return out;
});

/** 钢笔橡皮筋：末锚点 → 光标。20260924-chenweihua（D3.20） */
const penRubber = computed(() => {
  if (!vectorEdit.penArmed || !penCursor.value || !node.value) return null;
  const sub = node.value.subPaths[0];
  const last = sub?.anchors[sub.anchors.length - 1];
  if (!last) return null;
  const a = screenOf(last, node.value);
  const b = worldToLocal(penCursor.value, viewport.view);
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
});

function paintPath(subPaths: SubPath[]) {
  const id = vectorEdit.nodeId;
  if (!id) return;
  const el = nodeRegistry.get(id);
  const path = el?.querySelector('path');
  if (path) path.setAttribute('d', subPathsToD(subPaths));
}

let drag: {
  kind: 'anchor' | 'in' | 'out';
  anchorId: string;
  subIndex: number;
  originX: number;
  originY: number;
  start: Point;
  alt: boolean;
  pointerId: number;
  target: Element;
} | null = null;

function detachDragListeners() {
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('pointerup', onUp);
  window.removeEventListener('pointercancel', onUp);
}

function onDown(event: PointerEvent, item: HandleView) {
  const host = node.value;
  if (!host || event.button !== 0) return;
  event.stopPropagation();
  event.preventDefault();
  const target = event.currentTarget as Element;
  target.setPointerCapture(event.pointerId);
  if (item.kind === 'anchor') {
    vectorEdit.selectAnchor(item.anchorId, event.shiftKey ? 'add' : event.altKey ? 'remove' : 'replace');
  }
  const sub = host.subPaths[item.subIndex];
  const anchor = sub?.anchors.find(a => a.id === item.anchorId);
  if (!anchor) return;
  draft.value = host.subPaths.map(cloneSubPath);
  const origin =
    item.kind === 'anchor'
      ? { x: anchor.x, y: anchor.y }
      : item.kind === 'in'
        ? (anchor.hIn ?? { x: 0, y: 0 })
        : (anchor.hOut ?? { x: 0, y: 0 });
  drag = {
    kind: item.kind,
    anchorId: item.anchorId,
    subIndex: item.subIndex,
    originX: origin.x,
    originY: origin.y,
    start: props.toWorld(event),
    alt: event.altKey,
    pointerId: event.pointerId,
    target
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

function onMove(event: PointerEvent) {
  if (!drag || !draft.value || !node.value) return;
  if (event.pointerId !== drag.pointerId) return;
  const now = props.toWorld(event);
  const host = node.value;
  const a = worldToLocalPoint(drag.start, host);
  const b = worldToLocalPoint(now, host);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sub = draft.value[drag.subIndex];
  const idx = sub?.anchors.findIndex(item => item.id === drag!.anchorId) ?? -1;
  if (!sub || idx < 0) return;
  const anchor = sub.anchors[idx];
  if (drag.kind === 'anchor') {
    anchor.x = drag.originX + dx;
    anchor.y = drag.originY + dy;
  } else {
    const offset = { x: drag.originX + dx, y: drag.originY + dy };
    sub.anchors[idx] = dragHandle(anchor, drag.kind === 'in' ? 'in' : 'out', offset, drag.alt || event.altKey);
  }
  draftTick.value += 1;
  paintPath(draft.value);
}

function onUp(event: PointerEvent) {
  if (!drag) return;
  if (event.pointerId !== drag.pointerId) return;
  try {
    drag.target.releasePointerCapture(drag.pointerId);
  } catch {
    /* 捕获已释放 */
  }
  detachDragListeners();
  const id = vectorEdit.nodeId;
  const next = draft.value;
  drag = null;
  draft.value = null;
  if (id && next) document.commitVectorPaths(id, next.map(cloneSubPath));
}

/** 双击锚点：轮换角点/平滑/对称（文档 07 §1.2.2）。20260924-chenweihua（D3.20） */
function onAnchorDblClick(event: MouseEvent, item: HandleView) {
  event.stopPropagation();
  event.preventDefault();
  const host = node.value;
  if (!host || item.kind !== 'anchor') return;
  const ids = new Set([item.anchorId]);
  const next = host.subPaths.map(sub =>
    mapAnchorsInSub(sub, ids, (anchor, prev, nextA) => cycleAnchorKind(anchor, { prev, next: nextA }))
  );
  document.commitVectorPaths(host.id, next);
  vectorEdit.selectAnchor(item.anchorId, 'replace');
}

function onDblClick(event: MouseEvent) {
  const host = node.value;
  if (!host) return;
  if ((event.target as Element).closest?.('.studio-vector-anchor')) return;
  const local = worldToLocalPoint(props.toWorld(event as unknown as PointerEvent), host);
  const tol = 8 / viewport.view.zoom;
  let bestSub = -1;
  let bestSeg = -1;
  let bestT = 0;
  let bestDist = Infinity;
  host.subPaths.forEach((sub, subIndex) => {
    const segs = subPathToCubics(sub);
    segs.forEach((seg, segIndex) => {
      const hit = closestPoint(seg, local, 24);
      if (hit.dist <= tol && hit.dist < bestDist) {
        bestDist = hit.dist;
        bestSub = subIndex;
        bestSeg = segIndex;
        bestT = hit.t;
      }
    });
  });
  if (bestSub < 0) return;
  event.stopPropagation();
  const current = host.subPaths.map(cloneSubPath);
  current[bestSub] = insertAnchor(current[bestSub], bestSeg, bestT);
  document.commitVectorPaths(host.id, current);
}

function onOverlayPointerMove(event: PointerEvent) {
  if (!vectorEdit.penArmed || !vectorEdit.nodeId) {
    if (penCursor.value) penCursor.value = null;
    return;
  }
  penCursor.value = props.toWorld(event);
}

function onOverlayPointerLeave() {
  penCursor.value = null;
}

onBeforeUnmount(() => {
  detachDragListeners();
  drag = null;
  penCursor.value = null;
});
</script>

<template>
  <svg
    v-if="node"
    class="studio-vector-overlay"
    @dblclick="onDblClick"
    @pointermove="onOverlayPointerMove"
    @pointerleave="onOverlayPointerLeave"
  >
    <line
      v-if="penRubber"
      class="studio-vector-pen-preview"
      :x1="penRubber.x1"
      :y1="penRubber.y1"
      :x2="penRubber.x2"
      :y2="penRubber.y2"
    />
    <g v-for="item in handles" :key="item.key">
      <line
        v-if="item.lineX != null"
        class="studio-vector-handle-line"
        :x1="item.lineX"
        :y1="item.lineY"
        :x2="item.x"
        :y2="item.y"
      />
      <!-- 角点方 / 平滑圆 / 对称菱。20260924-chenweihua（D3.20） -->
      <rect
        v-if="item.kind === 'anchor' && item.anchorKind === 'corner'"
        class="studio-vector-anchor"
        :class="{ 'is-selected': item.selected }"
        :x="item.x - 3"
        :y="item.y - 3"
        width="6"
        height="6"
        @pointerdown="onDown($event, item)"
        @dblclick="onAnchorDblClick($event, item)"
      />
      <circle
        v-else-if="item.kind === 'anchor' && item.anchorKind === 'smooth'"
        class="studio-vector-anchor is-smooth"
        :class="{ 'is-selected': item.selected }"
        :cx="item.x"
        :cy="item.y"
        r="3.5"
        @pointerdown="onDown($event, item)"
        @dblclick="onAnchorDblClick($event, item)"
      />
      <rect
        v-else-if="item.kind === 'anchor'"
        class="studio-vector-anchor is-symmetric"
        :class="{ 'is-selected': item.selected }"
        :x="item.x - 3"
        :y="item.y - 3"
        width="6"
        height="6"
        :transform="`rotate(45 ${item.x} ${item.y})`"
        @pointerdown="onDown($event, item)"
        @dblclick="onAnchorDblClick($event, item)"
      />
      <circle
        v-else
        class="studio-vector-handle"
        :cx="item.x"
        :cy="item.y"
        r="3.5"
        @pointerdown="onDown($event, item)"
      />
    </g>
  </svg>
</template>
