<script setup lang="ts">
/**
 * 白板模式 Canvas2D 画布壳（P1-T28-01～04）。
 *
 * 意图：与 engine/dom 互不 import；共享 stores/viewport/document/selection。
 * 能力：渲染 / 命中 / 拖移 / 双击改字 / 画笔·橡皮·激光 / 中键平移 / 滚轮缩放。
 * 20260923-chenweihua
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { clientToWorld } from '../../core/coords';
import { normalizeCells, setCell } from '../../core/table/cells';
import { getMaterial } from '../../materials';
import { useDocumentStore } from '../../stores/document';
import { useSelectionStore } from '../../stores/selection';
import { useToolStore } from '../../stores/tool';
import { useViewportStore } from '../../stores/viewport';
import type { Point } from '../../types/geometry';
import type { ComponentSchema } from '../../types/schema';
import { hitTableCell, setImageDrawReadyListener } from './draw';
import { buildHitIndex, hitNodeAt } from './hit';
import { LASER_PRUNE_INTERVAL_MS, type LaserPoint, pruneLaserTrail, pushLaserPoint } from './laserTrail';
import {
  PEN_DEFAULT_COLOR,
  PEN_DEFAULT_WIDTH,
  PEN_MAX_DRAFT_POINTS,
  fitPenStrokeToCanvas,
  flattenLocalPoints,
  shouldDiscardPenStroke,
  shouldSamplePenPoint,
  simplifyPenWorld
} from './penStroke';
import { type Canvas2DRenderer, type DraftPenStroke, type NodeOffset, createCanvas2DRenderer } from './renderer';

defineOptions({ name: 'StudioCanvas2D' });

const EDITABLE_TEXT = new Set(['sticky', 'text', 'button', 'comment', 'badge', 'tag']);
const CLICK_SLOP = 4;

const document = useDocumentStore();
const viewport = useViewportStore();
const selection = useSelectionStore();
const tool = useToolStore();
const { version } = storeToRefs(document);

const stageEl = ref<HTMLElement | null>(null);
const sceneEl = ref<HTMLCanvasElement | null>(null);
const overlayEl = ref<HTMLCanvasElement | null>(null);
const editAreaRef = ref<HTMLTextAreaElement | HTMLInputElement | null>(null);

let renderer: Canvas2DRenderer | null = null;
let hitIndex = buildHitIndex([]);
let resizeObserver: ResizeObserver | null = null;

const selectedIds = computed(() => new Set(selection.selectedIds));

const dragOffsets = new Map<string, NodeOffset>();
let dragging = false;
let dragPrimaryId: string | null = null;
let dragStartWorld = { x: 0, y: 0 };
const dragMemberStarts = new Map<string, { left: number; top: number }>();

/** 按下待决：超过 slop 才进入拖移，避免吞掉双击。20260923-chenweihua */
let press: {
  x: number;
  y: number;
  worldX: number;
  worldY: number;
  hitId: string | null;
  shiftKey: boolean;
  moved: boolean;
} | null = null;

let panning = false;
let panLastX = 0;
let panLastY = 0;

/** 画笔预览（世界点，松手再落库）。20260923-chenweihua（T28-04） */
let penDraft: Point[] | null = null;
let penColor = PEN_DEFAULT_COLOR;
let penWidth = PEN_DEFAULT_WIDTH;

/** 橡皮拖擦：先记 id 藏住，松手一次删除（单条撤销）。20260923-chenweihua */
let erasing = false;
const erasePending = new Set<string>();

/** 激光轨迹（屏幕局部）；有点时节流剪 TTL。20260923-chenweihua */
const laserTrail: LaserPoint[] = [];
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
    background: node.type === 'sticky' ? '#fef08a' : '#fff'
  };
});

function rebuildHit() {
  hitIndex = buildHitIndex(visibleNodes());
}

/** 橡皮拖中已标记删除的节点不参与绘制/命中。20260923-chenweihua */
function visibleNodes(): readonly ComponentSchema[] {
  const all = document.orderedComponents;
  if (!erasePending.size) return all;
  return all.filter(n => !erasePending.has(n.id));
}

function canvasLogicalSize(): { width: number; height: number } {
  const canvas = document.currentCanvas;
  const doc = document.doc;
  return {
    width: canvas?.width ?? doc?.width ?? 1920,
    height: canvas?.height ?? doc?.height ?? 1080
  };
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
      penDraft ? { points: penDraft, color: penColor, width: penWidth } : null,
    getLaserTrail: () => laserTrail
  });
  rebuildHit();
  renderer.requestRender();
}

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
      if (laserTrail.length) laserRaf = window.requestAnimationFrame(tick);
      return;
    }
    laserLastPruneAt = now;
    const before = laserTrail.length;
    const alive = pruneLaserTrail(laserTrail, now);
    if (before !== laserTrail.length) renderer?.requestOverlay();
    if (alive) laserRaf = window.requestAnimationFrame(tick);
  });
}

function eraseAt(world: Point) {
  const pad = 6 / Math.max(viewport.view.zoom, 0.01);
  const hit = hitNodeAt(world, visibleNodes(), hitIndex, {
    skipLocked: true,
    skipFrame: true,
    padWorld: pad
  });
  if (!hit || erasePending.has(hit.id)) return;
  erasePending.add(hit.id);
  rebuildHit();
  // 从场景抹掉已标记对象，松手再一次性进撤销。20260923-chenweihua
  renderer?.requestRender();
}

function beginPen(world: Point) {
  selection.clear();
  penDraft = [{ x: world.x, y: world.y }];
  // 与 whiteboard.pen 素材默认描边一致，避免 create() 空跑消耗 id。20260923-chenweihua
  penColor = PEN_DEFAULT_COLOR;
  penWidth = PEN_DEFAULT_WIDTH;
  renderer?.requestOverlay();
}

