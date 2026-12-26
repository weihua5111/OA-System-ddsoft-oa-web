<script setup lang="ts">
/**
 * 画布缩略图：展示节点与视口位置，点击跳转到对应画布区域。20261223-chenweihua
 */
import { computed } from 'vue';
import type { EditorNode } from '../types';
import { NODE_WIDTH } from '../types';
import { nodeMeta } from '../registry';

const props = defineProps<{
  nodes: EditorNode[];
  viewport: { x: number; y: number; zoom: number };
  viewWidth: number;
  viewHeight: number;
}>();

const emit = defineEmits<{ jump: [point: { x: number; y: number }] }>();

const MAP_W = 176;
const MAP_H = 108;
const PAD = 8;

const bounds = computed(() => {
  const zoom = props.viewport.zoom || 1;
  const vx = -props.viewport.x / zoom;
  const vy = -props.viewport.y / zoom;
  const vw = props.viewWidth / zoom || 800;
  const vh = props.viewHeight / zoom || 600;
  let minX = vx;
  let minY = vy;
  let maxX = vx + vw;
  let maxY = vy + vh;
  for (const node of props.nodes) {
    minX = Math.min(minX, node.x - 30);
    minY = Math.min(minY, node.y - 30);
    maxX = Math.max(maxX, node.x + NODE_WIDTH + 30);
    maxY = Math.max(maxY, node.y + 120);
  }
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const scale = Math.min((MAP_W - PAD * 2) / width, (MAP_H - PAD * 2) / height);
  const offsetX = (MAP_W - width * scale) / 2;
  const offsetY = (MAP_H - height * scale) / 2;
  return { minX, minY, width, height, scale, offsetX, offsetY, vx, vy, vw, vh };
});

function cx(x: number): number {
  return bounds.value.offsetX + (x - bounds.value.minX) * bounds.value.scale;
}
function cy(y: number): number {
  return bounds.value.offsetY + (y - bounds.value.minY) * bounds.value.scale;
}

const viewBoxRect = computed(() => ({
  x: cx(bounds.value.vx),
  y: cy(bounds.value.vy),
  width: Math.max(8, bounds.value.vw * bounds.value.scale),
  height: Math.max(6, bounds.value.vh * bounds.value.scale)
}));

function onJump(event: MouseEvent): void {
  const svg = event.currentTarget as SVGSVGElement | null;
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  const px = event.clientX - rect.left - bounds.value.offsetX;
  const py = event.clientY - rect.top - bounds.value.offsetY;
  emit('jump', {
    x: bounds.value.minX + px / bounds.value.scale,
    y: bounds.value.minY + py / bounds.value.scale
  });
}
</script>

<template>
  <div class="wf-minimap" title="画布缩略图，点击跳转">
    <svg :width="MAP_W" :height="MAP_H" :viewBox="`0 0 ${MAP_W} ${MAP_H}`" @click="onJump">
      <rect
        v-for="node in nodes"
        :key="node.id"
        :class="`mm-node tone-${nodeMeta(node.type).tone}`"
        :x="cx(node.x)"
        :y="cy(node.y)"
        :width="Math.max(6, NODE_WIDTH * bounds.scale)"
        :height="Math.max(4, 86 * bounds.scale)"
        rx="2"
      />
      <rect
        class="mm-viewport"
        :x="viewBoxRect.x"
        :y="viewBoxRect.y"
        :width="viewBoxRect.width"
        :height="viewBoxRect.height"
        rx="2"
      />
    </svg>
    <span class="wf-minimap-label">缩略图</span>
  </div>
</template>

<style scoped>
.wf-minimap {
  position: relative;
  padding: 6px;
  border-radius: 10px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color) / 92%);
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 16px rgb(var(--base-text-color) / 10%);
  cursor: pointer;
  user-select: none;
}
.wf-minimap svg { display: block; border-radius: 5px; background: rgb(var(--base-text-color) / 3%); }
.mm-node { fill: rgb(var(--base-text-color) / 35%); opacity: 0.8; }
.mm-node.tone-success { fill: rgb(var(--success-color)); }
.mm-node.tone-primary { fill: rgb(var(--primary-color)); }
.mm-node.tone-info { fill: rgb(var(--info-color)); }
.mm-node.tone-warning { fill: rgb(var(--warning-color)); }
.mm-node.tone-neutral { fill: rgb(var(--base-text-color) / 45%); }
.mm-viewport { fill: rgb(var(--primary-color) / 8%); stroke: rgb(var(--primary-color)); stroke-width: 1; }
.wf-minimap-label {
  position: absolute;
  left: 10px;
  bottom: 8px;
  font-size: 9px;
  color: rgb(var(--base-text-color) / 42%);
  pointer-events: none;
}
</style>