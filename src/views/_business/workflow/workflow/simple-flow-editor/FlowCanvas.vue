<script setup lang="ts">
/**
 * 极简流程画布：纯 SVG 渲染，零新增依赖。
 *
 * 【定位】这是「极简版」画图器，不是完整 BPMN 设计器的替换：这里只画
 * 「开始 / 用户任务 / 结束 + 连线」，复杂流程（网关、并行、服务任务等）请用完整编辑器。
 * 两端共用同一份 bpmn_xml，简单流程画完两边都能打开。
 *
 * 性能取舍：缩放平移只改外层 <g transform> 一个属性；拖拽用 rAF 批量更新，
 * 只 patch 被拖节点 / 单个折点；连线路径走 computed 缓存。不用滤镜 / 阴影 / 渐变。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  type AlignMode,
  type AnchorSlot,
  type FlowEdge,
  type FlowGraph,
  type FlowNode,
  type FlowPoint,
  type FlowRect,
  type GuideLine,
  type NodeSide,
  alignNodes,
  anchorPointOf,
  anchorSlotsOf,
  bboxOf,
  dropAnchorSide,
  fitViewOf,
  genEdgeId,
  genNodeId,
  labelAnchor,
  layoutGraph,
  moveSegment,
  nodesInRect,
  normalizeAnchorSide,
  normalizeRoutes,
  reattachRoute,
  rectFromPoints,
  resolveWaypoints,
  segmentAxis,
  snapRect,
  snapToGrid,
  waypointsToPath
} from './flow-bpmn';

const props = defineProps<{
  graph: FlowGraph;
  readonly: boolean;
  /**
   * 20261110-chenweihua：运行时高亮 —— 当前所在步骤的节点 ID（画红框）。
   * 只读查看业务图时由父组件传入；编辑流程定义时不传，画布行为完全不变。
   */
  currentIds?: string[];
  /** 20261110-chenweihua：运行时高亮 —— 已审批过的步骤节点 ID（右上角打绿色对勾） */
  doneIds?: string[];
}>();

const emit = defineEmits<{
  (e: 'change'): void;
}>();

defineOptions({ name: 'FlowCanvas' });

const ACCENT = '#2f6fdd';
const LINE = '#94a3b8';
const HAIRLINE = '#dfe3e8';

const svgRef = ref<SVGSVGElement | null>(null);
const editInput = ref<HTMLInputElement | null>(null);

const nodes = ref<FlowNode[]>([]);
const edges = ref<FlowEdge[]>([]);
const view = ref({ x: 40, y: 40, scale: 1 });
const selected = ref<{ type: 'node' | 'edge'; id: string } | null>(null);
/** 多选节点：框选 / Shift 点选 / 全选的结果 */
const selectedNodeIds = ref<string[]>([]);
/** 按住空格进入平移模式，此时任何位置拖动都只移动画布 */
const spaceDown = ref(false);
const hoverId = ref('');

/** 双击编辑：节点改 name、连线改 label（都是标准 BPMN 属性） */
const editing = ref<{ type: 'node' | 'edge'; id: string } | null>(null);
const editValue = ref('');
const editAnchor = ref<FlowPoint>({ x: 0, y: 0 });

/** 撤销栈只存结构快照，拖动过程不反复入栈 */
const undoStack = ref<string[]>([]);
const redoStack = ref<string[]>([]);

/** 编辑器通用状态：对齐参考线、网格吸附、剪贴板、右键菜单、操作提示 */
const guides = ref<GuideLine[]>([]);
const gridSnap = ref(false);
const clipboard = ref<{ nodes: FlowNode[]; edges: FlowEdge[] } | null>(null);
const contextMenu = ref<{ x: number; y: number } | null>(null);
const alignMenuOpen = ref(false);
const toastText = ref('');
let toastTimer = 0;
/** 最后一次指针的画布坐标，粘贴时用它在鼠标附近落点 */
const lastPointer = ref<FlowPoint>({ x: 0, y: 0 });

type DragState =
  | { type: 'none' }
  | { type: 'node'; id: string; offsetX: number; offsetY: number; moved: boolean }
  | {
      type: 'nodes';
      ids: string[];
      /** 按下瞬间整组的坐标，拖动按位移叠加，避免逐帧累积误差 */
      origins: { id: string; x: number; y: number; w: number; h: number }[];
      start: FlowPoint;
      moved: boolean;
    }
  | { type: 'marquee'; start: FlowPoint; current: FlowPoint; additive: boolean }
  | { type: 'pan'; startX: number; startY: number; originX: number; originY: number }
  | {
      type: 'connect';
      sourceId: string;
      sourceSide: NodeSide;
      point: FlowPoint;
      targetId: string;
      targetSide: NodeSide | null;
    }
  | {
      /** 拖动连线首尾端点改接到别的节点，避免删掉重画 */
      type: 'reconnect';
      edgeId: string;
      which: 'source' | 'target';
      point: FlowPoint;
      targetId: string;
      targetSide: NodeSide | null;
    }
  | {
      /** 整段平移：水平段上下拖、竖直段左右拖，端点锚点不动 */
      type: 'segment';
      edgeId: string;
      index: number;
      points: FlowPoint[];
      moved: boolean;
    }
  | {
      type: 'waypoint';
      edgeId: string;
      points: FlowPoint[];
      index: number;
      /** >=0 表示从段中点插入新拐点 */
      insertAt: number;
      moved: boolean;
    };

const drag = ref<DragState>({ type: 'none' });
let pendingPoint: FlowPoint | null = null;
let rafId = 0;

/** 工具条图标拖放：pointerdown 在按钮上，pointerup 落进画布才生成节点 */
interface ToolDragState {
  kind: 'start' | 'userTask' | 'end';
  clientX: number;
  clientY: number;
  startX: number;
  startY: number;
  moved: boolean;
}
const toolDrag = ref<ToolDragState | null>(null);

/**
 * pointerdown 时的真实命中元素。setPointerCapture 会把后续 click / dblclick 的
 * target 重定向到 <svg> 根，双击改名必须靠这份记录回退，否则绑在节点 <g> 上收不到事件。
 */
let lastPointerHit = { nodeId: '', edgeId: '', waypoint: '' };

const nodeTools = [
  { kind: 'start', label: '开始', tip: '开始（只能有 1 个）' },
  { kind: 'userTask', label: '用户任务', tip: '用户任务（可多个）' },
  { kind: 'end', label: '结束', tip: '结束（可多个）' }
] as const;

const ALIGN_ACTIONS: { mode: AlignMode; label: string }[] = [
  { mode: 'left', label: '左对齐' },
  { mode: 'hcenter', label: '水平居中' },
  { mode: 'right', label: '右对齐' },
  { mode: 'top', label: '顶对齐' },
  { mode: 'vcenter', label: '垂直居中' },
  { mode: 'bottom', label: '底对齐' },
  { mode: 'h-distribute', label: '水平等距' },
  { mode: 'v-distribute', label: '垂直等距' }
];

/**
 * 载入图时先归化折点：DI 里那些其实是自动路由产出的折点（含斜段）会被清空回到自动路由，
 * 只保留用户真拖过拐点的手调线。否则节点一移动，旧拐点留在原地，线就绕成回勾的大折线。
 */
function cloneGraph(source: FlowGraph) {
  const graph = normalizeRoutes(source);
  nodes.value = graph.nodes.map(n => ({ ...n }));
  edges.value = graph.edges.map(e => ({ ...e, waypoints: e.waypoints.map(p => ({ ...p })) }));
  selected.value = null;
  selectedNodeIds.value = [];
  editing.value = null;
  undoStack.value = [];
  redoStack.value = [];
  guides.value = [];
}

watch(
  () => props.graph,
  source => {
    cloneGraph(source);
    // 换模型 / 导入 XML 后自动适应画布，避免老图节点落在视口外看不出来
    nextTick(() => fitView());
  },
  { immediate: true }
);

const nodeMap = computed(() => new Map(nodes.value.map(n => [n.id, n])));
/**
 * 20261110-chenweihua：运行时高亮集合。
 * 用 Set 做 O(1) 命中判断，节点多时不会在每次渲染里反复遍历数组。
 */
const currentIdSet = computed(() => new Set(props.currentIds ?? []));
const doneIdSet = computed(() => new Set(props.doneIds ?? []));

/** 高亮描边样式：当前步骤优先（同一个节点不会同时是已办和当前） */
function hlRingClass(nodeId: string): string {
  return currentIdSet.value.has(nodeId) ? 'hl-ring hl-ring--current' : 'hl-ring hl-ring--done';
}
const hasStart = computed(() => nodes.value.some(n => n.kind === 'start'));
const currentGraph = computed<FlowGraph>(() => ({ ...props.graph, nodes: nodes.value, edges: edges.value }));
const zoomPercent = computed(() => Math.round(view.value.scale * 100));
const isConnecting = computed(() => drag.value.type === 'connect' || drag.value.type === 'reconnect');

/**
 * 画布与 XML DI 共用 resolveWaypoints：固定折点（老图 DI / 用户手调）优先，
 * 没有折点才自动路由，互为反向的两条线共用几何形成双向箭头。
 */
const renderEdges = computed(() =>
  edges.value.map(edge => {
    const points = resolveWaypoints(currentGraph.value, edge);
    const label = edge.label || '';
    return {
      ...edge,
      points,
      d: waypointsToPath(points),
      label,
      labelText: labelTextOf(label),
      labelW: labelWidth(labelTextOf(label)),
      labelPos: labelAnchor(points)
    };
  })
);

const selectedEdge = computed(() => {
  const sel = selected.value;
  if (!sel || sel.type !== 'edge') return null;
  return renderEdges.value.find(e => e.id === sel.id) || null;
});

const marqueeRect = computed<FlowRect | null>(() => {
  const state = drag.value;
  if (state.type !== 'marquee') return null;
  const rect = rectFromPoints(state.start, state.current);
  // 单击空白不该闪一下空框
  return rect.w < 3 && rect.h < 3 ? null : rect;
});

interface WaypointDot {
  key: string;
  edgeId: string;
  index: number;
  x: number;
  y: number;
  removable: boolean;
  endpoint: '' | 'source' | 'target';
}

function endpointOf(index: number, last: number): '' | 'source' | 'target' {
  if (index === 0) return 'source';
  if (index === last) return 'target';
  return '';
}

/** 端点 / 拐点 / 提示点样式分流，避免模板里堆嵌套三元 */
function dotClass(dot: WaypointDot): string {
  if (dot.endpoint) return 'waypoint-endpoint';
  return dot.removable ? 'waypoint-dot' : 'waypoint-end';
}

/** 选中连线时显示蓝点：首尾可拖去改接别的节点，中间可拖 / 双击删除 */
const waypointDots = computed<WaypointDot[]>(() => {
  const edge = selectedEdge.value;
  if (!edge || props.readonly || edge.readonly) return [];
  const last = edge.points.length - 1;
  return edge.points.map((p, i) => ({
    key: `${edge.id}-${i}`,
    edgeId: edge.id,
    index: i,
    x: p.x,
    y: p.y,
    removable: i > 0 && i < last,
    endpoint: endpointOf(i, last)
  }));
});

