<script setup lang="ts">
// 20261218-chenweihua：会议室看房弹层（真 3D 漫游 + 实景图平移缩放，双模式）。
// 依赖：demo/types MeetingRoom、McRoomTour3D。被依赖：room-detail.vue、room.vue 深链。
// 说明：3D 模式走 three.js 程序化场景（见 McRoomTour3D）；实景图模式保留原来的合成层平移/缩放，
//       同时作为 WebGL 不可用时的回退；关闭时解绑监听，无 GPU 资源残留。
// 20261218 修复：① 原实现在 zoom=1 时把平移范围钳成 0，拖动完全无效；② 滚轮监听绑在会被指针捕获的
//       <img> 上且未显式 passive:false，鸟瞰/站立都缩不动。现改为：基准放大 1.08 留出环视余量 +
//       事件统一挂到 stage（非 passive wheel + 指针捕获），并补放大/缩小/复位按钮与键盘操作。
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import type { MeetingRoom } from '../demo/types';
import McIcon from './McIcon.vue';
import McRoomTour3D from './McRoomTour3D.vue';

const props = defineProps<{ show: boolean; room: MeetingRoom }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void }>();

defineOptions({ name: 'McRoomTour' });

type Mode = 'walk' | 'bird';
type Tab = '3d' | 'photo';

const tab = ref<Tab>('3d');
/** WebGL 不可用：锁死实景图模式 */
const glUnsupported = ref(false);
const is3d = computed(() => tab.value === '3d' && !glUnsupported.value);

const mode = ref<Mode>('walk');
const photoIndex = ref(0);
const stage = ref<HTMLDivElement | null>(null);

const walkImages = computed(() =>
  props.room.images.filter(img => img.kind === '3d' || img.kind === 'photo' || img.kind === 'floorplan')
);
const birdImage = computed(() => props.room.images.find(img => img.kind === 'bird'));
const current = computed(() =>
  mode.value === 'bird'
    ? birdImage.value || walkImages.value[0] || props.room.images[0]
    : walkImages.value[photoIndex.value] || props.room.images[0]
);

/** 基准放大：即使不缩放也留 8% 余量，保证默认状态下拖动环视/平移立即可见 */
const BASE_SCALE = 1.08;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

const zoom = ref(1);
const panX = ref(0);
const panY = ref(0);
const effScale = computed(() => zoom.value * BASE_SCALE);
const zoomPercent = computed(() => Math.round(effScale.value * 100));
const dragging = ref(false);
let lastX = 0;
let lastY = 0;

/** 平移边界：按有效缩放后的溢出量钳制，默认状态下也有 ±4% 的环视空间 */
function clampPan(): void {
  const el = stage.value;
  if (!el) return;
  const maxX = Math.max(0, ((effScale.value - 1) * el.clientWidth) / 2);
  const maxY = Math.max(0, ((effScale.value - 1) * el.clientHeight) / 2);
  panX.value = Math.min(maxX, Math.max(-maxX, panX.value));
  panY.value = Math.min(maxY, Math.max(-maxY, panY.value));
}

function resetView(): void {
  zoom.value = 1;
  panX.value = 0;
  panY.value = 0;
}

function setZoom(next: number): void {
  zoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100));
  clampPan();
}
function zoomIn(): void {
  setZoom(zoom.value + 0.25);
}
function zoomOut(): void {
  setZoom(zoom.value - 0.25);
}

function setMode(next: Mode): void {
  mode.value = next;
  resetView();
}

function setPhoto(index: number): void {
  photoIndex.value = index;
  resetView();
}

function onUnsupported(): void {
  glUnsupported.value = true;
  tab.value = 'photo';
}

/** 控制按钮不参与拖拽（缩放条/模式切换/站位切换/关闭） */
function fromControl(e: Event): boolean {
  return Boolean((e.target as HTMLElement | null)?.closest('button'));
}

