<script setup lang="ts">
// F1-IDC：自研 SVG 拓扑画布，节点按语义分层，链路按业务/存储/备份分色，支持拖拽存坐标。
// 依赖：AsPanel/AsTable/AsChart、chart-theme、f1-types。被依赖：idc.vue。
// 约束：种子 posY 仅两档，层级由 assetName 推断；边按资产 ID 匹配，失联节点不渲染连线。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns, NButton } from 'naive-ui';
import type { EChartsOption } from 'echarts';
import type { TopoEdge, TopoNode } from '../demo/f1-types';
import AsChart from './AsChart.vue';
import AsPanel from './AsPanel.vue';
import AsTable from './AsTable.vue';
import { CHART_GRID, baseTooltip, categoryAxis, seriesColors, useChartColors, valueAxis } from './chart-theme';
const props = defineProps<{ nodes: TopoNode[]; edges: TopoEdge[] }>();
const emit = defineEmits<{
  (e: 'add'): void;
  (e: 'saveNode', node: TopoNode): void;
  (e: 'deleteEdge', row: TopoEdge): void;
}>();
defineOptions({ name: 'TopoCanvas' });
const colors = useChartColors();
const CANVAS_W = 860;
const CANVAS_H = 420;
const NODE_W = 124;
const NODE_H = 36;
const svgRef = ref<SVGSVGElement | null>(null);
const dragId = ref<string | null>(null);
const selectedId = ref<string | null>(null);
const localNodes = ref<TopoNode[]>([]);
const LAYERS = [
  { key: 'core', label: '核心层', y: 56 },
  { key: 'security', label: '安全层', y: 130 },
  { key: 'aggregation', label: '汇聚层', y: 210 },
  { key: 'access', label: '接入层', y: 290 },
  { key: 'terminal', label: '终端层', y: 370 }
];
const EDGE_STYLE: Record<string, { cls: string; color: string }> = {
  业务: { cls: 'biz', color: seriesColors[2] },
  存储: { cls: 'storage', color: seriesColors[1] },
  备份: { cls: 'backup', color: seriesColors[6] }
};
// 层级按命名语义推断，避免种子 posY 只有两档导致分层失真
function layerOf(name: string): string {
  const upper = name.toUpperCase();
  if (upper.includes('CORE') || name.includes('核心')) return 'core';
  if (upper.includes('FW') || name.includes('防火墙')) return 'security';
  if (upper.includes('ACC') || name.includes('接入')) return 'access';
  if (/SERVER|STORAGE|BLADE|BACKUP|服务器|存储|备份/i.test(name)) return 'terminal';
  return 'aggregation';
}
function layerY(key: string): number {
  return LAYERS.find(l => l.key === key)?.y ?? CANVAS_H / 2;
}
function displayName(name: string): string {
  return name.length > 14 ? `${name.slice(0, 13)}…` : name;
}
// 纵向统一吸附到层级带，横向保留已持久化坐标；恢复分层才重排横坐标
watch(
  () => props.nodes,
  list => {
    localNodes.value = list.map(n => ({ ...n, posY: layerY(layerOf(n.assetName)) }));
  },
  { immediate: true }
);
const drawnEdges = computed(() =>
  props.edges.flatMap(edge => {
    const from = localNodes.value.find(n => n.assetId === edge.fromAssetId);
    const to = localNodes.value.find(n => n.assetId === edge.toAssetId);
    if (!from || !to) return [];
    const style = EDGE_STYLE[edge.edgeType] || { cls: 'biz', color: seriesColors[0] };
    const active = selectedId.value === from.assetId || selectedId.value === to.assetId;
    return [
      {
        id: edge.id,
        label: edge.label,
        x1: from.posX,
        y1: from.posY,
        x2: to.posX,
        y2: to.posY,
        cls: style.cls,
        color: style.color,
        active,
        dim: Boolean(selectedId.value) && !active
      }
    ];
  })
);
const layerOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const rows = LAYERS.map((layer, index) => ({
    name: layer.label,
    value: props.nodes.filter(n => layerOf(n.assetName) === layer.key).length,
    color: seriesColors[index]
  }));
  return {
    grid: { ...CHART_GRID, left: 8, right: 24 },
    tooltip: { trigger: 'axis', ...baseTooltip(c), formatter: '{b}：{c} 个节点' },
    xAxis: valueAxis(c, '个'),
    yAxis: categoryAxis(
      c,
      rows.map(r => r.name)
    ),
    series: [
      {
        name: '节点层级',
        type: 'bar',
        barWidth: 12,
        label: { show: true, position: 'right', color: c.text2, fontSize: 11 },
        data: rows.map(r => ({ value: r.value, itemStyle: { color: r.color, borderRadius: [0, 4, 4, 0] } }))
      }
    ]
  };
});
const edgeColumns: DataTableColumns<TopoEdge> = [
  { title: '起点', key: 'fromAssetId', width: 170 },
  { title: '终点', key: 'toAssetId', width: 170 },
  { title: '类型', key: 'edgeType', width: 100 },
  { title: '链路标注', key: 'label', width: 140 }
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
  selectedId.value = id;
  (event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId);
}
function onMove(event: PointerEvent): void {
  if (!dragId.value) return;
  const point = svgPoint(event);
  const node = localNodes.value.find(n => n.id === dragId.value);
  if (!node) return;
  node.posX = Math.min(CANVAS_W - NODE_W / 2, Math.max(NODE_W / 2, point.x));
  node.posY = Math.min(CANVAS_H - NODE_H / 2, Math.max(NODE_H / 2, point.y));
}
function endDrag(): void {
  const id = dragId.value;
  if (!id) return;
  dragId.value = null;
  const node = localNodes.value.find(n => n.id === id);
  if (!node) return;
  const saved: TopoNode = { ...node, posX: Math.round(node.posX), posY: Math.round(node.posY) };
  const source = props.nodes.find(n => n.id === id);
  if (source) Object.assign(source, { posX: saved.posX, posY: saved.posY });
  emit('saveNode', saved);
}
function relayout(): void {
  const count = localNodes.value.length + 1;
  localNodes.value.forEach((node, index) => {
    node.posX = Math.round((CANVAS_W / count) * (index + 1));
    node.posY = layerY(layerOf(node.assetName));
    const source = props.nodes.find(n => n.id === node.id);
    if (source) Object.assign(source, { posX: node.posX, posY: node.posY });
    emit('saveNode', { ...node });
  });
  selectedId.value = null;
}
</script>