interface AddHandle {
  key: string;
  edgeId: string;
  index: number;
  x: number;
  y: number;
}

/** 每段中点放一个小方把手，拖它就在这段插入新拐点 */
const addHandles = computed<AddHandle[]>(() => {
  const edge = selectedEdge.value;
  if (!edge || props.readonly || edge.readonly) return [];
  return edge.points.slice(0, -1).map((p, i) => ({
    key: `${edge.id}-seg${i}`,
    edgeId: edge.id,
    index: i,
    x: (p.x + edge.points[i + 1].x) / 2,
    y: (p.y + edge.points[i + 1].y) / 2
  }));
});

/**
 * 手调过的连线在最长段上方挂一个「恢复自动路由」小胶囊。
 * 只在折点是固定状态时出现 —— 自动路由的线没有手调可清，挂上去只是噪音。
 */
const edgeResetChip = computed<FlowPoint | null>(() => {
  const edge = selectedEdge.value;
  if (!edge || props.readonly || edge.readonly) return null;
  const raw = edges.value.find(e => e.id === edge.id);
  if (!raw || raw.waypoints.length < 2) return null;
  // 标签白底占 y ±9，胶囊中心再上移 28 才不会压住线上文字
  return { x: edge.labelPos.x, y: edge.labelPos.y - 28 };
});

interface SegmentHit {
  key: string;
  edgeId: string;
  index: number;
  d: string;
  axis: 'x' | 'y';
}

/** 选中连线时每段都有一条透明粗 hit 线，拖它就能整体平移该段 */
const segmentHits = computed<SegmentHit[]>(() => {
  const edge = selectedEdge.value;
  if (!edge || props.readonly || edge.readonly) return [];
  return edge.points.slice(0, -1).map((p, i) => {
    const next = edge.points[i + 1];
    return {
      key: `${edge.id}-hit${i}`,
      edgeId: edge.id,
      index: i,
      d: `M ${p.x} ${p.y} L ${next.x} ${next.y}`,
      axis: segmentAxis(p, next)
    };
  });
});

/** 拉线 / 改接端点时高亮目标节点上被选中的那个连接点 */
const hoverAnchor = computed(() => {
  const state = drag.value;
  if (state.type !== 'connect' && state.type !== 'reconnect') return '';
  return state.targetSide ? `${state.targetId}:${state.targetSide}` : '';
});

/** 预览线吸附到目标连接点，松手前就能看清会连到 8 个点里的哪一个 */
const connectPreview = computed(() => {
  const state = drag.value;
  if (state.type === 'connect') {
    const source = nodeMap.value.get(state.sourceId);
    if (!source) return '';
    const target = state.targetId ? nodeMap.value.get(state.targetId) : null;
    const end = target && state.targetSide ? anchorPointOf(target, state.targetSide) : state.point;
    return waypointsToPath([anchorPointOf(source, state.sourceSide), end]);
  }
  if (state.type === 'reconnect') {
    const edge = edges.value.find(item => item.id === state.edgeId);
    if (!edge) return '';
    const fixedId = state.which === 'source' ? edge.target : edge.source;
    const fixed = nodeMap.value.get(fixedId);
    if (!fixed) return '';
    const target = state.targetId ? nodeMap.value.get(state.targetId) : null;
    const end = target && state.targetSide ? anchorPointOf(target, state.targetSide) : state.point;
    return waypointsToPath([{ x: fixed.x + fixed.w / 2, y: fixed.y + fixed.h / 2 }, end]);
  }
  return '';
});

/** 拖动节点时显示包围盒左上坐标，方便对齐排版 */
const dragLabel = computed(() => {
  const state = drag.value;
  if (state.type !== 'node' && state.type !== 'nodes') return null;
  const box = bboxOf(nodes.value.filter(n => selectedNodeIds.value.includes(n.id)));
  if (!box) return null;
  return { x: box.x, y: box.y, text: `x ${Math.round(box.x)} · y ${Math.round(box.y)}` };
});

const editStyle = computed(() => {
  if (!editing.value) return { display: 'none' };
  const width = 176;
  return {
    left: `${editAnchor.value.x * view.value.scale + view.value.x - width / 2}px`,
    top: `${editAnchor.value.y * view.value.scale + view.value.y - 15}px`,
    width: `${width}px`
  };
});

/** 文字随节点高度等比下移：老图 Bounds 常是 100×80，不是默认的 132×64 */
function taskTitleY(h: number): number {
  return Math.round(h * 0.45);
}

function taskSubtitleY(h: number): number {
  return Math.round(h * 0.75);
}

/** 节点名 / 连线文字过长时截断显示，双击可编辑完整内容 */
function shortName(name: string, limit = 10): string {
  return name.length > limit ? `${name.slice(0, limit)}…` : name;
}

function labelTextOf(label: string): string {
  return shortName(label, 18);
}

/** 连线文字白底标签宽度：中文按 12px、其它按 7px 估，够用且不需要量文本 */
function labelWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += /[\u4E00-\u9FA5]/.test(ch) ? 12 : 7;
  return Math.max(24, Math.min(220, w + 14));
}

/** 视口坐标转画布坐标：工具条拖放的落点也用这套换算，缩放后依然准确 */
function toCanvasPointFromClient(clientX: number, clientY: number): FlowPoint {
  const rect = svgRef.value?.getBoundingClientRect();
  if (!rect) return { x: 0, y: 0 };
  return {
    x: (clientX - rect.left - view.value.x) / view.value.scale,
    y: (clientY - rect.top - view.value.y) / view.value.scale
  };
}

function toCanvasPoint(e: PointerEvent | WheelEvent): FlowPoint {
  return toCanvasPointFromClient(e.clientX, e.clientY);
}

function hitNode(p: FlowPoint): FlowNode | undefined {
  return [...nodes.value]
    .reverse()
    .find(n => !n.readonly && p.x >= n.x && p.x <= n.x + n.w && p.y >= n.y && p.y <= n.y + n.h);
}

function snapshot() {
  undoStack.value.push(JSON.stringify({ nodes: nodes.value, edges: edges.value }));
  if (undoStack.value.length > 50) undoStack.value.shift();
  redoStack.value = [];
}

function restore(raw: string) {
  const parsed = JSON.parse(raw) as { nodes: FlowNode[]; edges: FlowEdge[] };
  nodes.value = parsed.nodes;
  edges.value = parsed.edges;
  selected.value = null;
  selectedNodeIds.value = [];
  guides.value = [];
  emit('change');
}

function undo() {
  const raw = undoStack.value.pop();
  if (!raw) return;
  redoStack.value.push(JSON.stringify({ nodes: nodes.value, edges: edges.value }));
  restore(raw);
}

function redo() {
  const raw = redoStack.value.pop();
  if (!raw) return;
  undoStack.value.push(JSON.stringify({ nodes: nodes.value, edges: edges.value }));
  restore(raw);
}

/** 轻量操作反馈：复制 / 网格 / 整理这类不改动结构的操作也该有回音 */
function toast(text: string) {
  toastText.value = text;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastText.value = '';
  }, 2200);
}

/** at 是画布坐标（新节点的中心）；不传＝点击工具条，落在可视区中心 */
function addNode(kind: 'start' | 'userTask' | 'end', at?: FlowPoint) {
  if (props.readonly || (kind === 'start' && hasStart.value)) return;
  snapshot();
  const rect = svgRef.value?.getBoundingClientRect();
  const center = at || {
    x: ((rect?.width ?? 900) / 2 - view.value.x) / view.value.scale,
    y: ((rect?.height ?? 600) / 2 - view.value.y) / view.value.scale
  };
  const size = kind === 'userTask' ? { w: 132, h: 64 } : { w: 36, h: 36 };
  const index = nodes.value.filter(n => n.kind === kind).length + 1;
  let fallback = `用户任务${index}`;
  if (kind === 'start') fallback = '开始';
  if (kind === 'end') fallback = '结束';
  const graph = { ...props.graph, nodes: nodes.value, edges: edges.value };
  const node: FlowNode = {
    id: genNodeId(kind, graph),
    kind,
    name: fallback,
    x: Math.round(center.x - size.w / 2),
    y: Math.round(center.y - size.h / 2),
    w: size.w,
    h: size.h,
    readonly: false
  };
  // 只有「点击工具条」才错开，拖放时用户已经指定了位置
  if (!at) {
    const offset = nodes.value.length % 5;
    node.x += offset * 24;
    node.y += offset * 24;
  }
  if (gridSnap.value) {
    node.x = snapToGrid(node.x);
    node.y = snapToGrid(node.y);
  }
  nodes.value.push(node);
  selected.value = { type: 'node', id: node.id };
  selectedNodeIds.value = [node.id];
  emit('change');
}

function removeSelected() {
  if (props.readonly) return;
  // 多选时 Delete 一次删掉整组，连线按端点级联删除
  const ids = selectedNodeIds.value;
  if (ids.length > 1) {
    const remove = new Set(
      ids.filter(id => {
        const node = nodeMap.value.get(id);
        return node && !node.readonly;
      })
    );
    if (remove.size === 0) return;
    snapshot();
    nodes.value = nodes.value.filter(n => !remove.has(n.id));
    edges.value = edges.value.filter(e => !remove.has(e.source) && !remove.has(e.target));
    clearSelection();
    emit('change');
    return;
  }
  const target = selected.value;
  if (!target) return;
  if (target.type === 'node') {
    const node = nodeMap.value.get(target.id);
    if (!node || node.readonly) return;
    snapshot();
    nodes.value = nodes.value.filter(n => n.id !== target.id);
    edges.value = edges.value.filter(e => e.source !== target.id && e.target !== target.id);
  } else {
    const edge = edges.value.find(e => e.id === target.id);
    if (!edge || edge.readonly) return;
    snapshot();
    edges.value = edges.value.filter(e => e.id !== target.id);
  }
  clearSelection();
  emit('change');
}

function clearSelection() {
  selected.value = null;
  selectedNodeIds.value = [];
}

function startNodeEdit(node: FlowNode) {
  if (props.readonly || node.readonly) return;
  editing.value = { type: 'node', id: node.id };
  editValue.value = node.name;
  editAnchor.value = { x: node.x + node.w / 2, y: node.y + node.h / 2 };
}

function startEdgeEdit(id: string) {
  const edge = renderEdges.value.find(e => e.id === id);
  if (!edge || props.readonly || edge.readonly) return;
  selected.value = { type: 'edge', id };
  selectedNodeIds.value = [];
  editing.value = { type: 'edge', id };
  editValue.value = edge.label;
  editAnchor.value = edge.labelPos;
}

function commitEdit() {
  const target = editing.value;
  if (!target) return;
  const next = editValue.value.trim();
  if (target.type === 'node') {
    const node = nodeMap.value.get(target.id);
    if (node && next && next !== node.name) {
      snapshot();
      node.name = next;
      emit('change');
    }
  } else {
    const edge = edges.value.find(e => e.id === target.id);
    // 连线文字允许清空；节点名不允许空
    if (edge && next !== (edge.label || '')) {
      snapshot();
      edge.label = next || undefined;
      emit('change');
    }
  }
  editing.value = null;
}

