<script setup lang="ts">
// 20261218-chenweihua：会议室真 3D 看房（three.js 程序化建模 + 站立漫游 / 鸟瞰环绕）。
// 依赖：room3d/RoomScene3D（动态 import，three 单独成片）、room3d/layout。被依赖：McRoomTour.vue。
// 约束：WebGL 不可用时抛 unsupported，由父组件回退实景图；卸载即 dispose，不留 GPU 资源与事件监听。
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { MeetingRoom } from '../demo/types';
import McIcon from './McIcon.vue';
import { HOTSPOT_Y, type Viewpoint } from './room3d/layout';
import type { RoomScene3D, TourMode } from './room3d/RoomScene3D';

const props = defineProps<{ room: MeetingRoom }>();
const emit = defineEmits<{ (e: 'ready'): void; (e: 'unsupported'): void }>();

defineOptions({ name: 'McRoomTour3D' });

const host = ref<HTMLDivElement | null>(null);
const ready = ref(false);
const mode = ref<TourMode>('walk');
const activeKey = ref('');
const viewpoints = ref<Viewpoint[]>([]);
const zoomPercent = ref(100);

const hotspotEls = new Map<string, HTMLElement>();
let scene: RoomScene3D | null = null;
let disposed = false;

function bindHotspot(key: string, el: unknown): void {
  if (el instanceof HTMLElement) hotspotEls.set(key, el);
  else hotspotEls.delete(key);
}

/** 每帧重绘后把 3D 站位投影到 DOM，并同步缩放读数 */
function syncHotspots(): void {
  if (!scene) return;
  for (const vp of viewpoints.value) {
    const el = hotspotEls.get(vp.key);
    if (el) {
      const p = scene.project({ x: vp.pos.x, y: HOTSPOT_Y, z: vp.pos.z });
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.opacity = p.visible ? '1' : '0';
      el.style.pointerEvents = p.visible ? 'auto' : 'none';
    }
  }
  zoomPercent.value = scene.zoomPercent;
}

function goTo(vp: Viewpoint): void {
  if (!scene) return;
  mode.value = 'walk';
  activeKey.value = vp.key;
  scene.goTo(vp);
}

function setMode(next: TourMode): void {
  if (!scene) return;
  mode.value = next;
  scene.setMode(next);
  if (next === 'orbit') {
    activeKey.value = '';
  } else if (!activeKey.value) {
    goTo(viewpoints.value[0]);
  }
}

function zoom(factor: number): void {
  scene?.zoomBy(factor);
}

function reset(): void {
  if (!scene) return;
  mode.value = 'walk';
  activeKey.value = viewpoints.value[0]?.key ?? '';
  scene.reset();
}

onMounted(async () => {
  const el = host.value;
  if (!el) return;
  try {
    const mod = await import('./room3d/RoomScene3D');
    if (disposed) return;
    scene = new mod.RoomScene3D(el, props.room);
    scene.onFrame = syncHotspots;
    viewpoints.value = scene.layout.viewpoints;
    activeKey.value = viewpoints.value[0]?.key ?? '';
    ready.value = true;
    emit('ready');
  } catch (err) {
    console.warn('[McRoomTour3D] WebGL 不可用，回退实景图：', err);
    emit('unsupported');
  }
});

onBeforeUnmount(() => {
  disposed = true;
  scene?.dispose();
  scene = null;
  hotspotEls.clear();
});
</script>

<template>
  <div ref="host" class="rt3d">
    <div v-if="!ready" class="rt3d-loading">正在生成 3D 场景…</div>
    <template v-else>
      <button
        v-for="vp in viewpoints"
        :key="vp.key"
        :ref="el => bindHotspot(vp.key, el)"
        class="rt3d-hotspot"
        :class="{ on: vp.key === activeKey }"
        @click="goTo(vp)"
      >
        {{ vp.name }}
      </button>

      <div class="rt3d-bar">
        <button :class="{ on: mode === 'walk' }" @click="setMode('walk')">
          <McIcon name="door" :size="16" />
          站立漫游
        </button>
        <button :class="{ on: mode === 'orbit' }" @click="setMode('orbit')">
          <McIcon name="bird" :size="16" />
          鸟瞰环绕
        </button>
      </div>

      <div class="rt3d-zoom">
        <button title="缩小" @click="zoom(0.88)">−</button>
        <span class="rt3d-zoom-val">{{ zoomPercent }}%</span>
        <button title="放大" @click="zoom(1.14)">+</button>
        <button class="rt3d-reset" title="复位" @click="reset">复位</button>
      </div>

      <div class="rt3d-hint">
        {{ mode === 'walk' ? '拖动环视 · 点击地面行走 · WASD 移动 · 滚轮调视角' : '拖动环绕 · 滚轮推拉 · Esc 退出' }}
      </div>
    </template>
  </div>
</template>

<style scoped>
.rt3d {
  position: absolute;
  inset: 0;
}
:deep(.rt3d-canvas) {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
}
:deep(.rt3d-canvas:active) {
  cursor: grabbing;
}
.rt3d-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: rgb(var(--base-text-color) / 0.72);
  font-size: 13px;
}
.rt3d-hotspot {
  position: absolute;
  top: 0;
  left: 0;
  padding: 5px 11px;
  border: 1px solid rgb(255 255 255 / 0.55);
  border-radius: 14px;
  background: rgb(20 22 26 / 0.62);
  color: #fff;
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
  backdrop-filter: blur(6px);
  will-change: transform, opacity;
  transition: opacity 0.2s ease;
}
.rt3d-hotspot::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  width: 1px;
  height: 14px;
  background: rgb(255 255 255 / 0.7);
}
.rt3d-hotspot.on {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color));
}
.rt3d-bar {
  position: absolute;
  left: 18px;
  bottom: 18px;
  display: flex;
  gap: 8px;
}
.rt3d-bar button,
.rt3d-zoom button {
  padding: 8px 14px;
  border: 1px solid rgb(var(--base-text-color) / 0.18);
  border-radius: 18px;
  background: rgb(var(--container-bg-color) / 0.94);
  color: rgb(var(--base-text-color));
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
  backdrop-filter: blur(6px);
}
.rt3d-bar button.on {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color));
  color: #fff;
}
.rt3d-zoom {
  position: absolute;
  right: 18px;
  bottom: 58px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.rt3d-zoom button {
  min-width: 30px;
  padding: 5px 9px;
  font-size: 13px;
  line-height: 1;
}
.rt3d-zoom .rt3d-reset {
  font-size: 11px;
}
.rt3d-zoom-val {
  min-width: 46px;
  text-align: center;
  color: #fff;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 3px rgb(var(--base-text-color) / 0.55);
}
.rt3d-hint {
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
  .rt3d-hint {
    display: none;
  }
  .rt3d-bar {
    left: 12px;
    bottom: 18px;
  }
  .rt3d-zoom {
    right: 12px;
    bottom: 18px;
  }
}
</style>