<template>
  <div class="topo-wrap">
    <div class="topo-stats">
      <div>
        <span>节点数</span>
        <strong>{{ nodes.length }}</strong>
      </div>
      <div>
        <span>链路数</span>
        <strong>{{ edges.length }}</strong>
      </div>
      <div>
        <span>离线告警</span>
        <strong class="alert">{{ nodes.filter(n => n.status === '离线').length }}</strong>
      </div>
    </div>
    <div class="topo-toolbar">
      <NButton size="small" type="primary" @click="emit('add')">＋ 新增连线</NButton>
      <NButton size="small" @click="relayout">恢复分层布局</NButton>
      <span class="topo-hint">拖动节点保存坐标；点击节点高亮直连链路；业务实线 / 存储长虚线 / 备份点线</span>
    </div>
    <svg
      ref="svgRef"
      class="topo-canvas"
      :viewBox="`0 0 ${CANVAS_W} ${CANVAS_H}`"
      @pointermove="onMove"
      @pointerup="endDrag"
      @pointerleave="endDrag"
    >
      <g v-for="(layer, index) in LAYERS" :key="layer.key">
        <rect :x="0" :y="layer.y - 30" :width="CANVAS_W" :height="60" :fill="seriesColors[index]" :opacity="0.05" />
        <text class="layer-label" :x="14" :y="layer.y - 36">{{ layer.label }}</text>
      </g>
      <line
        v-for="edge in drawnEdges"
        :key="edge.id"
        class="topo-line"
        :class="[edge.cls, { active: edge.active, dim: edge.dim }]"
        :x1="edge.x1"
        :y1="edge.y1"
        :x2="edge.x2"
        :y2="edge.y2"
        :stroke="edge.color"
      />
      <text
        v-for="edge in drawnEdges"
        :key="`${edge.id}-label`"
        class="topo-edge-label"
        :class="{ dim: edge.dim }"
        :x="(edge.x1 + edge.x2) / 2"
        :y="(edge.y1 + edge.y2) / 2 - 6"
        :fill="edge.color"
        text-anchor="middle"
      >
        {{ edge.label }}
      </text>
      <g
        v-for="node in localNodes"
        :key="node.id"
        class="topo-node"
        :class="{ selected: node.id === selectedId, offline: node.status === '离线' }"
        @pointerdown="startDrag(node.id, $event)"
      >
        <rect
          class="topo-node-box"
          :x="node.posX - NODE_W / 2"
          :y="node.posY - NODE_H / 2"
          :width="NODE_W"
          :height="NODE_H"
          rx="5"
        />
        <rect
          class="topo-node-accent"
          :x="node.posX - NODE_W / 2"
          :y="node.posY - NODE_H / 2"
          :width="4"
          :height="NODE_H"
          :fill="seriesColors[LAYERS.findIndex(l => l.key === layerOf(node.assetName))]"
        />
        <text class="topo-node-text" :x="node.posX + 4" :y="node.posY + 4" text-anchor="middle">
          {{ displayName(node.assetName) }}
        </text>
      </g>
    </svg>
  </div>

  <div class="topo-bottom">
    <AsPanel title="节点层级分布" extra="按 assetName 语义推断层级">
      <AsChart :option="layerOption" :height="200" />
    </AsPanel>
    <AsPanel title="连线清单" extra="次要视图 · 删除连线需二次确认">
      <AsTable
        :rows="edges"
        :columns="edgeColumns"
        :search-keys="['fromAssetId', 'toAssetId', 'label']"
        search-placeholder="搜索起点 / 终点 / 标注"
        :actions="['edit']"
        :action-labels="{ edit: '删除' }"
        :page-size="6"
        @edit="emit('deleteEdge', $event)"
      />
    </AsPanel>
  </div>