function movePen(world: Point) {
  if (!penDraft) return;
  const last = penDraft[penDraft.length - 1];
  if (!shouldSamplePenPoint(last, world, viewport.view.zoom)) return;
  if (penDraft.length >= PEN_MAX_DRAFT_POINTS) {
    // 超上限：原地替换末点，保持手感且不爆内存。20260923-chenweihua
    penDraft[penDraft.length - 1] = { x: world.x, y: world.y };
  } else {
    penDraft.push({ x: world.x, y: world.y });
  }
  renderer?.requestOverlay();
}

function endPen() {
  const draft = penDraft;
  penDraft = null;
  if (!draft || shouldDiscardPenStroke(draft)) {
    renderer?.requestOverlay();
    return;
  }
  const simplified = simplifyPenWorld(draft, viewport.view.zoom);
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

watch(version, () => {
  rebuildHit();
  renderer?.requestRender();
});

watch(
  () => [viewport.view.x, viewport.view.y] as const,
  () => renderer?.requestPan()
);

watch(
  () => viewport.view.zoom,
  () => renderer?.requestZoom()
);

watch(selectedIds, () => renderer?.requestOverlay(), { deep: true });

function getWorldEl(): HTMLElement | null {
  return stageEl.value;
}

function paintNudgeMarks(_lines: unknown, _gaps: unknown) {
  renderer?.requestOverlay();
}

defineExpose({ getWorldEl, paintNudgeMarks });

function beginDrag(hitId: string, world: { x: number; y: number }, shiftKey: boolean) {
  const hit = document.orderedComponents.find(n => n.id === hitId);
  if (!hit || hit.locked) return;
  if (shiftKey) selection.toggle(hit.id);
  else if (!selection.selectedIds.includes(hit.id)) selection.set([hit.id]);

  const ids = selection.selectedIds.includes(hit.id) ? [...selection.selectedIds] : [hit.id];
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
  dragPrimaryId = hit.id;
  dragStartWorld = { x: world.x, y: world.y };
  document.bringToFront(hit.id);
  renderer?.requestRenderActive(dragOffsets.keys());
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
  dragOffsets.clear();
  dragMemberStarts.clear();
  if (entries.length === 1) {
    document.commitGeometry(entries[0]!.id, entries[0]!.geometry);
  } else if (entries.length > 1) {
    document.commitGeometries(entries);
  } else {
    renderer?.requestRender();
  }
}

function startTextEdit(nodeId: string) {
  const node = document.orderedComponents.find(n => n.id === nodeId);
  if (!node || node.locked) return;
  const canEdit = EDITABLE_TEXT.has(node.type) || node.type.startsWith('shape') || typeof node.props?.text === 'string';
  if (!canEdit) return;
  editCancel = false;
  editSession.value = { nodeId, kind: 'text' };
  editDraft.value = String(node.props?.text ?? '');
  selection.set([nodeId]);
  void nextTick(() => {
    const el = editAreaRef.value;
    el?.focus();
    if (el && 'select' in el) el.select();
  });
}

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
    editSession.value = null;
    renderer?.requestRender();
    return;
  }
  const node = document.orderedComponents.find(n => n.id === session.nodeId);
  if (!node) {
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
  editCancel = true;
  editSession.value = null;
  renderer?.requestRender();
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
    beginPen(world);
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
    laserTrail.length = 0;
    pushLaserPoint(laserTrail, loc.x, loc.y, performance.now());
    renderer?.requestOverlay();
    scheduleLaserPrune();
    stageEl.value?.setPointerCapture(event.pointerId);
    return;
  }

  const hit = hitNodeAt(world, document.orderedComponents, hitIndex);
  press = {
    x: event.clientX,
    y: event.clientY,
    worldX: world.x,
    worldY: world.y,
    hitId: hit?.id ?? null,
    shiftKey: event.shiftKey,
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
    return;
  }
  if (penDraft) {
    const loc = stageLocal(event);
    if (loc) movePen(loc.world);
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
  if (press && !dragging && tool.tool === 'select' && press.hitId) {
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    if (dx * dx + dy * dy >= CLICK_SLOP * CLICK_SLOP) {
      press.moved = true;
      beginDrag(press.hitId, { x: press.worldX, y: press.worldY }, press.shiftKey);
      press = null;
    }
    return;
  }
  if (!dragging || !dragPrimaryId) return;
  const loc = stageLocal(event);
  if (!loc) return;
  const dx = loc.world.x - dragStartWorld.x;
  const dy = loc.world.y - dragStartWorld.y;
  dragMemberStarts.forEach((_, id) => {
    dragOffsets.set(id, { dx, dy });
  });
  renderer?.requestRenderActive(dragOffsets.keys());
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
    const { hitId, shiftKey, moved } = press;
    press = null;
    if (!moved) {
      if (hitId) {
        if (shiftKey) selection.toggle(hitId);
        else selection.set([hitId]);
      } else {
        selection.clear();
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

function onDblClick(event: MouseEvent) {
  if (tool.tool !== 'select') return;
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
  if (EDITABLE_TEXT.has(hit.type) || isShapePathTypeLocal(hit.type) || hit.type.startsWith('shape')) {
    // 形状也可挂 text 标签
    if (EDITABLE_TEXT.has(hit.type) || typeof hit.props?.text === 'string') {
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
  laserTrail.length = 0;
  penDraft = null;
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
  background: var(--studio-workspace-bg, var(--studio-canvas-bg, #e5e7eb));
}
.studio-canvas2d[data-tool='pen'],
.studio-canvas2d[data-tool='eraser'],
.studio-canvas2d[data-tool='laser'] {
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
