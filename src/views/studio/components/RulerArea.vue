<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 双标尺容器：顶/左标尺 + 单位角块 + 从标尺拖出参考线。
 *
 * 依赖：engine/dom/RulerCanvas.vue、stores/prefs|viewport|guides、core/coords
 * 被依赖：editor/index.vue
 * 约束：标尺只读 viewport；拖线写 transient，松手才落 document。
 */

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import RulerCanvas from '../engine/dom/RulerCanvas.vue';
import { clientToWorld } from '../core/coords';
import { nextUnit } from '../core/unit';
import { useGuidesStore, usePrefsStore, useViewportStore } from '../stores';
import type { Axis } from '../types/geometry';

defineOptions({ name: 'StudioRulerArea' });

const prefs = usePrefsStore();
const viewport = useViewportStore();
const guides = useGuidesStore();

const rootEl = ref<HTMLElement | null>(null);
const viewportSlotEl = ref<HTMLElement | null>(null);
const pointerLocal = ref<{ x: number; y: number } | null>(null);

const visible = computed(() => prefs.prefs.rulerVisible);
const thickness = computed(() => (visible.value ? prefs.prefs.rulerThickness : 0));

const areaStyle = computed(() => ({
  '--ruler-thickness': `${thickness.value}px`
}));

function cycleUnit() {
  prefs.updatePrefs({ unit: nextUnit(prefs.prefs.unit) });
}

/** 视口元素（slot 内 .studio-viewport）用于坐标换算 */
function viewportBox(): DOMRect | null {
  const host = viewportSlotEl.value;
  if (!host) return null;
  const vp = host.querySelector('.studio-viewport');
  return (vp instanceof HTMLElement ? vp : host).getBoundingClientRect();
}

function onPointerMoveTrack(event: PointerEvent) {
  const box = viewportBox();
  if (!box) {
    pointerLocal.value = null;
    return;
  }
  pointerLocal.value = {
    x: event.clientX - box.left,
    y: event.clientY - box.top
  };
}

function onPointerLeaveTrack() {
  pointerLocal.value = null;
}

/**
 * 从标尺拖出参考线。
 * 取消条件（对齐 Figma）：从未进入画布，或松手时指针又回到对应标尺条带（视口外）。
 * 进入过画布并在画布内松手 → 必定落库；位置用拖动中的 transient，避免松手瞬间坐标抖动。
 */
let creating: {
  axis: Axis;
  pointerId: number;
  /** 指针是否已进入视口（local≥0） */
  enteredCanvas: boolean;
  captureEl: HTMLElement | null;
} | null = null;

function startCreate(axis: Axis, event: PointerEvent) {
  if (event.button !== 0) return;
  if (!prefs.prefs.guidesVisible) return;
  event.preventDefault();

  const box = viewportBox();
  if (!box) return;

  const target = event.currentTarget;
  const captureEl = target instanceof HTMLElement ? target : null;
  if (captureEl) {
    try {
      captureEl.setPointerCapture(event.pointerId);
    } catch {
      // 部分环境不支持 capture，仍靠 window 监听
    }
  }

  creating = { axis, pointerId: event.pointerId, enteredCanvas: false, captureEl };
  const world = clientToWorld({ x: event.clientX, y: event.clientY }, box, viewport.view);
  const position = axis === 'x' ? world.x : world.y;
  guides.setTransient({ axis, position, id: null, copying: false });
  window.addEventListener('pointermove', onCreateMove);
  window.addEventListener('pointerup', onCreateUp);
  window.addEventListener('pointercancel', onCreateUp);
}

function onCreateMove(event: PointerEvent) {
  if (!creating || event.pointerId !== creating.pointerId) return;
  const box = viewportBox();
  if (!box) return;
  const localX = event.clientX - box.left;
  const localY = event.clientY - box.top;
  // 进入视口内侧即视为有效拖出（不再用「距边缘 4px」误杀）
  if (creating.axis === 'y' && localY >= 0) creating.enteredCanvas = true;
  if (creating.axis === 'x' && localX >= 0) creating.enteredCanvas = true;

  const world = clientToWorld({ x: event.clientX, y: event.clientY }, box, viewport.view);
  const position = creating.axis === 'x' ? world.x : world.y;
  guides.setTransient({ axis: creating.axis, position, id: null, copying: false });
}

/** 松手时指针是否仍在发起轴的标尺条带上（视口之外） */
function isOverOriginRuler(event: PointerEvent, axis: Axis, box: DOMRect): boolean {
  if (axis === 'y') return event.clientY < box.top;
  return event.clientX < box.left;
}

function onCreateUp(event: PointerEvent) {
  if (!creating || event.pointerId !== creating.pointerId) return;
  const { axis, enteredCanvas, captureEl } = creating;
  creating = null;
  window.removeEventListener('pointermove', onCreateMove);
  window.removeEventListener('pointerup', onCreateUp);
  window.removeEventListener('pointercancel', onCreateUp);
  if (captureEl) {
    try {
      captureEl.releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
  }

  const box = viewportBox();
  const tr = guides.transient;
  // 位置以拖动中最后一帧为准，避免 pointerup 落在标尺上时坐标跳回
  const position = tr && tr.axis === axis ? tr.position : 0;
  const overRuler = !box || isOverOriginRuler(event, axis, box);
  const cancel = !enteredCanvas || overRuler;
  guides.commitCreate(axis, position, cancel);
}

/** 双击标尺空白处：在该位置创建参考线 */
function onRulerDblClick(axis: Axis, event: MouseEvent) {
  if (!prefs.prefs.guidesVisible) return;
  const box = viewportBox();
  if (!box) return;
  const world = clientToWorld({ x: event.clientX, y: event.clientY }, box, viewport.view);
  const position = axis === 'x' ? world.x : world.y;
  guides.commitCreate(axis, position, false);
}

onMounted(() => {
  window.addEventListener('pointermove', onPointerMoveTrack);
});

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointerMoveTrack);
  window.removeEventListener('pointermove', onCreateMove);
  window.removeEventListener('pointerup', onCreateUp);
  window.removeEventListener('pointercancel', onCreateUp);
});
</script>

<template>
  <div
    ref="rootEl"
    class="studio-ruler-area"
    :class="{ 'is-hidden': !visible }"
    :style="areaStyle"
    @pointerleave="onPointerLeaveTrack"
  >
    <button
      v-if="visible"
      type="button"
      class="studio-ruler-corner"
      :title="`单位：${prefs.prefs.unit}（点击切换）`"
      @click="cycleUnit"
    >
      {{ prefs.prefs.unit }}
    </button>

    <div
      v-if="visible"
      class="studio-ruler-top"
      @pointerdown="startCreate('y', $event)"
      @dblclick="onRulerDblClick('y', $event)"
    >
      <RulerCanvas orientation="top" :pointer-local="pointerLocal" />
    </div>

    <div
      v-if="visible"
      class="studio-ruler-left"
      @pointerdown="startCreate('x', $event)"
      @dblclick="onRulerDblClick('x', $event)"
    >
      <RulerCanvas orientation="left" :pointer-local="pointerLocal" />
    </div>

    <div ref="viewportSlotEl" class="studio-ruler-viewport">
      <slot />
    </div>
  </div>
</template>
