<script setup lang="ts">
/**
 * 右下角迷你地图：内容概览 + 视口框，点击/拖拽把该点移到视口中心，可折叠。
 * 20260919-chenweihua
 */

import { onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useDocumentStore, useViewportStore } from '../stores';
import { contentBounds, minimapPointToWorld, minimapTransform, unionBounds, worldViewport } from '../core/minimap/map';
import { buildInheritMap, inheritOf } from '../core/lockHideInherit';
import type { ComponentSchema } from '../types/schema';

defineOptions({ name: 'StudioMinimap' });

const MAP_W = 200;
const MAP_H = 132;

const document = useDocumentStore();
const viewport = useViewportStore();
const { version } = storeToRefs(document);
/** 默认收起：小地图只是辅助概览，首屏先让出画布。20260930-chenweihua */
const collapsed = ref(true);
const canvasRef = ref<HTMLCanvasElement | null>(null);
let dragging = false;

function fillOf(node: ComponentSchema): string {
  const fill = node.style?.fill;
  if (fill && fill.type === 'solid' && typeof fill.color === 'string') return fill.color;
  if (node.type === 'frame') return 'rgba(76,111,255,0.12)';
  if (node.type === 'text') return 'rgba(31,35,40,0.45)';
  if (node.type === 'table') return 'rgba(76,111,255,0.22)';
  return 'rgba(31,35,40,0.16)';
}

function visibleNodes(): ComponentSchema[] {
  const inherit = buildInheritMap(document.displayComponents);
  return document.displayComponents.filter(node => !inheritOf(inherit, node.id).effectiveHidden);
}

function draw() {
  const canvas = canvasRef.value;
  if (!canvas || collapsed.value) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const bw = Math.round(MAP_W * dpr);
  const bh = Math.round(MAP_H * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const nodes = visibleNodes();
  const vb = worldViewport(viewport.view, viewport.size);
  const xform = minimapTransform(unionBounds(contentBounds(nodes), vb), bw, bh, 8 * dpr);
  const dark = canvas.closest('.studio-app')?.getAttribute('data-theme') === 'dark';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, bw, bh);
  ctx.fillStyle = dark ? '#1e1e1e' : '#fbfcfd';
  ctx.fillRect(0, 0, bw, bh);

  for (const node of nodes) {
    if (node.type === 'connector') {
      const ax = node.left + (node.from?.x ?? 0);
      const ay = node.top + (node.from?.y ?? 0);
      const bx = node.left + (node.to?.x ?? node.width);
      const by = node.top + (node.to?.y ?? node.height);
      ctx.strokeStyle = node.style?.stroke?.color ?? '#64748b';
      ctx.lineWidth = Math.max(1, dpr);
      ctx.beginPath();
      ctx.moveTo(xform.ox + ax * xform.scale, xform.oy + ay * xform.scale);
      ctx.lineTo(xform.ox + bx * xform.scale, xform.oy + by * xform.scale);
      ctx.stroke();
      continue;
    }
    const x = xform.ox + node.left * xform.scale;
    const y = xform.oy + node.top * xform.scale;
    const w = Math.max(node.width * xform.scale, 1);
    const h = Math.max(node.height * xform.scale, 1);
    if (node.type === 'frame') {
      ctx.strokeStyle = 'rgba(76,111,255,0.7)';
      ctx.lineWidth = Math.max(1, dpr);
      ctx.strokeRect(x, y, w, h);
    } else if (node.type === 'text') {
      ctx.fillStyle = fillOf(node);
      ctx.fillRect(x, y, w, Math.min(h, 2 * dpr));
    } else {
      ctx.fillStyle = fillOf(node);
      ctx.fillRect(x, y, w, h);
    }
  }

  const vx = xform.ox + vb.left * xform.scale;
  const vy = xform.oy + vb.top * xform.scale;
  const vw = Math.max(vb.width * xform.scale, 3 * dpr);
  const vh = Math.max(vb.height * xform.scale, 3 * dpr);
  ctx.fillStyle = 'rgba(76,111,255,0.12)';
  ctx.fillRect(vx, vy, vw, vh);
  ctx.strokeStyle = '#4c6fff';
  ctx.lineWidth = 1.5 * dpr;
  ctx.strokeRect(vx, vy, vw, vh);
}

function canvasPoint(event: PointerEvent): { x: number; y: number } | null {
  const canvas = canvasRef.value;
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height
  };
}

function jump(event: PointerEvent) {
  const canvas = canvasRef.value;
  const pt = canvasPoint(event);
  if (!canvas || !pt) return;
  const dpr = window.devicePixelRatio || 1;
  const nodes = visibleNodes();
  const vb = worldViewport(viewport.view, viewport.size);
  const xform = minimapTransform(unionBounds(contentBounds(nodes), vb), canvas.width, canvas.height, 8 * dpr);
  const world = minimapPointToWorld(pt.x, pt.y, xform);
  viewport.centerOn(world.x, world.y);
}

function onDown(event: PointerEvent) {
  const canvas = canvasRef.value;
  if (!canvas) return;
  dragging = true;
  canvas.setPointerCapture(event.pointerId);
  jump(event);
  event.stopPropagation();
  event.preventDefault();
}

function onMove(event: PointerEvent) {
  if (!dragging) return;
  jump(event);
}

function onUp(event: PointerEvent) {
  dragging = false;
  const canvas = canvasRef.value;
  if (!canvas) return;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
}

watch(
  [
    version,
    () => viewport.view.x,
    () => viewport.view.y,
    () => viewport.view.zoom,
    () => viewport.size.width,
    () => viewport.size.height,
    collapsed
  ],
  () => draw(),
  { flush: 'post' }
);

onMounted(() => draw());
</script>

<template>
  <div class="studio-minimap" :class="{ 'is-collapsed': collapsed }" @pointerdown.stop @wheel.stop>
    <button
      type="button"
      class="studio-minimap__toggle"
      :title="collapsed ? '展开迷你地图' : '折叠迷你地图'"
      @click="collapsed = !collapsed"
    >
      <span :class="collapsed ? 'i-lucide-map' : 'i-lucide-chevron-down'" />
    </button>
    <canvas
      v-show="!collapsed"
      ref="canvasRef"
      class="studio-minimap__canvas"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />
  </div>
</template>

<style scoped>
.studio-minimap {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  pointer-events: auto;
}

.studio-minimap__toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--st-text);
  cursor: pointer;
  background: var(--st-bg);
  border: 1px solid var(--st-border);
  border-radius: 6px;
}

.studio-minimap__canvas {
  width: 200px;
  height: 132px;
  cursor: crosshair;
  background: var(--st-bg);
  border: 1px solid var(--st-border);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgb(0 0 0 / 12%);
}
</style>