function cancelEdit() {
  editing.value = null;
}

watch(editing, async target => {
  if (!target) return;
  await nextTick();
  editInput.value?.focus();
  editInput.value?.select();
});

/** 双击拐点删除：自动线先固化成固定路径再删，行为一致 */
function removeWaypoint(index: number) {
  const edge = edges.value.find(e => e.id === selectedEdge.value?.id);
  const shown = selectedEdge.value;
  if (!edge || !shown || props.readonly || edge.readonly) return;
  const points = edge.waypoints.length >= 2 ? edge.waypoints : shown.points;
  if (points.length <= 2) return;
  snapshot();
  edge.waypoints = points.filter((_, i) => i !== index).map(p => ({ ...p }));
  emit('change');
}

/** 选中连线按 R / 点线上方胶囊：丢掉手动折点，回到自动路由 */
function resetSelectedEdgeRoute() {
  const sel = selected.value;
  if (!sel || sel.type !== 'edge' || props.readonly) return;
  const edge = edges.value.find(e => e.id === sel.id);
  if (!edge || edge.readonly || edge.waypoints.length < 2) return;
  snapshot();
  edge.waypoints = [];
  emit('change');
}

/** 一次性清掉整张图的手调折点：从完整编辑器带过来的线形用得上 */
function resetAllEdgeRoutes() {
  if (props.readonly) return;
  const targets = edges.value.filter(e => !e.readonly && e.waypoints.length >= 2);
  if (!targets.length) {
    toast('没有手调过的连线');
    return;
  }
  snapshot();
  for (const edge of targets) edge.waypoints = [];
  emit('change');
  toast(`已恢复 ${targets.length} 条连线的自动路由`);
}

/** 节点移动后：手调过的线只换首尾锚点并补正交拐点，中间拐点保持用户摆的位置 */
function reattachEdges(ids: string[]) {
  const moved = new Set(ids);
  for (const edge of edges.value) {
    const connected = moved.has(edge.source) || moved.has(edge.target);
    if (!edge.readonly && edge.waypoints.length >= 2 && connected) {
      const source = nodeMap.value.get(edge.source);
      const target = nodeMap.value.get(edge.target);
      if (source && target) {
        edge.waypoints = reattachRoute(source, target, {
          points: edge.waypoints,
          others: nodes.value,
          sourceSide: edge.sourceSide,
          targetSide: edge.targetSide
        });
      }
    }
  }
}

/** 选中的可编辑节点（单选 / 多选统一口径） */
function selectedEditableNodes(): FlowNode[] {
  let ids = new Set(selectedNodeIds.value);
  if (!ids.size && selected.value?.type === 'node') ids = new Set([selected.value.id]);
  return nodes.value.filter(n => ids.has(n.id) && !n.readonly);
}

/** 开始节点全图只能有一个，复制类操作排除它，避免直接把校验弄成红 */
function copyableNodes(): FlowNode[] {
  return selectedEditableNodes().filter(n => n.kind !== 'start');
}

function copySelection(cut = false) {
  if (props.readonly) return;
  const picked = copyableNodes();
  if (!picked.length) {
    toast('先选中要复制的节点（开始节点不参与复制）');
    return;
  }
  const ids = new Set(picked.map(n => n.id));
  clipboard.value = {
    nodes: picked.map(n => ({ ...n })),
    // 只带两端都在选中集合里的连线，避免复制出悬空线
    edges: edges.value
      .filter(e => ids.has(e.source) && ids.has(e.target) && !e.readonly)
      .map(e => ({ ...e, waypoints: e.waypoints.map(p => ({ ...p })) }))
  };
  toast(cut ? `已剪切 ${picked.length} 个节点` : `已复制 ${picked.length} 个节点`);
  if (!cut) return;
  snapshot();
  nodes.value = nodes.value.filter(n => !ids.has(n.id));
  edges.value = edges.value.filter(e => !ids.has(e.source) && !ids.has(e.target));
  clearSelection();
  emit('change');
}

interface PasteOptions {
  at?: FlowPoint;
  /** 原地复制时保持鼠标位置无关，只做固定偏移 */
  offset?: FlowPoint;
}

/** 粘贴 / 原地复制：所有 id 重新生成，绝不复用，避免步骤配置串到旧节点 */
function pasteClipboard(options: PasteOptions = {}) {
  const data = clipboard.value;
  if (!data || props.readonly || !data.nodes.length) return;
  const box = bboxOf(data.nodes);
  if (!box) return;
  const rect = svgRef.value?.getBoundingClientRect();
  const center = {
    x: ((rect?.width ?? 900) / 2 - view.value.x) / view.value.scale,
    y: ((rect?.height ?? 600) / 2 - view.value.y) / view.value.scale
  };
  let target = options.at || center;
  if (!options.at && options.offset) target = { x: box.x + options.offset.x, y: box.y + options.offset.y };
  const dx = Math.round(target.x - box.x);
  const dy = Math.round(target.y - box.y);

  const working: FlowGraph = { ...currentGraph.value, nodes: [...nodes.value], edges: [...edges.value] };
  const idMap = new Map<string, string>();
  const freshNodes: FlowNode[] = [];
  for (const node of data.nodes) {
    const fresh: FlowNode = {
      ...node,
      id: genNodeId(node.kind, working),
      x: Math.round(node.x + dx),
      y: Math.round(node.y + dy),
      readonly: false
    };
    idMap.set(node.id, fresh.id);
    freshNodes.push(fresh);
    working.nodes.push(fresh);
  }
  const freshEdges: FlowEdge[] = [];
  for (const edge of data.edges) {
    const source = idMap.get(edge.source);
    const targetId = idMap.get(edge.target);
    if (source && targetId) {
      const fresh: FlowEdge = {
        ...edge,
        id: genEdgeId(working),
        source,
        target: targetId,
        waypoints: [],
        readonly: false
      };
      freshEdges.push(fresh);
      working.edges.push(fresh);
    }
  }
  snapshot();
  nodes.value.push(...freshNodes);
  edges.value.push(...freshEdges);
  selected.value = null;
  selectedNodeIds.value = freshNodes.map(n => n.id);
  emit('change');
  toast(`已粘贴 ${freshNodes.length} 个节点`);
}

function duplicateSelection() {
  copySelection();
  pasteClipboard({ offset: { x: 28, y: 28 } });
}

function selectAll() {
  clearSelection();
  selectedNodeIds.value = nodes.value.filter(n => !n.readonly).map(n => n.id);
}

/** 方向键微调：1px，Shift 10px；微调也走撤销栈与连线重接 */
function nudge(dx: number, dy: number) {
  if (props.readonly) return;
  const picked = selectedEditableNodes();
  if (!picked.length) return;
  snapshot();
  for (const node of picked) {
    node.x += dx;
    node.y += dy;
  }
  reattachEdges(picked.map(n => n.id));
  emit('change');
}

/** 套用一批坐标（对齐 / 分布 / 一键整理），统一走快照与重接 */
function applyPositions(positions: Map<string, FlowPoint>, resetRoutes = false) {
  if (!positions.size) return;
  snapshot();
  for (const node of nodes.value) {
    const next = positions.get(node.id);
    if (next) {
      node.x = next.x;
      node.y = next.y;
    }
  }
  if (resetRoutes) {
    for (const edge of edges.value) edge.waypoints = [];
  } else {
    reattachEdges([...positions.keys()]);
  }
  emit('change');
}

function applyAlign(mode: AlignMode) {
  if (props.readonly) return;
  const picked = selectedEditableNodes();
  if (picked.length < 2) {
    toast('先选中至少 2 个节点');
    return;
  }
  applyPositions(alignNodes(picked, mode));
  alignMenuOpen.value = false;
}

/** 一键整理：按流程层级重排节点，自动线按新位置重画（可 Ctrl+Z 撤销） */
function autoLayout() {
  if (props.readonly || !nodes.value.length) return;
  applyPositions(layoutGraph(nodes.value, edges.value), true);
  toast('已按流程层级整理，Ctrl+Z 可撤销');
}

function bringToFront() {
  if (props.readonly) return;
  const ids = new Set(selectedNodeIds.value);
  if (!ids.size) return;
  snapshot();
  const picked = nodes.value.filter(n => ids.has(n.id));
  nodes.value = [...nodes.value.filter(n => !ids.has(n.id)), ...picked];
  emit('change');
}

function toggleGridSnap() {
  gridSnap.value = !gridSnap.value;
  toast(gridSnap.value ? '网格吸附：开' : '网格吸附：关');
}

function setScale(next: number, anchor?: FlowPoint) {
  const rect = svgRef.value?.getBoundingClientRect();
  const px = anchor?.x ?? (rect?.width ?? 0) / 2;
  const py = anchor?.y ?? (rect?.height ?? 0) / 2;
  const old = view.value.scale;
  const clamped = Math.min(2, Math.max(0.3, next));
  view.value.x = px - ((px - view.value.x) * clamped) / old;
  view.value.y = py - ((py - view.value.y) * clamped) / old;
  view.value.scale = clamped;
}

function resetView() {
  view.value = { x: 40, y: 40, scale: 1 };
}

/** 适应画布：整张图居中放进视口，加载完 / Ctrl+1 / 双击空白都能用 */
function fitView() {
  const rect = svgRef.value?.getBoundingClientRect();
  if (!rect) return;
  const next = fitViewOf(nodes.value, { width: rect.width, height: rect.height });
  if (next) view.value = next;
}

/** 拖动时先网格吸附，再与其它节点基线对齐；对齐优先，参考线同步显示 */
function snappedPosition(box: FlowRect, excluded: Set<string>) {
  let nx = gridSnap.value ? snapToGrid(box.x) : Math.round(box.x);
  let ny = gridSnap.value ? snapToGrid(box.y) : Math.round(box.y);
  const others = nodes.value.filter(n => !excluded.has(n.id));
  const result = snapRect({ x: nx, y: ny, w: box.w, h: box.h }, others);
  nx = Math.round(nx + result.dx);
  ny = Math.round(ny + result.dy);
  guides.value = result.guides;
  return { x: nx, y: ny };
}

