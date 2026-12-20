<script setup lang="ts">
// F1-IDC：自研 SVG 拓扑画布（节点渲染、连线绘制、拖拽改坐标、连线清单）。
// 依赖：naive-ui、demo/f1-types、AsTable。被依赖：idc.vue。
// 约束：节点坐标只改传入对象，松手后由父页面落库；边按资产 ID 匹配，失联节点不渲染连线。
import { computed, ref } from 'vue';
import { type DataTableColumns, NButton, NEmpty } from 'naive-ui';
import type { TopoEdge, TopoNode } from '../demo/f1-types';
import AsTable from './AsTable.vue';

const props = defineProps<{ nodes: TopoNode[]; edges: TopoEdge[] }>();
const emit = defineEmits<{
  (e: 'add'): void;
  (e: 'saveNode', node: TopoNode): void;
  (e: 'deleteEdge', row: TopoEdge): void;
}>();
defineOptions({ name: 'TopoCanvas' });

const CANVAS_W = 860;
const CANVAS_H = 420;
const svgRef = ref<SVGSVGElement | null>(null);
const dragId = ref<string | null>(null);

const drawnEdges = computed(() =>
  props.edges.flatMap(edge => {
    const from = props.nodes.find(n => n.assetId === edge.fromAssetId);
    const to = props.nodes.find(n => n.assetId === edge.toAssetId);
    return from && to
      ? [{ id: edge.id, label: edge.label, x1: from.posX, y1: from.posY, x2: to.posX, y2: to.posY }]
      : [];
  })
);

const edgeColumns: DataTableColumns<TopoEdge> = [
  { title: '起点', key: 'fromAssetId', width: 170 },
  { title: '终点', key: 'toAssetId', width: 170 },
  { title: '类型', key: 'edgeType', width: 100 },
  { title: '标签', key: 'label', width: 140 }
];

function svgPoint(event: PointerEvent): { x: number; y: number } {
  const element = svgRef.value;
  if (!element) return { x: 0, y: 0 };
  const rect = element.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CANVAS_W,
    y: ((event.clientY - rect.top) / rect.height) * CANVAS_H
  };
}

function startDrag(id: string, event: PointerEvent): void {
  dragId.value = id;
  (event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId);
}

function onMove(event: PointerEvent): void {
  if (!dragId.value) return;
  const point = svgPoint(event);
  const node = props.nodes.find(n => n.id === dragId.value);
  if (!node) return;
  node.posX = Math.min(CANVAS_W - 62, Math.max(62, point.x));
  node.posY = Math.min(CANVAS_H - 22, Math.max(22, point.y));
}

function endDrag(): void {
  const id = dragId.value;
  if (!id) return;
  dragId.value = null;
  const node = props.nodes.find(n => n.id === id);
  if (node) emit('saveNode', node);
}
</script>

<template>
  <div class="topo-wrap">
    <div class="topo-toolbar">
      <NButton size="small" type="primary" @click="emit('add')">＋ 新增连线</NButton>
      <span class="topo-hint">拖动节点调整位置，松手即保存坐标</span>
    </div>
    <svg
      ref="svgRef"
      class="topo-canvas"
      :viewBox="`0 0 ${CANVAS_W} ${CANVAS_H}`"
      @pointermove="onMove"
      @pointerup="endDrag"
      @pointerleave="endDrag"
    >
      <line
        v-for="edge in drawnEdges"
        :key="edge.id"
        class="topo-line"
        :x1="edge.x1"
        :y1="edge.y1"
        :x2="edge.x2"
        :y2="edge.y2"
      />
      <text
        v-for="edge in drawnEdges"
        :key="`${edge.id}-label`"
        class="topo-edge-label"
        :x="(edge.x1 + edge.x2) / 2"
        :y="(edge.y1 + edge.y2) / 2 - 6"
        text-anchor="middle"
      >
        {{ edge.label }}
      </text>
      <g v-for="node in nodes" :key="node.id" class="topo-node" @pointerdown="startDrag(node.id, $event)">
        <rect class="topo-node-box" :x="node.posX - 62" :y="node.posY - 18" width="124" height="36" rx="5" />
        <text class="topo-node-text" :x="node.posX" :y="node.posY + 4" text-anchor="middle">{{ node.assetName }}</text>
      </g>
    </svg>
    <NEmpty v-if="!nodes.length" description="暂无拓扑节点" size="small" />
    <div class="sub-section">连线清单</div>
    <AsTable
      :rows="edges"
      :columns="edgeColumns"
      :search-keys="['fromAssetId', 'toAssetId', 'label']"
      search-placeholder="搜索起点 / 终点 / 标签"
      :actions="['edit']"
      :action-labels="{ edit: '删除' }"
      :page-size="5"
      @edit="emit('deleteEdge', $event)"
    />
  </div>
</template>

<style scoped>
.topo-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.topo-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.topo-hint {
  font-size: 12px;
  color: var(--text-3);
}
.sub-section {
  margin-top: 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}
.topo-canvas {
  width: 100%;
  height: 420px;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  touch-action: none;
}
.topo-line {
  stroke: var(--line-color);
  stroke-width: 1.6;
}
.topo-edge-label {
  font-size: 11px;
  fill: var(--text-3);
}
.topo-node {
  cursor: grab;
}
.topo-node:active {
  cursor: grabbing;
}
.topo-node-box {
  fill: var(--surface-bg-color);
  stroke: var(--line-color);
  stroke-width: 1.2;
}
.topo-node-text {
  font-size: 12px;
  fill: var(--text-1);
  user-select: none;
}
</style>