</template>

<!-- prettier-ignore -->
<style scoped>
.topo-wrap { display: flex; flex-direction: column; gap: 12px; }
.topo-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.topo-stats > div { display: flex; align-items: baseline; gap: 10px; padding: 10px 14px; background: var(--surface-bg-color); border: 1px solid var(--line-color); border-radius: 6px; }
.topo-stats span { font-size: 12px; color: var(--text-3); }
.topo-stats strong { font-size: 20px; color: var(--text-1); font-variant-numeric: tabular-nums; }
.topo-stats strong.alert { color: rgb(var(--error-color)); }
.topo-toolbar { display: flex; gap: 8px; align-items: center; }
.topo-hint { font-size: 12px; color: var(--text-3); }
.topo-canvas { width: 100%; height: 420px; background: var(--surface-bg-color); border: 1px solid var(--line-color); border-radius: 6px; touch-action: none; }
.layer-label { font-size: 11px; fill: var(--text-3); }
.topo-line { stroke-width: 1.5; }
.topo-line.storage { stroke-dasharray: 7 4; }
.topo-line.backup { stroke-dasharray: 2 3; }
.topo-line.active { stroke-width: 2.6; }
.topo-line.dim, .topo-edge-label.dim { opacity: 0.16; }
.topo-edge-label { font-size: 11px; }
.topo-node { cursor: grab; }
.topo-node:active { cursor: grabbing; }
.topo-node-box { fill: var(--surface-bg-color); stroke: rgb(var(--success-color)); stroke-width: 1.4; }
.topo-node.offline .topo-node-box { stroke: rgb(var(--error-color)); }
.topo-node.selected .topo-node-box { stroke-width: 2.6; }
.topo-node-text { font-size: 11px; fill: var(--text-1); user-select: none; }
.topo-bottom { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(0, 2fr); gap: 16px; }
@media (max-width: 1180px) { .topo-bottom { grid-template-columns: minmax(0, 1fr); } }
</style>