// eslint-disable-next-line complexity -- 拖拽分支按手势类型平铺（框选 / 单选 / 多选 / 拉线 / 改接 / 拐点 / 线段），拆分会打散时序
function flushDrag() {
  rafId = 0;
  const p = pendingPoint;
  const state = drag.value;
  if (!p || state.type === 'none' || state.type === 'pan') return;

  if (state.type === 'marquee') {
    state.current = p;
    return;
  }
  if (state.type === 'node') {
    const node = nodeMap.value.get(state.id);
    if (!node) return;
    if (!state.moved) {
      snapshot();
      state.moved = true;
    }
    const next = snappedPosition(
      { x: p.x - state.offsetX, y: p.y - state.offsetY, w: node.w, h: node.h },
      new Set([state.id])
    );
    node.x = next.x;
    node.y = next.y;
    reattachEdges([state.id]);
  } else if (state.type === 'nodes') {
    if (!state.moved) {
      snapshot();
      state.moved = true;
    }
    const dx = p.x - state.start.x;
    const dy = p.y - state.start.y;
    const minX = Math.min(...state.origins.map(o => o.x));
    const minY = Math.min(...state.origins.map(o => o.y));
    const maxX = Math.max(...state.origins.map(o => o.x + o.w));
    const maxY = Math.max(...state.origins.map(o => o.y + o.h));
    const box = snappedPosition({ x: minX + dx, y: minY + dy, w: maxX - minX, h: maxY - minY }, new Set(state.ids));
    const finalDx = box.x - minX;
    const finalDy = box.y - minY;
    for (const origin of state.origins) {
      const node = nodeMap.value.get(origin.id);
      if (node) {
        node.x = Math.round(origin.x + finalDx);
        node.y = Math.round(origin.y + finalDy);
      }
    }
    reattachEdges(state.ids);
  } else if (state.type === 'connect' || state.type === 'reconnect') {
    state.point = p;
    const hit = hitNode(p);
    const from = dragOrigin(state);
    const usable = hit && (state.type === 'reconnect' ? hit.id !== excludedEndpoint(state) : hit.id !== state.sourceId);
    state.targetId = usable && hit ? hit.id : '';
    state.targetSide = usable && hit ? dropAnchorSide(hit, p, from) : null;
    hoverId.value = state.targetId;
  } else if (state.type === 'waypoint') {
    const edge = edges.value.find(e => e.id === state.edgeId);
    if (!edge) return;
    if (!state.moved) {
      snapshot();
      const fixed = state.points.map(item => ({ ...item }));
      if (state.insertAt >= 0) {
        fixed.splice(state.insertAt, 0, { x: Math.round(p.x), y: Math.round(p.y) });
      }
      edge.waypoints = fixed;
      state.moved = true;
    }
    const point = edge.waypoints[state.index];
    if (point) {
      edge.waypoints[state.index] = { x: Math.round(p.x), y: Math.round(p.y) };
    }
  } else if (state.type === 'segment') {
    const edge = edges.value.find(e => e.id === state.edgeId);
    if (!edge) return;
    if (!state.moved) {
      snapshot();
      state.moved = true;
    }
    edge.waypoints = moveSegment(state.points, state.index, p);
  }
}

/** 改接端点时，另一端节点不能作为新目标，否则会连成自环 */
function excludedEndpoint(state: Extract<DragState, { type: 'reconnect' }>): string {
  const edge = edges.value.find(e => e.id === state.edgeId);
  if (!edge) return '';
  return state.which === 'source' ? edge.target : edge.source;
}

/**
 * 拉线 / 改接时的「来向」起点：拉线用源锚点，改接用另一端节点中心。
 * dropAnchorSide 靠它判断落在节点内部时该从哪条边进，避免总是选中左边。
 */
function dragOrigin(
  state: Extract<DragState, { type: 'connect' }> | Extract<DragState, { type: 'reconnect' }>
): FlowPoint {
  if (state.type === 'connect') {
    const source = nodeMap.value.get(state.sourceId);
    return source ? anchorPointOf(source, state.sourceSide) : state.point;
  }
  const edge = edges.value.find(item => item.id === state.edgeId);
  const otherId = edge ? excludedEndpoint(state) : '';
  const other = nodeMap.value.get(otherId);
  return other ? { x: other.x + other.w / 2, y: other.y + other.h / 2 } : state.point;
}

/** 双击统一在 svg 根处理：节点改 name、连线改文字、蓝点删拐点、空白适应画布 */
function onDoubleClick(e: MouseEvent) {
  if (spaceDown.value) return;
  const target = e.target as Element;
  // pointer capture 可能把 dblclick 的 target 变成 <svg>，此时用 pointerdown 记下的真实命中回退
  const waypoint = target.closest('[data-waypoint]')?.getAttribute('data-waypoint') || lastPointerHit.waypoint;
  if (waypoint) {
    const [, rawIndex] = waypoint.split(':');
    removeWaypoint(Number(rawIndex));
    return;
  }
  const nodeId = target.closest('[data-node]')?.getAttribute('data-node') || lastPointerHit.nodeId;
  if (nodeId) {
    const node = nodeMap.value.get(nodeId);
    if (node) startNodeEdit(node);
    return;
  }
  const edgeId = target.closest('[data-edge]')?.getAttribute('data-edge') || lastPointerHit.edgeId;
  if (edgeId) {
    startEdgeEdit(edgeId);
    return;
  }
  if (!props.readonly) fitView();
}

/** 空格 / 中键拖动只平移画布，只读页也能用 */
function beginPan(e: PointerEvent) {
  drag.value = {
    type: 'pan',
    startX: e.clientX,
    startY: e.clientY,
    originX: view.value.x,
    originY: view.value.y
  };
  svgRef.value?.setPointerCapture(e.pointerId);
}

// eslint-disable-next-line complexity -- 命中优先级按「平移 > 端点 > 折点 > 加拐点 > 锚点 > 线段 > 节点 > 连线 > 框选」逐层判定，拆分会打散优先级
function onPointerDown(e: PointerEvent) {
  if (contextMenu.value) contextMenu.value = null;
  alignMenuOpen.value = false;
  // 空格或中键一律平移：不选中、不拉线、不框选
  if ((spaceDown.value && e.button === 0) || e.button === 1) {
    if (e.button === 1) e.preventDefault();
    beginPan(e);
    return;
  }
  const target = e.target as Element;
  if (props.readonly) {
    if (e.button === 0 && !target.closest('[data-node]') && !target.closest('[data-edge]')) beginPan(e);
    return;
  }
  if (e.button !== 0) return;

  const endpointEl = target.closest('[data-endpoint]');
  const waypointEl = target.closest('[data-waypoint]');
  const addEl = target.closest('[data-add-waypoint]');
  const anchorEl = target.closest('[data-anchor]');
  const segmentEl = target.closest('[data-segment]');
  const nodeEl = target.closest('[data-node]');
  const edgeEl = target.closest('[data-edge]');
  lastPointerHit = {
    nodeId: nodeEl?.getAttribute('data-node') || '',
    // 段 hit 不在 [data-edge] 组内，双击线段改文字要靠这里回退
    edgeId: edgeEl?.getAttribute('data-edge') || segmentEl?.getAttribute('data-segment')?.split(':')[0] || '',
    waypoint: waypointEl?.getAttribute('data-waypoint') || ''
  };
  const p = toCanvasPoint(e);
  lastPointer.value = p;

  if (endpointEl) {
    const [edgeId, rawWhich] = (endpointEl.getAttribute('data-endpoint') || '').split(':');
    const shown = renderEdges.value.find(item => item.id === edgeId);
    if (shown && !shown.readonly) {
      drag.value = {
        type: 'reconnect',
        edgeId,
        which: rawWhich === 'target' ? 'target' : 'source',
        point: p,
        targetId: '',
        targetSide: null
      };
    }
  } else if (waypointEl) {
    const [edgeId, rawIndex] = (waypointEl.getAttribute('data-waypoint') || '').split(':');
    const shown = renderEdges.value.find(item => item.id === edgeId);
    if (shown && !shown.readonly) {
      drag.value = {
        type: 'waypoint',
        edgeId,
        points: shown.points.map(item => ({ ...item })),
        index: Number(rawIndex),
        insertAt: -1,
        moved: false
      };
    }
  } else if (addEl) {
    const [edgeId, rawIndex] = (addEl.getAttribute('data-add-waypoint') || '').split(':');
    const shown = renderEdges.value.find(item => item.id === edgeId);
    if (shown && !shown.readonly) {
      const insertAt = Number(rawIndex) + 1;
      drag.value = {
        type: 'waypoint',
        edgeId,
        points: shown.points.map(item => ({ ...item })),
        index: insertAt,
        insertAt,
        moved: false
      };
    }
  } else if (anchorEl) {
    const [sourceId, rawSide] = (anchorEl.getAttribute('data-anchor') || '').split(':');
    const sourceSide = normalizeAnchorSide(rawSide) || 'right';
    const source = nodeMap.value.get(sourceId);
    if (!source || source.readonly) return;
    drag.value = {
      type: 'connect',
      sourceId,
      sourceSide,
      point: anchorPointOf(source, sourceSide),
      targetId: '',
      targetSide: null
    };
  } else if (segmentEl) {
    const [edgeId, rawIndex] = (segmentEl.getAttribute('data-segment') || '').split(':');
    const shown = renderEdges.value.find(item => item.id === edgeId);
    if (shown && !shown.readonly) {
      drag.value = {
        type: 'segment',
        edgeId,
        index: Number(rawIndex),
        points: shown.points.map(item => ({ ...item })),
        moved: false
      };
    }
  } else if (nodeEl) {
    const id = nodeEl.getAttribute('data-node') || '';
    const node = nodeMap.value.get(id);
    if (!node) return;
    if (e.shiftKey) {
      selected.value = null;
      if (node.readonly) return;
      selectedNodeIds.value = selectedNodeIds.value.includes(id)
        ? selectedNodeIds.value.filter(item => item !== id)
        : [...selectedNodeIds.value, id];
      return;
    }
    if (node.readonly) {
      clearSelection();
      return;
    }
    if (selectedNodeIds.value.length > 1 && selectedNodeIds.value.includes(id)) {
      const group: FlowNode[] = [];
      for (const nid of selectedNodeIds.value) {
        const item = nodeMap.value.get(nid);
        if (item && !item.readonly) group.push(item);
      }
      selected.value = { type: 'node', id };
      drag.value = {
        type: 'nodes',
        ids: group.map(n => n.id),
        origins: group.map(n => ({ id: n.id, x: n.x, y: n.y, w: n.w, h: n.h })),
        start: p,
        moved: false
      };
    } else {
      selected.value = { type: 'node', id };
      selectedNodeIds.value = [id];
      drag.value = { type: 'node', id, offsetX: p.x - node.x, offsetY: p.y - node.y, moved: false };
    }
  } else if (edgeEl) {
    selected.value = { type: 'edge', id: edgeEl.getAttribute('data-edge') || '' };
    selectedNodeIds.value = [];
  } else {
    selected.value = null;
    if (!e.shiftKey) selectedNodeIds.value = [];
    drag.value = { type: 'marquee', start: p, current: p, additive: e.shiftKey };
  }
  svgRef.value?.setPointerCapture(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
  lastPointer.value = toCanvasPoint(e);
  const state = drag.value;
  if (state.type === 'none') return;
  if (state.type === 'pan') {
    view.value.x = state.originX + (e.clientX - state.startX);
    view.value.y = state.originY + (e.clientY - state.startY);
    return;
  }
  pendingPoint = toCanvasPoint(e);
  if (!rafId) rafId = requestAnimationFrame(flushDrag);
}

/** 抬手结算框选：拖动不足 3px 视为单击空白，只读占位块不参与多选 */
function finishMarquee(state: Extract<DragState, { type: 'marquee' }>) {
  const rect = rectFromPoints(state.start, state.current);
  if (rect.w < 3 && rect.h < 3) {
    if (!state.additive) clearSelection();
    return;
  }
  const hits = nodesInRect(nodes.value, rect).map(n => n.id);
  selected.value = null;
  selectedNodeIds.value = state.additive ? [...new Set([...selectedNodeIds.value, ...hits])] : hits;
}

/** 拉线结算：8 个连接点任选，目标侧按吸附结果记录；重复线 / 自环不创建 */
function finishConnect(state: Extract<DragState, { type: 'connect' }>, p: FlowPoint) {
  const hit = hitNode(p);
  if (!hit || hit.id === state.sourceId || !state.targetId) return;
  const side = state.targetSide || dropAnchorSide(hit, p, dragOrigin(state));
  const exists = edges.value.some(edge => edge.source === state.sourceId && edge.target === hit.id);
  if (exists) {
    toast('这两个节点之间已经有连线了');
    return;
  }
  snapshot();
  edges.value.push({
    id: genEdgeId({ ...props.graph, nodes: nodes.value, edges: edges.value }),
    source: state.sourceId,
    target: hit.id,
    readonly: false,
    waypoints: [],
    sourceSide: state.sourceSide,
    targetSide: side
  });
  emit('change');
}

/** 端点改接结算：保持连线 id 不变（步骤配置不受影响），只换端点并回到自动路由 */
function finishReconnect(state: Extract<DragState, { type: 'reconnect' }>, p: FlowPoint) {
  const edge = edges.value.find(item => item.id === state.edgeId);
  if (!edge || !state.targetId) return;
  const hit = nodeMap.value.get(state.targetId);
  if (!hit) return;
  const source = state.which === 'source' ? state.targetId : edge.source;
  const targetId = state.which === 'target' ? state.targetId : edge.target;
  const side = state.targetSide || dropAnchorSide(hit, p, dragOrigin(state));
  if (
    source === targetId ||
    edges.value.some(item => item.id !== edge.id && item.source === source && item.target === targetId)
  ) {
    toast('不能连成自环或重复连线');
    return;
  }
  snapshot();
  if (state.which === 'source') {
    edge.source = state.targetId;
    edge.sourceSide = side;
  } else {
    edge.target = state.targetId;
    edge.targetSide = side;
  }
  edge.waypoints = [];
  emit('change');
}

function onPointerUp(e: PointerEvent) {
  // 抬手时可能还有一帧没 flush，按最终位置补一次，避免拖到最后丢几像素
  if (rafId) {
    cancelAnimationFrame(rafId);
    pendingPoint = toCanvasPoint(e);
    flushDrag();
  }
  const state = drag.value;
  if (state.type === 'marquee') {
    finishMarquee(state);
  } else if (state.type === 'connect') {
    finishConnect(state, toCanvasPoint(e));
  } else if (state.type === 'reconnect') {
    finishReconnect(state, toCanvasPoint(e));
  } else if (
    (state.type === 'node' || state.type === 'nodes' || state.type === 'waypoint' || state.type === 'segment') &&
    state.moved
  ) {
    emit('change');
  }
  hoverId.value = '';
  guides.value = [];
  drag.value = { type: 'none' };
  if (svgRef.value?.hasPointerCapture(e.pointerId)) svgRef.value.releasePointerCapture(e.pointerId);
}

function onWheel(e: WheelEvent) {
  e.preventDefault();
  const rect = svgRef.value?.getBoundingClientRect();
  if (!rect) return;
  setScale(view.value.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1), { x: e.clientX - rect.left, y: e.clientY - rect.top });
}

