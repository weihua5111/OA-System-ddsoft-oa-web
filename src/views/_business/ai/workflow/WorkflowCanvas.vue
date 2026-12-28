<script setup lang="ts">
/**
 * Studio 画布：基于 MIT 开源 Vue Flow，承载节点拖拽、端口连线、条件分支、便签层、缩略图与调试状态。20261223-chenweihua
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { MarkerType, VueFlow, useVueFlow } from '@vue-flow/core';
import type { Connection, Edge, Node } from '@vue-flow/core';
import { Background } from '@vue-flow/background';
import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import type { EditorNode, EditorNote } from './types';
import { isBranchType } from './types';
import WorkflowCanvasNode, { type CanvasRunStatus } from './WorkflowCanvasNode.vue';
import CanvasMinimap from './studio/CanvasMinimap.vue';
import WorkflowNoteLayer from './studio/WorkflowNoteLayer.vue';
import type { CanvasEdgeSelection } from './studio/PropertyPanel.vue';

const props = defineProps<{
  nodes: EditorNode[];
  notes: EditorNote[];
  selectedId: string;
  selectedNoteId: string;
  selectedEdgeId: string;
  canEdit: boolean;
  highlightedIds: string[] | null;
  issueMap: Record<string, 'error' | 'warning' | undefined>;
  runStatusMap: Record<string, CanvasRunStatus | undefined>;
  paletteOpen?: boolean;
}>();

const emit = defineEmits<{
  'update:nodes': [value: EditorNode[]];
  'update:notes': [value: EditorNote[]];
  'select-node': [id: string];
  'select-note': [id: string];
  'select-edge': [edge: CanvasEdgeSelection | null];
  'add-node': [payload: { type: string; x: number; y: number }];
  'quick-add': [payload: { nodeId: string; handle: string }];
  'quick-test': [id: string];
  'delete-node': [id: string];
  'duplicate-node': [id: string];
  'delete-note': [id: string];
  'update-note': [id: string, patch: Partial<EditorNote>];
  commit: [];
  'viewport-change': [value: { x: number; y: number; zoom: number }];
  'pane-click': [];
}>();

defineOptions({ name: 'AiWorkflowCanvas' });

const wrapperRef = ref<HTMLElement | null>(null);
const vf = useVueFlow();
const { fitView, zoomIn, zoomOut, screenToFlowCoordinate, setCenter, viewport } = vf;
const size = reactive({ width: 0, height: 0 });
let resizeObserver: ResizeObserver | null = null;

interface CanvasNodeData {
  node: EditorNode;
  active: boolean;
  dimmed: boolean;
  canEdit: boolean;
  issueLevel?: 'error' | 'warning';
  runStatus?: CanvasRunStatus;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onQuickTest: (id: string) => void;
  onQuickAdd: (id: string, handle: string) => void;
}

function handleId(nodeId: string, kind: string): string {
  return `${nodeId}-${kind}`;
}

const flowNodes = computed<Node<CanvasNodeData>[]>({
  get: () =>
    props.nodes.map(n => ({
      id: n.id,
      type: 'workflowNode',
      position: { x: n.x, y: n.y },
      data: {
        node: n,
        active: n.id === props.selectedId,
        dimmed: props.highlightedIds !== null && !props.highlightedIds.includes(n.id),
        canEdit: props.canEdit,
        issueLevel: props.issueMap[n.id],
        runStatus: props.runStatusMap[n.id],
        onDelete: (id: string) => emit('delete-node', id),
        onDuplicate: (id: string) => emit('duplicate-node', id),
        onQuickTest: (id: string) => emit('quick-test', id),
        onQuickAdd: (id: string, handle: string) => emit('quick-add', { nodeId: id, handle })
      }
    })),
  set: value => {
    let changed = false;
    const merged = props.nodes.map(origin => {
      const found = value.find(v => v.id === origin.id);
      if (!found || !found.position) return origin;
      const x = Math.round(found.position.x);
      const y = Math.round(found.position.y);
      if (x === origin.x && y === origin.y) return origin;
      changed = true;
      return { ...origin, x, y };
    });
    if (changed) emit('update:nodes', merged);
  }
});

const flowEdges = computed<Edge[]>(() => {
  const edges: Edge[] = [];
  const baseColor = 'rgb(var(--base-text-color) / 45%)';
  const successColor = 'rgb(var(--success-color))';
  const warningColor = 'rgb(var(--warning-color))';
  const primaryColor = 'rgb(var(--primary-color))';
  const push = (source: EditorNode, target: string, edge: { id: string; label?: string; override?: string }): void => {
    if (!target) return;
    const isSelected = props.selectedEdgeId === edge.id;
    const color = edge.override || baseColor;
    const stroke = isSelected ? primaryColor : color;
    edges.push({
      id: edge.id,
      source: source.id,
      target,
      sourceHandle: handleId(source.id, 'out'),
      type: 'smoothstep',
      label: edge.label,
      labelStyle: { fontSize: '10px', fontWeight: 600, fill: stroke },
      labelBgStyle: { fill: 'rgb(var(--container-bg-color))', fillOpacity: 0.96 },
      labelBgPadding: [5, 2],
      labelBgBorderRadius: 5,
      style: { stroke, strokeWidth: isSelected ? 2.6 : 1.6 },
      markerEnd: { type: MarkerType.ArrowClosed, color: stroke, width: 16, height: 16 },
      selectable: true,
      class: isSelected ? 'wf-edge-selected' : ''
    });
  };
  for (const node of props.nodes) {
    if (isBranchType(node.type)) {
      node.config.branches.forEach(branch => {
        if (!branch.target) return;
        const rawLabel = branch.isDefault ? '默认' : branch.condition.trim() || '未设条件';
        const shortLabel = rawLabel.length > 24 ? `${rawLabel.slice(0, 24)}…` : rawLabel;
        push(node, branch.target, {
          id: `e|${node.id}|${branch.id}|${branch.target}`,
          label: shortLabel,
          override: branch.isDefault ? warningColor : successColor
        });
      });
    } else if (node.type !== 'END') {
      const parallel = node.config.nexts.length > 1;
      node.config.nexts.forEach(target => {
        push(node, target, { id: `e|${node.id}|out|${target}`, label: parallel ? '并行' : undefined });
      });
    }
  }
  return edges;
});

const safeViewport = computed(() => {
  const v = viewport.value || { x: 0, y: 0, zoom: 1 };
  return { x: v.x || 0, y: v.y || 0, zoom: v.zoom || 1 };
});

watch(
  viewport,
  value => {
    emit('viewport-change', { x: value.x || 0, y: value.y || 0, zoom: value.zoom || 1 });
  },
  { deep: true }
);

onMounted(() => {
  resizeObserver = new ResizeObserver(entries => {
    const rect = entries[0]?.contentRect;
    if (!rect) return;
    size.width = rect.width;
    size.height = rect.height;
  });
  if (wrapperRef.value) resizeObserver.observe(wrapperRef.value);
});

onBeforeUnmount(() => resizeObserver?.disconnect());

function onConnect(conn: Connection): void {
  if (!props.canEdit || !conn.source || !conn.target || conn.source === conn.target) return;
  const source = props.nodes.find(n => n.id === conn.source);
  if (!source || !props.nodes.some(n => n.id === conn.target)) return;
  const updated = props.nodes.map(node => {
    if (node.id !== source.id) return node;
    const config = { ...node.config };
    if (isBranchType(node.type)) {
      if (config.branches.length >= 8) return node;
      const hasDefault = config.branches.some(b => b.isDefault);
      const used = new Set(config.branches.map(b => b.id));
      let seq = 1;
      while (used.has(`br_${seq}`)) seq += 1;
      config.branches = [
        ...config.branches,
        { id: `br_${seq}`, condition: '', target: conn.target as string, isDefault: !hasDefault }
      ];
    } else {
      if (config.nexts.length >= 8) return node;
      config.nexts = Array.from(new Set([...config.nexts, conn.target as string]));
    }
    return { ...node, config };
  });
  emit('update:nodes', updated);
}

function parseEdgeId(id: string): CanvasEdgeSelection | null {
  const parts = id.split('|');
  if (parts.length !== 4) return null;
  return { id, source: parts[1], handle: parts[2], target: parts[3] };
}

function onNodeClick(payload: { node: Node }): void {
  emit('select-node', payload.node.id);
}

function onEdgeClick(payload: { edge: Edge }): void {
  emit('select-edge', parseEdgeId(payload.edge.id));
}

function onPaneClick(): void {
  emit('pane-click');
}

function onNodeDragStop(): void {
  emit('commit');
}

function onDragOver(event: DragEvent): void {
  if (props.canEdit) event.preventDefault();
}

function onDrop(event: DragEvent): void {
  if (!props.canEdit) return;
  event.preventDefault();
  const type = event.dataTransfer?.getData('wf-node-type');
  if (!type) return;
  const pos = screenToFlowCoordinate({ x: event.clientX, y: event.clientY });
  emit('add-node', { type, x: Math.round(pos.x - 105), y: Math.round(pos.y - 44) });
}

function centerFlowPoint(): { x: number; y: number } {
  const rect = wrapperRef.value?.getBoundingClientRect();
  if (!rect) return { x: 300, y: 200 };
  const pos = screenToFlowCoordinate({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  return { x: Math.round(pos.x - 105), y: Math.round(pos.y - 44) };
}

function focusNode(id: string): void {
  const node = props.nodes.find(n => n.id === id);
  if (!node) return;
  setCenter(node.x + 105, node.y + 46, { zoom: Math.max(safeViewport.value.zoom, 0.9), duration: 180 });
}

function jumpTo(point: { x: number; y: number }): void {
  setCenter(point.x, point.y, { zoom: safeViewport.value.zoom, duration: 180 });
}

defineExpose({
  fit: () => fitView({ padding: 0.08, maxZoom: 1, duration: 160 }),
  zoomIn: () => zoomIn({ duration: 120 }),
  zoomOut: () => zoomOut({ duration: 120 }),
  centerFlowPoint,
  focusNode
});
</script>

<template>
  <div ref="wrapperRef" class="wf-canvas-wrap" @dragover="onDragOver" @drop="onDrop">
    <VueFlow
      v-model:nodes="flowNodes"
      :edges="flowEdges"
      :nodes-draggable="canEdit"
      :nodes-connectable="canEdit"
      :edges-updatable="false"
      :elements-selectable="true"
      :delete-key-code="null"
      :min-zoom="0.3"
      :max-zoom="1.8"
      :default-edge-options="{ type: 'smoothstep' }"
      :fit-view-on-init="false"
      class="wf-vue-flow"
      @connect="onConnect"
      @node-click="onNodeClick"
      @edge-click="onEdgeClick"
      @pane-click="onPaneClick"
      @node-drag-stop="onNodeDragStop"
    >
      <template #node-workflowNode="nodeProps">
        <WorkflowCanvasNode v-bind="nodeProps" />
      </template>
      <Background :gap="20" pattern-color="rgb(var(--base-text-color) / 14%)" />
    </VueFlow>
    <WorkflowNoteLayer
      :notes="notes"
      :viewport="safeViewport"
      :can-edit="canEdit"
      :selected-id="selectedNoteId"
      @update-note="(id, patch) => emit('update-note', id, patch)"
      @delete-note="emit('delete-note', $event)"
      @select="emit('select-note', $event)"
    />
    <div class="wf-minimap-wrap">
      <CanvasMinimap
        :nodes="nodes"
        :viewport="safeViewport"
        :view-width="size.width"
        :view-height="size.height"
        @jump="jumpTo"
      />
    </div>
    <div class="wf-canvas-tip">拖拽节点调整位置 · 拖动右侧圆点连接节点 · 滚轮缩放 · 空白处拖动平移</div>
  </div>
</template>

<style scoped>
.wf-canvas-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 420px;
  overflow: hidden;
  background: rgb(var(--base-text-color) / 2%);
}
.wf-vue-flow {
  width: 100%;
  height: 100%;
}
.wf-minimap-wrap {
  position: absolute;
  right: 14px;
  bottom: 14px;
  z-index: 6;
}
.wf-canvas-tip {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  padding: 3px 10px;
  border-radius: 10px;
  background: rgb(var(--base-text-color) / 7%);
  color: rgb(var(--base-text-color) / 48%);
  font-size: 10px;
  pointer-events: none;
  white-space: nowrap;
  z-index: 5;
}
:deep(.vue-flow__node) {
  padding: 0;
  border: 0;
  background: transparent;
  width: auto;
}
:deep(.vue-flow__edge-path) {
  transition:
    stroke 0.15s ease,
    stroke-width 0.15s ease;
}
:deep(.vue-flow__edge.selected .vue-flow__edge-path) {
  stroke-width: 2.6;
}
:deep(.vue-flow__edge-textbg) {
  stroke: none;
}
:deep(.vue-flow__handle) {
  transition: transform 0.12s ease;
}
:deep(.vue-flow__handle:hover) {
  transform: scale(1.25);
}
:deep(.vue-flow__connection-path) {
  stroke: rgb(var(--primary-color));
  stroke-width: 1.8;
}
:deep(.vue-flow__pane) {
  cursor: grab;
  /* 20261228-chenweihua：工作流画布底层固定白色背景 */
  background-color: #ffffff;
}
:deep(.vue-flow__pane.dragging) {
  cursor: grabbing;
}
:deep(.vue-flow__selection) {
  background: rgb(var(--primary-color) / 8%);
  border: 1px solid rgb(var(--primary-color) / 45%);
}
@media (max-width: 760px) {
  .wf-canvas-tip {
    display: none;
  }
}
</style>