function onPointerDown(e: PointerEvent): void {
  if (is3d.value || fromControl(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
  dragging.value = true;
  lastX = e.clientX;
  lastY = e.clientY;
  stage.value?.setPointerCapture?.(e.pointerId);
  e.preventDefault();
}
function onPointerMove(e: PointerEvent): void {
  if (is3d.value || !dragging.value) return;
  panX.value += e.clientX - lastX;
  panY.value += e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  clampPan();
}
function endDrag(e: PointerEvent): void {
  if (is3d.value || !dragging.value) return;
  dragging.value = false;
  if (stage.value?.hasPointerCapture?.(e.pointerId)) stage.value.releasePointerCapture(e.pointerId);
}

function onWheel(e: WheelEvent): void {
  if (is3d.value) return;
  e.preventDefault();
  const factor = e.deltaY > 0 ? 0.9 : 1.1;
  setZoom(zoom.value * factor);
}

function onDblClick(e: MouseEvent): void {
  if (is3d.value || fromControl(e)) return;
  resetView();
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    emit('update:show', false);
    return;
  }
  if (is3d.value) return;
  const step = 28;
  if (e.key === '+' || e.key === '=') {
    zoomIn();
    e.preventDefault();
  } else if (e.key === '-' || e.key === '_') {
    zoomOut();
    e.preventDefault();
  } else if (e.key === '0') {
    resetView();
    e.preventDefault();
  } else if (e.key === 'ArrowLeft') {
    panX.value -= step;
    clampPan();
    e.preventDefault();
  } else if (e.key === 'ArrowRight') {
    panX.value += step;
    clampPan();
    e.preventDefault();
  } else if (e.key === 'ArrowUp') {
    panY.value -= step;
    clampPan();
    e.preventDefault();
  } else if (e.key === 'ArrowDown') {
    panY.value += step;
    clampPan();
    e.preventDefault();
  }
}

/** 打开时挂监听（stage 是 v-if 渲染，需等 DOM 就绪）；关闭时全部解绑 */
function bindStage(): void {
  const el = stage.value;
  if (el) {
    el.addEventListener('wheel', onWheel, { passive: false });
  }
  window.addEventListener('keydown', onKeyDown);
}
function unbindStage(): void {
  stage.value?.removeEventListener('wheel', onWheel);
  window.removeEventListener('keydown', onKeyDown);
}

watch(
  () => props.show,
  show => {
    if (show) {
      tab.value = glUnsupported.value ? 'photo' : '3d';
      mode.value = 'walk';
      photoIndex.value = 0;
      resetView();
      nextTick(bindStage);
    } else {
      dragging.value = false;
      unbindStage();
    }
  },
  { immediate: true }
);
watch(
  () => props.room.id,
  () => {
    photoIndex.value = 0;
    resetView();
  }
);

onBeforeUnmount(unbindStage);
</script>

<template>
  <Teleport to="body">
    <div v-if="show" class="rt-overlay" @click.self="emit('update:show', false)">
      <!-- 主题别名在 Teleport 后脱离 .mc-app，需在弹层根节点重新挂载，否则圆角/背景等变量丢失 -->
      <div
        ref="stage"
        class="rt-stage"
        :class="{ dragging: dragging && !is3d }"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @dblclick="onDblClick"
      >
        <McRoomTour3D v-if="is3d" :room="room" @unsupported="onUnsupported" />
        <template v-else>
          <img
            v-if="current"
            class="rt-image"
            :src="current.url"
            :alt="`${room.name} ${current.name}`"
            draggable="false"
            :style="{ transform: `translate3d(${panX}px, ${panY}px, 0) scale(${effScale})` }"
            @dragstart.prevent
          />
          <div v-else class="rt-empty">该会议室暂无实景图</div>
        </template>

        <div class="rt-topbar">
          <div class="rt-title">
            <strong>{{ room.name }}</strong>
            <span>{{ is3d ? '真 3D 漫游 · 实时渲染' : '实景图 · 平移缩放' }}</span>
          </div>
          <div class="rt-tabs">
            <button :class="{ on: is3d }" :disabled="glUnsupported" @click="tab = '3d'">3D 漫游</button>
            <button :class="{ on: !is3d }" @click="tab = 'photo'">实景图</button>
          </div>
          <div class="rt-topright">
            <span v-if="!is3d" class="rt-badge">
              {{ mode === 'bird' ? '鸟瞰俯视' : '站立实景' }} · {{ zoomPercent }}%
            </span>
            <button class="rt-close" title="关闭（Esc）" @click="emit('update:show', false)">×</button>
          </div>
        </div>

        <div v-if="glUnsupported" class="rt-fallback">当前环境不支持 WebGL，已切换为实景图模式</div>

        <template v-if="!is3d">
          <div class="rt-modes">
            <button :class="{ on: mode === 'walk' }" @click="setMode('walk')">
              <McIcon name="door" :size="16" />
              站立实景
            </button>
            <button :class="{ on: mode === 'bird' }" :disabled="!birdImage" @click="setMode('bird')">
              <McIcon name="bird" :size="16" />
              鸟瞰俯视
            </button>
          </div>

          <div v-if="mode === 'walk' && walkImages.length > 1" class="rt-views">
            <span>站位</span>
            <button v-for="(img, i) in walkImages" :key="img.id" :class="{ on: i === photoIndex }" @click="setPhoto(i)">
              {{ img.name }}
            </button>
          </div>

          <div class="rt-zoom">
            <button title="缩小（-）" :disabled="zoom <= MIN_ZOOM" @click="zoomOut">−</button>
            <span class="rt-zoom-val">{{ zoomPercent }}%</span>
            <button title="放大（+）" :disabled="zoom >= MAX_ZOOM" @click="zoomIn">+</button>
            <button class="rt-reset" title="复位（0）" @click="resetView">复位</button>
          </div>

          <div class="rt-hint">
            {{
              mode === 'bird'
                ? '拖动平移 · 滚轮缩放 · 双击复位 · Esc 退出'
                : '拖动环视 · 滚轮缩放 · 双击复位 · Esc 退出'
            }}
          </div>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.rt-overlay {
  --mc-surface: rgb(var(--container-bg-color));
  --mc-layout: rgb(var(--layout-bg-color));
  --mc-text: rgb(var(--base-text-color));
  --mc-muted: rgb(var(--base-text-color) / 0.72);
  --mc-border: rgb(var(--base-text-color) / 0.12);
  --mc-radius: var(--app-radius, 10px);

  position: fixed;
  inset: 0;
  z-index: 4000;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgb(var(--base-text-color) / 0.68);
  backdrop-filter: blur(4px);
}
.rt-stage {
  position: relative;
  width: min(1180px, 96vw);
  height: min(760px, 90vh);
  border-radius: var(--mc-radius);
  overflow: hidden;
  background: var(--mc-layout);
  box-shadow: 0 24px 70px rgb(var(--base-text-color) / 0.36);
  user-select: none;
  cursor: grab;
  touch-action: none;
  overscroll-behavior: contain;
}
.rt-stage.dragging {
  cursor: grabbing;
}
.rt-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  pointer-events: none;
  transform-origin: center center;
  will-change: transform;
  image-rendering: auto;
}
.rt-empty {
  height: 100%;
  display: grid;
  place-items: center;
  color: var(--mc-muted);
  font-size: 13px;
}
.rt-topbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  background: linear-gradient(to bottom, rgb(var(--base-text-color) / 0.5), transparent);
  color: #fff;
  pointer-events: none;
}
.rt-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.rt-title strong {
  font-size: 16px;
}
.rt-title span {
  font-size: 11px;
  opacity: 0.85;
}
.rt-tabs {
  display: flex;
  gap: 4px;
  padding: 3px;
  border-radius: 16px;
  background: rgb(20 22 26 / 0.55);
  backdrop-filter: blur(6px);
  pointer-events: auto;
}
.rt-tabs button {
  padding: 5px 14px;
  border: 0;
  border-radius: 13px;
  background: transparent;
  color: rgb(255 255 255 / 0.78);
  font-size: 12px;
  cursor: pointer;
}
.rt-tabs button.on {
  background: rgb(var(--primary-color));
  color: #fff;
}
.rt-tabs button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.rt-topright {
  display: flex;
  align-items: center;
  gap: 12px;
}
.rt-badge {
  font-size: 11px;
  opacity: 0.9;
  font-variant-numeric: tabular-nums;
}
.rt-close {
  pointer-events: auto;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: rgb(var(--base-text-color) / 0.42);
  color: #fff;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
.rt-fallback {
  position: absolute;
  top: 58px;
  left: 50%;
  transform: translateX(-50%);
  padding: 5px 12px;
  border-radius: 12px;
  background: rgb(var(--base-text-color) / 0.55);
  color: #fff;
  font-size: 11px;
  pointer-events: none;
}
.rt-modes {
  position: absolute;
  left: 18px;
  bottom: 18px;
  display: flex;
  gap: 8px;
}
.rt-modes button,
.rt-views button,
.rt-zoom button {
  padding: 8px 14px;
  border: 1px solid rgb(var(--base-text-color) / 0.18);
  border-radius: 18px;
  background: rgb(var(--container-bg-color) / 0.94);
  color: var(--mc-text);
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
  backdrop-filter: blur(6px);
}
.rt-modes button.on,
.rt-views button.on {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color));
  color: #fff;
}
.rt-modes button:disabled,
.rt-zoom button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.rt-views {
  position: absolute;
  left: 18px;
  bottom: 64px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: #fff;
  text-shadow: 0 1px 3px rgb(var(--base-text-color) / 0.55);
}
.rt-views button {
  padding: 5px 11px;
  font-size: 11px;
}
.rt-zoom {
  position: absolute;
  right: 18px;
  bottom: 58px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.rt-zoom button {
  min-width: 30px;
  padding: 5px 9px;
  font-size: 13px;
  line-height: 1;
}
.rt-zoom .rt-reset {
  font-size: 11px;
}
.rt-zoom-val {
  min-width: 46px;
  text-align: center;
  font-size: 11px;
  color: #fff;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 3px rgb(var(--base-text-color) / 0.55);
}
.rt-hint {
  position: absolute;
  right: 18px;
  bottom: 18px;
  padding: 6px 10px;
  border-radius: 12px;
  background: rgb(var(--base-text-color) / 0.42);
  color: #fff;
  font-size: 11px;
  pointer-events: none;
}
@media (max-width: 700px) {
  .rt-hint {
    display: none;
  }
  .rt-stage {
    height: 82vh;
  }
  .rt-zoom {
    bottom: 18px;
    right: 12px;
  }
  .rt-modes {
    left: 12px;
    bottom: 18px;
  }
  .rt-views {
    left: 12px;
    bottom: 64px;
  }
}
</style>