function onKeyUp(e: KeyboardEvent) {
  if (e.code === 'Space') spaceDown.value = false;
}

/** 按住空格切走窗口时 keyup 会丢，兜底复位平移模式与未完成的工具拖放 */
function onWindowBlur() {
  spaceDown.value = false;
  toolDrag.value = null;
  contextMenu.value = null;
  alignMenuOpen.value = false;
}

/** 点击菜单 / 工具条之外收起浮层，避免右键菜单一直挂着 */
function onWindowPointerDown(e: PointerEvent) {
  const target = e.target as Element;
  if (target.closest?.('.canvas-menu') || target.closest?.('.canvas-toolbar') || target.closest?.('.align-popover'))
    return;
  contextMenu.value = null;
  alignMenuOpen.value = false;
}

/**
 * 工具条拖放：按钮上 pointerdown 起手势，window 上收尾。
 * 点击（位移 < 4px）保持原来的「加到画布中心」，拖进画布则按落点生成，拖到外面视为取消。
 */
function onToolPointerDown(kind: 'start' | 'userTask' | 'end', e: PointerEvent) {
  if (props.readonly || spaceDown.value || e.button !== 0) return;
  if (kind === 'start' && hasStart.value) return;
  e.preventDefault();
  toolDrag.value = {
    kind,
    clientX: e.clientX,
    clientY: e.clientY,
    startX: e.clientX,
    startY: e.clientY,
    moved: false
  };
}

function onWindowPointerMove(e: PointerEvent) {
  const state = toolDrag.value;
  if (!state) return;
  state.clientX = e.clientX;
  state.clientY = e.clientY;
  if (Math.hypot(e.clientX - state.startX, e.clientY - state.startY) > 4) state.moved = true;
}

function onWindowPointerUp(e: PointerEvent) {
  const state = toolDrag.value;
  if (!state) return;
  toolDrag.value = null;
  if (!state.moved) {
    addNode(state.kind);
    return;
  }
  const rect = svgRef.value?.getBoundingClientRect();
  if (!rect) return;
  const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
  if (inside) addNode(state.kind, toCanvasPointFromClient(e.clientX, e.clientY));
}

function onWindowPointerCancel() {
  toolDrag.value = null;
}

function toolLabel(kind: 'start' | 'userTask' | 'end'): string {
  return nodeTools.find(tool => tool.kind === kind)?.label || '';
}

interface MenuItem {
  key: string;
  label: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
}

/** 右键菜单按选中类型给项，只读页只留查看类操作 */
const menuItems = computed<MenuItem[]>(() => {
  const nodeCount = selectedEditableNodes().length;
  const edgeSelected = selected.value?.type === 'edge';
  if (props.readonly) {
    return [
      { key: 'selectAll', label: '全选节点', hint: 'Ctrl+A' },
      { key: 'fit', label: '适应画布', hint: 'Ctrl+1' }
    ];
  }
  const items: MenuItem[] = [];
  if (nodeCount) {
    items.push({
      key: 'rename',
      label: nodeCount > 1 ? '重命名（单选时）' : '重命名',
      hint: 'F2',
      disabled: nodeCount > 1
    });
    items.push({ key: 'copy', label: '复制', hint: 'Ctrl+C' });
    items.push({ key: 'cut', label: '剪切', hint: 'Ctrl+X' });
    items.push({ key: 'duplicate', label: '原地复制', hint: 'Ctrl+D' });
    items.push({ key: 'front', label: '置于顶层' });
    items.push({ key: 'delete', label: '删除', hint: 'Delete', danger: true });
  } else if (edgeSelected) {
    items.push({ key: 'rename', label: '编辑连线文字', hint: 'F2' });
    items.push({ key: 'reset', label: '恢复自动路由', hint: 'R' });
    items.push({ key: 'delete', label: '删除连线', hint: 'Delete', danger: true });
  }
  items.push({ key: 'paste', label: '粘贴', hint: 'Ctrl+V', disabled: !clipboard.value });
  items.push({ key: 'selectAll', label: '全选节点', hint: 'Ctrl+A' });
  items.push({ key: 'align', label: '对齐与分布', disabled: nodeCount < 2 });
  items.push({ key: 'layout', label: '一键整理（可撤销）' });
  items.push({
    key: 'resetAllRoutes',
    label: '全部连线恢复自动路由',
    disabled: !edges.value.some(e => !e.readonly && e.waypoints.length >= 2)
  });
  items.push({ key: 'grid', label: gridSnap.value ? '关闭网格吸附' : '开启网格吸附', hint: 'G' });
  items.push({ key: 'fit', label: '适应画布', hint: 'Ctrl+1' });
  return items;
});

function onContextMenu(e: MouseEvent) {
  e.preventDefault();
  if (spaceDown.value) return;
  // 菜单靠右下时收进视口，否则最后几项会被窗口裁掉
  const estimatedHeight = menuItems.value.length * 30 + 12;
  contextMenu.value = {
    x: Math.min(e.clientX, Math.max(8, window.innerWidth - 190)),
    y: Math.min(e.clientY, Math.max(8, window.innerHeight - estimatedHeight))
  };
  alignMenuOpen.value = false;
  // 右键落在未选中的节点上先选中它，菜单动作才有明确对象
  const id = (e.target as Element).closest('[data-node]')?.getAttribute('data-node');
  if (id && !props.readonly && !selectedNodeIds.value.includes(id)) {
    const node = nodeMap.value.get(id);
    if (node && !node.readonly) {
      selected.value = { type: 'node', id };
      selectedNodeIds.value = [id];
    }
  }
}

function onMenuClick(key: string) {
  contextMenu.value = null;
  if (key === 'rename') {
    const sel = selected.value;
    if (sel?.type === 'node') {
      const node = nodeMap.value.get(sel.id);
      if (node) startNodeEdit(node);
    } else if (sel?.type === 'edge') {
      startEdgeEdit(sel.id);
    }
  } else if (key === 'copy') copySelection();
  else if (key === 'cut') copySelection(true);
  else if (key === 'duplicate') duplicateSelection();
  else if (key === 'paste') pasteClipboard({ at: lastPointer.value });
  else if (key === 'delete') removeSelected();
  else if (key === 'front') bringToFront();
  else if (key === 'reset') resetSelectedEdgeRoute();
  else if (key === 'resetAllRoutes') resetAllEdgeRoutes();
  else if (key === 'selectAll') selectAll();
  else if (key === 'align') alignMenuOpen.value = true;
  else if (key === 'layout') autoLayout();
  else if (key === 'grid') toggleGridSnap();
  else if (key === 'fit') fitView();
}

/** F2：编辑当前选中对象，节点改 name、连线写线上文字 */
function editSelected() {
  const sel = selected.value;
  if (!sel || props.readonly) return;
  if (sel.type === 'node') {
    const node = nodeMap.value.get(sel.id);
    if (node) startNodeEdit(node);
  } else {
    startEdgeEdit(sel.id);
  }
}

