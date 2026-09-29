<script setup lang="ts">
/**
 * 图片裁剪框覆盖层（D3-3.18）。
 *
 * 依赖：stores/cropsEdit、document、viewport、core/specific/crop、core/coords
 * 被依赖：CanvasDom.vue
 * 约束：
 *   1. 挂在 .world 之外，手柄尺寸是屏幕像素，不随缩放变粗（同 VectorOverlay）。
 *   2. 拖拽只用 pointer + setPointerCapture；拖动中只改本地草稿，pointerup 才提交（一条撤销）。
 *   3. 带旋转的节点：整层按节点旋转角同轴旋转，世界位移需转回节点局部系再归一化。
 *   4. move/up 挂 window：capture 后事件不一定冒泡到本层。
 * 20260929-chenweihua
 */

import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { worldToScreenX, worldToScreenY } from '../core/coords';
import {
  type CropHandle,
  type CropRect,
  dragCropRect,
  fullCropRect,
  readImageCrop,
  worldDeltaToLocal,
  writeImageCrop
} from '../core/specific/crop';
import { useCropsEditStore } from '../stores/cropsEdit';
import { useDocumentStore } from '../stores/document';
import { useViewportStore } from '../stores/viewport';
import type { Point } from '../types/geometry';

const props = defineProps<{
  /** 事件坐标 → 世界坐标（由 CanvasDom 提供，统一换算口径） */
  toWorld: (event: PointerEvent) => Point;
}>();

defineOptions({ name: 'StudioCropOverlay' });

const document = useDocumentStore();
const viewport = useViewportStore();
const cropsEdit = useCropsEditStore();

/** 当前草稿：进入时 = 已有裁剪矩形（可重新调整）或全图。拖动中只改这里。 */
const draft = ref<CropRect>(fullCropRect());

/** 拖动会话：手柄 + 起点世界坐标 + 起点矩形 */
let session: { handle: CropHandle; startWorld: Point; startRect: CropRect } | null = null;

const host = computed(() => {
  const id = cropsEdit.nodeId;
  if (!id) return null;
  const node = document.currentPage?.components.find(item => item.id === id);
  if (!node || node.type !== 'image' || node.locked) return null;
  return node;
});

/** 进入裁剪（换节点 / 首进）时重置草稿为现状或全图 */
watch(
  () => cropsEdit.nodeId,
  () => {
    const node = host.value;
    draft.value = node ? (readImageCrop(node.props, cropsEdit.sourceIndex) ?? fullCropRect()) : fullCropRect();
  },
  { immediate: true }
);

/** 节点在世界坐标的屏幕盒（含一次缩放） */
const screenBox = computed(() => {
  const node = host.value;
  if (!node) return null;
  const view = viewport.view;
  return {
    left: worldToScreenX(node.left, view),
    top: worldToScreenY(node.top, view),
    width: node.width * view.zoom,
    height: node.height * view.zoom
  };
});

/** 整层位置：节点中心对齐 + 同轴旋转。旋转中心即节点几何中心（文档 01：es-drager 绕中心旋）。 */
const layerStyle = computed(() => {
  const node = host.value;
  const box = screenBox.value;
  if (!node || !box) return null;
  return {
    left: `${box.left + box.width / 2}px`,
    top: `${box.top + box.height / 2}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    transform: `translate(-50%, -50%) rotate(${node.rotate ?? 0}deg)`
  };
});

const frameStyle = computed(() => {
  const r = draft.value;
  return { left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` };
});

/** 手柄锚点：以 frame 为参照的百分比位置 */
type HandleKey = Exclude<CropHandle, 'move'>;
const HANDLE_ANCHOR: Record<HandleKey, { left: string; top: string }> = {
  nw: { left: '0%', top: '0%' },
  n: { left: '50%', top: '0%' },
  ne: { left: '100%', top: '0%' },
  e: { left: '100%', top: '50%' },
  se: { left: '100%', top: '100%' },
  s: { left: '50%', top: '100%' },
  sw: { left: '0%', top: '100%' },
  w: { left: '0%', top: '50%' }
};

function anchorStyle(handle: HandleKey) {
  const anchor = HANDLE_ANCHOR[handle];
  return { left: anchor.left, top: anchor.top, transform: 'translate(-50%, -50%)' };
}

function onHandleDown(handle: CropHandle, event: PointerEvent) {
  const node = host.value;
  if (!node) return;
  event.preventDefault();
  event.stopPropagation();
  const startWorld = props.toWorld(event);
  session = { handle, startWorld, startRect: { ...draft.value } };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
}

function onFrameDown(event: PointerEvent) {
  onHandleDown('move', event);
}

function onPointerMove(event: PointerEvent) {
  if (!session) return;
  const current = props.toWorld(event);
  const node = host.value;
  const dxWorld = current.x - session.startWorld.x;
  const dyWorld = current.y - session.startWorld.y;
  // 世界位移先经 R(-θ) 还原到节点局部系，再除以节点宽高归一化为 0~1 矩形增量
  const { dx, dy } = worldDeltaToLocal(dxWorld, dyWorld, node?.rotate ?? 0, node?.width ?? 1, node?.height ?? 1);
  draft.value = dragCropRect(session.startRect, session.handle, dx, dy);
}

function onPointerUp() {
  if (!session) return;
  const handle = session.handle;
  session = null;
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  const node = host.value;
  if (!node) return;
  const next = draft.value;
  const prev = readImageCrop(node.props, cropsEdit.sourceIndex);
  const changed = !prev || prev.x !== next.x || prev.y !== next.y || prev.w !== next.w || prev.h !== next.h;
  if (changed) {
    document.setNodeProps([node.id], writeImageCrop(node.props, cropsEdit.sourceIndex, next));
  }
  // 拖一次即退出；撤销栈会记「下一次进入重新调整」的入口（双击），保持非破坏语义
  cropsEdit.exit();
}

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
});
</script>

<template>
  <div v-if="host" class="studio-crop" :style="layerStyle">
    <div class="studio-crop__frame" :style="frameStyle" @pointerdown="onFrameDown">
      <button
        v-for="key in Object.keys(HANDLE_ANCHOR)"
        :key="key"
        type="button"
        class="studio-crop__handle"
        :style="anchorStyle(key as HandleKey)"
        :aria-label="`裁剪手柄 ${key}`"
        @pointerdown="onHandleDown(key as HandleKey, $event)"
      />
    </div>
  </div>
</template>