// eslint-disable-next-line complexity -- 快捷键分支按功能平铺（平移 / 剪贴板 / 选择 / 缩放 / 微调 / 编辑），拆分反而不好对照
function onKeyDown(e: KeyboardEvent) {
  if (isTyping()) return;
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();

  if (e.code === 'Space' && !mod && !e.altKey) {
    e.preventDefault();
    spaceDown.value = true;
    return;
  }
  if (e.key === 'Escape') {
    if (editing.value) cancelEdit();
    else if (contextMenu.value || alignMenuOpen.value) {
      contextMenu.value = null;
      alignMenuOpen.value = false;
    } else if (drag.value.type !== 'none') {
      drag.value = { type: 'none' };
      guides.value = [];
    } else clearSelection();
    return;
  }
  if (mod && key === 'a') {
    e.preventDefault();
    selectAll();
    return;
  }
  if (mod && key === 'c') {
    e.preventDefault();
    copySelection();
    return;
  }
  if (mod && key === 'x') {
    e.preventDefault();
    copySelection(true);
    return;
  }
  if (mod && key === 'v') {
    e.preventDefault();
    pasteClipboard({ at: lastPointer.value });
    return;
  }
  if (mod && key === 'd') {
    e.preventDefault();
    duplicateSelection();
    return;
  }
  if (mod && (key === 'z' || key === 'y')) {
    e.preventDefault();
    if (key === 'y' || e.shiftKey) redo();
    else undo();
    return;
  }
  if (mod && key === '0') {
    e.preventDefault();
    resetView();
    return;
  }
  if (mod && key === '1') {
    e.preventDefault();
    fitView();
    return;
  }
  if (mod && (e.key === '+' || e.key === '=' || e.key === '-')) {
    e.preventDefault();
    setScale(view.value.scale * (e.key === '-' ? 1 / 1.15 : 1.15));
    return;
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if ((selected.value || selectedNodeIds.value.length) && !props.readonly) {
      e.preventDefault();
      removeSelected();
    }
    return;
  }
  if (e.key === 'F2') {
    e.preventDefault();
    editSelected();
    return;
  }
  if (e.key.startsWith('Arrow')) {
    const step = e.shiftKey ? 10 : 1;
    const stepX: Record<string, number> = { ArrowLeft: -step, ArrowRight: step };
    const stepY: Record<string, number> = { ArrowUp: -step, ArrowDown: step };
    const dx = stepX[e.key] || 0;
    const dy = stepY[e.key] || 0;
    if (dx || dy) {
      e.preventDefault();
      nudge(dx, dy);
    }
    return;
  }
  if (!mod && key === 'r') {
    e.preventDefault();
    resetSelectedEdgeRoute();
    return;
  }
  if (!mod && key === 'g') {
    e.preventDefault();
    toggleGridSnap();
  }
}

function isTyping(): boolean {
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea';
}

function isAnchorTarget(nodeId: string, slot: AnchorSlot): boolean {
  return hoverAnchor.value === `${nodeId}:${slot.side}`;
}

onMounted(() => {
  svgRef.value?.addEventListener('wheel', onWheel, { passive: false });
  // 首帧适应画布并把粘贴落点初始化到视口中心，避免一进来 Ctrl+V 粘到画布原点
  requestAnimationFrame(() => {
    fitView();
    const rect = svgRef.value?.getBoundingClientRect();
    if (rect) {
      lastPointer.value = {
        x: (rect.width / 2 - view.value.x) / view.value.scale,
        y: (rect.height / 2 - view.value.y) / view.value.scale
      };
    }
  });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('pointerdown', onWindowPointerDown);
  window.addEventListener('pointermove', onWindowPointerMove);
  window.addEventListener('pointerup', onWindowPointerUp);
  window.addEventListener('pointercancel', onWindowPointerCancel);
});

onBeforeUnmount(() => {
  svgRef.value?.removeEventListener('wheel', onWheel);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('blur', onWindowBlur);
  window.removeEventListener('pointerdown', onWindowPointerDown);
  window.removeEventListener('pointermove', onWindowPointerMove);
  window.removeEventListener('pointerup', onWindowPointerUp);
  window.removeEventListener('pointercancel', onWindowPointerCancel);
  window.clearTimeout(toastTimer);
  if (rafId) cancelAnimationFrame(rafId);
});

function getGraph(): FlowGraph {
  return {
    ...props.graph,
    nodes: nodes.value.map(n => ({ ...n })),
    edges: edges.value.map(e => ({ ...e, waypoints: [...e.waypoints] }))
  };
}

defineExpose({ getGraph, resetView, fitView });
</script>

<template>
  <div class="flow-canvas" :class="{ 'is-readonly': readonly }">
    <svg
      ref="svgRef"
      class="flow-svg"
      :class="{ 'is-space': spaceDown, 'is-readonly': readonly, 'is-connecting': isConnecting }"
      width="100%"
      height="100%"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @dblclick="onDoubleClick"
      @contextmenu="onContextMenu"
      @auxclick.prevent
    >
      <defs>
        <marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 1 L9 5 L0 9 Z" :fill="LINE" />
        </marker>
        <marker
          id="flow-arrow-active"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M0 1 L9 5 L0 9 Z" :fill="ACCENT" />
        </marker>
        <pattern id="flow-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" :fill="HAIRLINE" />
        </pattern>
      </defs>

      <g :transform="`translate(${view.x} ${view.y}) scale(${view.scale})`">
        <rect x="-10000" y="-10000" width="20000" height="20000" fill="url(#flow-grid)" />

        <!-- 拖动时的智能对齐参考线，先于节点绘制，不抢指针事件 -->
        <g v-if="guides.length" class="guide-layer">
          <template v-for="guide in guides">
            <line
              v-if="guide.axis === 'x'"
              :key="`x-${guide.value}`"
              :x1="guide.value"
              :y1="guide.from"
              :x2="guide.value"
              :y2="guide.to"
              class="guide-line"
            />
            <line
              v-else
              :key="`y-${guide.value}`"
              :x1="guide.from"
              :y1="guide.value"
              :x2="guide.to"
              :y2="guide.value"
              class="guide-line"
            />
          </template>
        </g>

        <g class="flow-edges">
          <g
            v-for="edge in renderEdges"
            :key="edge.id"
            :data-edge="edge.id"
            class="flow-edge"
            :class="{
              'is-selected': selected?.type === 'edge' && selected.id === edge.id,
              'is-readonly': edge.readonly
            }"
          >
            <path :d="edge.d" class="edge-hit" />
            <path
              :d="edge.d"
              class="edge-line"
              :marker-end="
                selected?.type === 'edge' && selected.id === edge.id ? 'url(#flow-arrow-active)' : 'url(#flow-arrow)'
              "
            />
            <g v-if="edge.label" :transform="`translate(${edge.labelPos.x} ${edge.labelPos.y})`" class="edge-label">
              <rect :x="-edge.labelW / 2" y="-9" :width="edge.labelW" height="18" rx="3" class="edge-label-bg" />
              <text x="0" y="4" text-anchor="middle" class="edge-label-text">{{ edge.labelText }}</text>
            </g>
          </g>
        </g>

        <!-- 选中连线时每段都能整体拖动；此层在拐点层之下，蓝点与小方块仍可点 -->
        <g v-if="segmentHits.length" class="segment-layer">
          <path
            v-for="hit in segmentHits"
            :key="hit.key"
            :d="hit.d"
            :data-segment="`${hit.edgeId}:${hit.index}`"
            :class="hit.axis === 'y' ? 'segment-hit is-horizontal' : 'segment-hit is-vertical'"
          />
        </g>

        <path v-if="connectPreview" :d="connectPreview" class="edge-preview" />

        <g
          v-for="node in nodes"
          :key="node.id"
          :data-node="node.id"
          class="flow-node"
          :class="{
            'is-selected': selectedNodeIds.includes(node.id),
            'is-hover': hoverId === node.id,
            'is-readonly': node.readonly
          }"
          :transform="`translate(${node.x} ${node.y})`"
        >
          <template v-if="node.kind === 'start' || node.kind === 'end'">
            <circle
              :cx="node.w / 2"
              :cy="node.h / 2"
              :r="node.w / 2 - 1"
              fill="#ffffff"
              :stroke="node.kind === 'start' ? ACCENT : '#94a3b8'"
              stroke-width="1.5"
            />
            <circle v-if="node.kind === 'start'" :cx="node.w / 2" :cy="node.h / 2" r="5" :fill="ACCENT" />
            <circle
              v-else
              :cx="node.w / 2"
              :cy="node.h / 2"
              :r="node.w / 2 - 6"
              fill="none"
              stroke="#94a3b8"
              stroke-width="1.5"
            />
            <text :x="node.w / 2" :y="node.h + 17" text-anchor="middle" class="node-caption">
              {{ shortName(node.name, 8) }}
            </text>
          </template>

          <template v-else-if="node.kind === 'userTask'">
            <!-- 尺寸必须取 node.w/node.h：老图 DI 常是 100×80，写死 132×64 会让下/右锚点偏离边框 -->
            <rect :width="node.w" :height="node.h" rx="8" fill="#ffffff" :stroke="HAIRLINE" stroke-width="1" />
            <rect width="3" :height="node.h" rx="1.5" :fill="ACCENT" />
            <text x="16" :y="taskTitleY(node.h)" class="node-title">{{ shortName(node.name) }}</text>
            <text x="16" :y="taskSubtitleY(node.h)" class="node-subtitle">用户任务</text>
          </template>

          <template v-else>
            <rect
              :width="node.w"
              :height="node.h"
              rx="8"
              fill="#f1f3f6"
              stroke="#c2c9d2"
              stroke-width="1"
              stroke-dasharray="4 3"
            />
            <text :x="node.w / 2" :y="node.h / 2 - 2" text-anchor="middle" class="node-subtitle">
              {{ shortName(node.name || node.tagName || '') }}
            </text>
            <text :x="node.w / 2" :y="node.h / 2 + 14" text-anchor="middle" class="node-tag">
              {{ node.tagName }}
            </text>
          </template>

          <!--
            20261110-chenweihua：运行时高亮层（只读查看业务图时生效）。
            - 当前所在步骤：红框（虚线呼吸），与「红色框表示当前步骤」的图例一致；
            - 已审批过的步骤：绿色描边 + 右上角对勾徽标。
            该层只做展示，pointer-events:none，不影响画布原有拖拽 / 选中。
          -->
          <g v-if="currentIdSet.has(node.id) || doneIdSet.has(node.id)" class="node-hl">
            <template v-if="node.kind === 'start' || node.kind === 'end'">
              <circle :cx="node.w / 2" :cy="node.h / 2" :r="node.w / 2 + 5" :class="hlRingClass(node.id)" />
            </template>
            <template v-else>
              <rect x="-5" y="-5" :width="node.w + 10" :height="node.h + 10" rx="12" :class="hlRingClass(node.id)" />
            </template>
            <g v-if="doneIdSet.has(node.id)" :transform="`translate(${node.w - 1} ${-1})`" class="hl-badge">
              <circle r="8" />
              <path d="M-3.4 -0.2 l2.4 2.6 l4.4 -4.8" />
            </g>
          </g>

          <!-- 8 个连接点：四边中点 + 四角。拉线时全部显示并可选，落点吸附到最近一个 -->
          <template v-if="!node.readonly && !readonly">
            <circle
              v-for="slot in anchorSlotsOf(node)"
              :key="slot.side"
              :data-anchor="`${node.id}:${slot.side}`"
              :cx="slot.x"
              :cy="slot.y"
              :r="slot.corner ? 4.2 : 5.5"
              class="node-anchor"
              :class="{ 'is-corner': slot.corner, 'is-target': isAnchorTarget(node.id, slot) }"
            />
          </template>
        </g>

        <!-- 选中连线后才出现的折点编辑层：首尾可改接、中间可拖/删、段中可加拐点 -->
        <g v-if="selectedEdge" class="waypoint-layer">
          <circle
            v-for="dot in waypointDots"
            :key="dot.key"
            :data-waypoint="dot.removable ? `${dot.edgeId}:${dot.index}` : undefined"
            :data-endpoint="dot.endpoint ? `${dot.edgeId}:${dot.endpoint}` : undefined"
            :cx="dot.x"
            :cy="dot.y"
            :r="dot.removable || dot.endpoint ? 5.5 : 3.5"
            :class="dotClass(dot)"
            @dblclick.stop="!spaceDown && dot.removable ? removeWaypoint(dot.index) : undefined"
          />
          <rect
            v-for="handle in addHandles"
            :key="handle.key"
            :data-add-waypoint="`${handle.edgeId}:${handle.index}`"
            :x="handle.x - 4"
            :y="handle.y - 4"
            width="8"
            height="8"
            rx="1.5"
            class="waypoint-add"
          />
          <!-- 手调过的线才有这个按钮：一键丢掉固定折点，回到最近的自动路由 -->
          <g
            v-if="edgeResetChip"
            class="edge-reset"
            :transform="`translate(${edgeResetChip.x} ${edgeResetChip.y})`"
            @pointerdown.stop.prevent="resetSelectedEdgeRoute"
          >
            <rect x="-44" y="-10" width="88" height="20" rx="10" />
            <text x="0" y="4" text-anchor="middle">恢复自动路由</text>
          </g>
        </g>

        <!-- 拖动时跟随显示包围盒坐标 -->
        <g v-if="dragLabel" class="drag-label" :transform="`translate(${dragLabel.x} ${dragLabel.y - 24})`">
          <rect x="0" y="0" width="112" height="18" rx="3" class="drag-label-bg" />
          <text x="6" y="13" class="drag-label-text">{{ dragLabel.text }}</text>
        </g>

        <!-- 框选虚框：画布坐标，随整体 transform 缩放；不吃指针事件 -->
        <rect
          v-if="marqueeRect"
          :x="marqueeRect.x"
          :y="marqueeRect.y"
          :width="marqueeRect.w"
          :height="marqueeRect.h"
          fill="#2f6fdd"
          fill-opacity="0.08"
          stroke="#2f6fdd"
          stroke-width="1"
          stroke-dasharray="4 3"
          vector-effect="non-scaling-stroke"
          class="marquee"
        />
      </g>
    </svg>

    <!-- 画布顶部居中的悬浮工具条：节点工具 + 撤销重做 + 剪贴板 + 对齐 + 网格 + 整理 -->
    <!-- 20261109-chenweihua：只读查看时工具条全部置灰无意义，直接不渲染，画面只留流程图 -->
    <div v-if="!readonly" class="canvas-toolbar">
      <button
        v-for="tool in nodeTools"
        :key="tool.kind"
        type="button"
        class="tool-btn"
        :disabled="readonly || (tool.kind === 'start' && hasStart)"
        :title="`${tool.tip} · 点击加到画布中心，或直接拖到画布任意位置`"
        @pointerdown="onToolPointerDown(tool.kind, $event)"
      >
        <svg viewBox="0 0 20 20" class="tool-icon" fill="none" stroke="currentColor" stroke-width="1.4">
          <template v-if="tool.kind === 'start'">
            <circle cx="10" cy="10" r="7" />
            <circle cx="10" cy="10" r="2.2" fill="currentColor" stroke="none" />
          </template>
          <template v-else-if="tool.kind === 'userTask'">
            <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
            <path d="M6 8.5h7M6 11.5h4.5" stroke-linecap="round" />
          </template>
          <template v-else>
            <circle cx="10" cy="10" r="7" />
            <circle cx="10" cy="10" r="4.3" />
          </template>
        </svg>
        <span class="tool-tip">{{ tool.label }}</span>
      </button>
      <span class="tool-sep"></span>
      <button type="button" class="tool-btn" :disabled="undoStack.length === 0" title="撤销 Ctrl+Z" @click="undo">
        <svg viewBox="0 0 20 20" class="tool-icon" fill="none" stroke="currentColor" stroke-width="1.4">
          <path d="M7.5 5.5 4 9l3.5 3.5" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M4 9h7a4.5 4.5 0 0 1 0 9H8" stroke-linecap="round" />
        </svg>
        <span class="tool-tip">撤销</span>
      </button>
      <button
        type="button"
        class="tool-btn"
        :disabled="redoStack.length === 0"
        title="重做 Ctrl+Y / Ctrl+Shift+Z"
        @click="redo"
      >
        <svg viewBox="0 0 20 20" class="tool-icon" fill="none" stroke="currentColor" stroke-width="1.4">
          <path d="M12.5 5.5 16 9l-3.5 3.5" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M16 9H9a4.5 4.5 0 0 0 0 9h3" stroke-linecap="round" />
        </svg>
        <span class="tool-tip">重做</span>
      </button>
      <span class="tool-sep"></span>
      <button
        type="button"
        class="tool-btn"
        :disabled="readonly || selectedEditableNodes().length === 0"
        title="复制 Ctrl+C"
        @click="copySelection()"
      >
        <svg viewBox="0 0 20 20" class="tool-icon" fill="none" stroke="currentColor" stroke-width="1.4">
          <rect x="3" y="3" width="10" height="10" rx="2" />
          <path d="M7 13v2a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2" stroke-linecap="round" />
        </svg>
        <span class="tool-tip">复制</span>
      </button>
      <button
        type="button"
        class="tool-btn"
        :disabled="readonly || !clipboard"
        title="粘贴 Ctrl+V"
        @click="pasteClipboard({ at: lastPointer })"
      >
        <svg viewBox="0 0 20 20" class="tool-icon" fill="none" stroke="currentColor" stroke-width="1.4">
          <path d="M6 3h8v2H6z" />
          <rect x="4" y="5" width="12" height="12" rx="2" />
          <path d="M7.5 9h5M7.5 12.5h5" stroke-linecap="round" />
        </svg>
        <span class="tool-tip">粘贴</span>
      </button>
      <span class="tool-sep"></span>
      <button
        type="button"
        class="tool-btn"
        :class="{ 'is-active': alignMenuOpen }"
        :disabled="readonly || selectedEditableNodes().length < 2"
        title="对齐与分布（选中至少 2 个节点）"
        @click="alignMenuOpen = !alignMenuOpen"
      >
        <svg viewBox="0 0 20 20" class="tool-icon" fill="none" stroke="currentColor" stroke-width="1.4">
          <path d="M4 3v14" stroke-linecap="round" />
          <rect x="7" y="4" width="9" height="4" rx="1" />
          <rect x="7" y="12" width="6" height="4" rx="1" />
        </svg>
        <span class="tool-tip">对齐与分布</span>
      </button>
      <button
        type="button"
        class="tool-btn"
        :class="{ 'is-active': gridSnap }"
        :disabled="readonly"
        title="网格吸附 G"
        @click="toggleGridSnap"
      >
        <svg viewBox="0 0 20 20" class="tool-icon" fill="none" stroke="currentColor" stroke-width="1.2">
          <path d="M3 7h14M3 13h14M7 3v14M13 3v14" />
        </svg>
        <span class="tool-tip">网格吸附</span>
      </button>
      <button
        type="button"
        class="tool-btn"
        :disabled="readonly"
        title="一键按流程层级整理（Ctrl+Z 可撤销）"
        @click="autoLayout"
      >
        <svg viewBox="0 0 20 20" class="tool-icon" fill="none" stroke="currentColor" stroke-width="1.4">
          <path d="M3 10h4M13 10h4" stroke-linecap="round" />
          <rect x="7" y="6" width="6" height="8" rx="1.5" />
        </svg>
        <span class="tool-tip">一键整理</span>
      </button>

      <!-- 对齐浮层：只在点开时出现，避免工具条常驻一排难认的图标 -->
      <div v-if="alignMenuOpen" class="align-popover">
        <button
          v-for="item in ALIGN_ACTIONS"
          :key="item.mode"
          type="button"
          class="align-item"
          @click="applyAlign(item.mode)"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <!-- 右键上下文菜单：按选中类型给项，点外部或 Esc 收起 -->
    <div
      v-if="contextMenu"
      class="canvas-menu"
      :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
      @contextmenu.prevent
    >
      <button
        v-for="item in menuItems"
        :key="item.key"
        type="button"
        class="menu-item"
        :class="{ 'is-danger': item.danger }"
        :disabled="item.disabled"
        @click="onMenuClick(item.key)"
      >
        <span>{{ item.label }}</span>
        <span v-if="item.hint" class="menu-hint">{{ item.hint }}</span>
      </button>
    </div>

    <!-- 拖放幽灵：跟随视口坐标，不吃指针事件 -->
    <div
      v-if="toolDrag?.moved"
      class="tool-ghost"
      :style="{ left: `${toolDrag.clientX + 14}px`, top: `${toolDrag.clientY + 14}px` }"
    >
      {{ toolLabel(toolDrag.kind) }}
    </div>

    <!-- 右下缩放控件：百分比点击复位 100% -->
    <div class="zoom-control">
      <button type="button" title="缩小 Ctrl+-" @click="setScale(view.scale / 1.15)">−</button>
      <button type="button" class="zoom-value" title="点击复位 100%（Ctrl+0）" @click="resetView">
        {{ zoomPercent }}%
      </button>
      <button type="button" title="放大 Ctrl++" @click="setScale(view.scale * 1.15)">+</button>
      <span class="zoom-sep"></span>
      <button type="button" title="适应画布 Ctrl+1 / 双击空白" @click="fitView">适应</button>
    </div>

    <input
      v-if="editing"
      ref="editInput"
      v-model="editValue"
      class="flow-name-input"
      :style="editStyle"
      maxlength="40"
      :placeholder="editing.type === 'edge' ? '连线文字（可留空）' : '节点名称'"
      @keydown.enter="commitEdit"
      @keydown.esc="cancelEdit"
      @blur="commitEdit"
    />

    <div v-if="toastText" class="canvas-toast">{{ toastText }}</div>

    <div class="canvas-hint">
      <div class="hint-status">
        选中 {{ selectedNodeIds.length }} 个 · {{ zoomPercent }}% · 网格吸附{{ gridSnap ? '开' : '关' }} ·
        {{ nodes.length }} 节点 / {{ edges.length }} 连线
      </div>
      <template v-if="readonly">
        <div>只读预览 · 本页是极简版，含网关 / 并行 / 服务任务等复杂流程请用右上角【完成流程图编辑器】</div>
      </template>
      <template v-else>
        <div v-if="edgeResetChip" class="hint-reset">该连线已手调 · 按 R 或点线上方【恢复自动路由】回到自动走线</div>
        <div>
          空格 / 中键拖动画布 · 空白拖拽框选 / 双击适应 · Shift 点选 · 8 个连接点任选拉线 · 拖首尾端点改接 ·
          Ctrl+C/X/V/D 复制粘贴 · Ctrl+A 全选 · F2 改名 · 方向键微调 · 右键更多 · 滚轮缩放
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.flow-canvas {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  height: 100%;
  background: var(--fill-2);
  overflow: hidden;
}

.flow-svg {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: default;
  user-select: none;
}

.flow-svg.is-readonly,
.flow-svg.is-space {
  cursor: grab;
}

.flow-svg.is-space:active {
  cursor: grabbing;
}

/* 平移模式下盖掉节点 / 连线的编辑光标，并隐藏拉线锚点 */
.flow-svg.is-space .flow-node,
.flow-svg.is-space .edge-hit {
  cursor: grab;
}

.flow-svg.is-space .node-anchor {
  opacity: 0;
  pointer-events: none;
}

.flow-node {
  cursor: move;
}

.flow-node.is-readonly {
  cursor: default;
}

.flow-node.is-selected > circle:first-child,
.flow-node.is-selected > rect:first-child {
  stroke: #2f6fdd;
  stroke-width: 2;
}

.flow-node.is-hover > circle:first-child,
.flow-node.is-hover > rect:first-child {
  stroke: #2f6fdd;
}

/* 20261110-chenweihua：运行时高亮（当前步骤红框 / 已审批绿勾），纯展示层 */
.node-hl {
  pointer-events: none;
}

.hl-ring {
  fill: none;
  stroke-width: 2;
  /* 非缩放描边：缩小画布时描边不会细到看不见 */
  vector-effect: non-scaling-stroke;
}

.hl-ring--current {
  stroke: #e5484d;
  stroke-dasharray: 6 4;
  animation: hl-current-pulse 1.6s ease-in-out infinite;
}

.hl-ring--done {
  stroke: #18a058;
}

.hl-badge circle {
  fill: #18a058;
}

.hl-badge path {
  fill: none;
  stroke: #ffffff;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

@keyframes hl-current-pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.45;
  }
}

.node-title {
  font-size: 13px;
  font-weight: 500;
  fill: var(--text-1);
}

.node-subtitle {
  font-size: 11px;
  fill: var(--text-3);
}

.node-caption {
  font-size: 12px;
  fill: var(--text-3);
}

.node-tag {
  font-size: 10px;
  fill: var(--text-3);
}

/* 8 个连接点：平时只在 hover / 选中时出现，拉线期间全部显示 */
.node-anchor {
  fill: #ffffff;
  stroke: #2f6fdd;
  stroke-width: 1.5;
  opacity: 0;
  cursor: crosshair;
  transition: opacity 0.12s;
  pointer-events: none;
}

.node-anchor.is-corner {
  stroke-width: 1.2;
}

.flow-node:hover .node-anchor,
.flow-node.is-selected .node-anchor,
.flow-svg.is-connecting .node-anchor {
  opacity: 1;
  pointer-events: all;
}

/* 拉线时目标连接点高亮，松手前就能确认会连到哪一个 */
.node-anchor.is-target {
  fill: #2f6fdd;
  stroke: #ffffff;
  stroke-width: 2;
  opacity: 1;
  pointer-events: all;
}

.guide-line {
  stroke: #2f6fdd;
  stroke-width: 1;
  stroke-dasharray: 4 3;
  opacity: 0.7;
  pointer-events: none;
}

.drag-label-bg {
  fill: var(--text-1);
  opacity: 0.82;
}

.drag-label-text {
  font-size: 11px;
  fill: #ffffff;
  font-variant-numeric: tabular-nums;
}

.edge-hit {
  fill: none;
  stroke: transparent;
  stroke-width: 14;
  cursor: pointer;
}

.edge-line {
  fill: none;
  stroke: var(--text-3);
  stroke-width: 1.5;
  stroke-linejoin: round;
  stroke-linecap: round;
  pointer-events: none;
}

.flow-edge.is-selected .edge-line {
  stroke: #2f6fdd;
  stroke-width: 2;
}

.flow-edge.is-readonly .edge-line {
  stroke: #b8c0ca;
  stroke-dasharray: 5 3;
}

.edge-preview {
  fill: none;
  stroke: #2f6fdd;
  stroke-width: 1.5;
  stroke-dasharray: 5 4;
  pointer-events: none;
}

.marquee {
  pointer-events: none;
}

/* 整段拖动：透明粗线只做命中，hover 才给淡蓝反馈；蓝点与小方块绘制在它上层 */
.segment-hit {
  fill: none;
  stroke: transparent;
  stroke-width: 12;
  pointer-events: stroke;
}

.segment-hit.is-horizontal {
  cursor: ns-resize;
}

.segment-hit.is-vertical {
  cursor: ew-resize;
}

.segment-hit:hover {
  stroke: #2f6fdd;
  stroke-opacity: 0.18;
}

.edge-label-bg {
  fill: #ffffff;
  stroke: #e8ebef;
  stroke-width: 1;
}

.edge-label-text {
  font-size: 11px;
  fill: #475569;
}

/* 首尾端点可拖去改接别的节点，中间蓝点可拖 / 双击删 */
.waypoint-end {
  fill: #2f6fdd;
  opacity: 0.65;
  pointer-events: none;
}

.waypoint-dot,
.waypoint-endpoint {
  fill: #ffffff;
  stroke: #2f6fdd;
  stroke-width: 2;
  cursor: move;
  pointer-events: all;
}

.waypoint-endpoint {
  fill: #eaf1fd;
  cursor: crosshair;
}

.waypoint-dot:hover,
.waypoint-endpoint:hover {
  fill: #2f6fdd;
}

.waypoint-add {
  fill: #2f6fdd;
  stroke: #ffffff;
  stroke-width: 1.5;
  cursor: crosshair;
  pointer-events: all;
}

.waypoint-add:hover {
  fill: #174db4;
}

/* 选中手调过的连线时出现的「恢复自动路由」胶囊 */
.edge-reset {
  cursor: pointer;
}

.edge-reset rect {
  fill: #ffffff;
  stroke: #cfd8e3;
  stroke-width: 1;
}

.edge-reset text {
  font-size: 11px;
  fill: #475569;
}

.edge-reset:hover rect {
  fill: #f2f6fd;
  stroke: #2f6fdd;
}

.edge-reset:hover text {
  fill: #2f6fdd;
}

.canvas-toolbar {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 5px;
  border: 1px solid #dfe3e8;
  border-radius: 9px;
  background: var(--surface-bg-color);
  box-shadow: 0 2px 10px rgba(16, 24, 40, 0.07);
}

.tool-btn {
  position: relative;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #475569;
  cursor: pointer;
  transition:
    background 0.12s,
    color 0.12s;
}

.tool-btn:hover:not(:disabled) {
  background: #eef3fb;
  color: #2f6fdd;
}

.tool-btn.is-active {
  background: #e6effc;
  color: #2f6fdd;
}

.tool-btn:disabled {
  opacity: 0.32;
  cursor: not-allowed;
}

.tool-icon {
  width: 19px;
  height: 19px;
}

.tool-sep {
  width: 1px;
  height: 18px;
  margin: 0 3px;
  background: #e8ebef;
}

.tool-tip {
  position: absolute;
  top: 36px;
  left: 50%;
  transform: translateX(-50%);
  padding: 3px 7px;
  border-radius: 4px;
  background: #1f2937;
  color: #ffffff;
  font-size: 11px;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
}

.tool-btn:hover .tool-tip {
  opacity: 1;
}

.align-popover {
  position: absolute;
  top: 42px;
  left: 50%;
  transform: translateX(-50%);
  display: grid;
  grid-template-columns: repeat(2, 88px);
  gap: 2px;
  padding: 6px;
  border: 1px solid #dfe3e8;
  border-radius: 8px;
  background: var(--surface-bg-color);
  box-shadow: 0 4px 14px rgba(16, 24, 40, 0.1);
}

.align-item {
  padding: 6px 8px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: #475569;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.align-item:hover {
  background: #eef3fb;
  color: #2f6fdd;
}

.canvas-menu {
  position: fixed;
  z-index: 20;
  min-width: 172px;
  padding: 5px;
  border: 1px solid #dfe3e8;
  border-radius: 8px;
  background: var(--surface-bg-color);
  box-shadow: 0 6px 20px rgba(16, 24, 40, 0.14);
}

.menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 9px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: #334155;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.menu-item:hover:not(:disabled) {
  background: #eef3fb;
  color: #2f6fdd;
}

.menu-item.is-danger:hover:not(:disabled) {
  background: #fdecec;
  color: #c0392b;
}

.menu-item:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.menu-hint {
  color: var(--text-3);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.tool-ghost {
  position: fixed;
  z-index: 20;
  padding: 5px 10px;
  border: 1px solid #c9d8f2;
  border-radius: 6px;
  background: var(--surface-bg-color);
  color: #2f6fdd;
  font-size: 12px;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 2px 8px rgba(16, 24, 40, 0.08);
}

.zoom-control {
  position: absolute;
  right: 16px;
  bottom: 14px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid #dfe3e8;
  border-radius: 7px;
  background: var(--surface-bg-color);
  box-shadow: 0 2px 8px rgba(16, 24, 40, 0.06);
}

.zoom-control button {
  min-width: 26px;
  height: 24px;
  padding: 0 6px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #475569;
  font-size: 12px;
  cursor: pointer;
}

.zoom-control button:hover {
  background: #eef3fb;
  color: #2f6fdd;
}

.zoom-control .zoom-value {
  min-width: 46px;
  font-variant-numeric: tabular-nums;
}

.zoom-sep {
  width: 1px;
  height: 16px;
  margin: 0 2px;
  background: #e8ebef;
}

.flow-name-input {
  position: absolute;
  height: 30px;
  padding: 0 10px;
  border: 1px solid #2f6fdd;
  border-radius: 6px;
  background: var(--surface-bg-color);
  color: var(--text-1);
  font-size: 13px;
  outline: none;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.08);
}

.canvas-toast {
  position: absolute;
  top: 62px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 5;
  padding: 6px 12px;
  border-radius: 6px;
  background: #1f2937;
  color: #ffffff;
  font-size: 12px;
  pointer-events: none;
}

.canvas-hint {
  position: absolute;
  left: 16px;
  bottom: 12px;
  max-width: calc(100% - 200px);
  padding: 5px 10px;
  border: 1px solid #dfe3e8;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--text-3);
  font-size: 11px;
  letter-spacing: 0.2px;
  line-height: 1.6;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}

.hint-status {
  color: var(--text-3);
}

/* 手调提示用强调色，免得被下方一长串快捷键提示淹掉 */
.hint-reset {
  color: #2f6fdd;
}

.is-readonly .canvas-hint {
  color: #b08a3e;
}
</style>
