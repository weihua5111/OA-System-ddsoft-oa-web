/**
 * 极简流程图：BPMN 2.0 XML 解析 / 生成 / 校验 / 步骤清单。
 *
 * 【定位】这是「极简版」画图器，不是 /workflow/workflow/bpmn-editor 的替换：
 * 只支持「开始 / 用户任务 / 结束」三类节点与顺序流连线，用于快速画简单流程；
 * 网关（并行、排他）、服务任务、子流程、边界事件、会签、条件表达式等完整 BPMN 能力
 * 仍要在原来的完整流程图编辑器里画。两端共用同一份 bpmn_xml，所以简单流程两边都能打开；
 * 含复杂元素的流程在本页无法 100% 还原，会只读并弹框引导切回完整编辑器。
 *
 * 只负责「画布数据 <-> 标准 BPMN 2.0 XML」，保存与部署由页面壳复用现成接口完成。
 * 兼容要点：解析时按 DI 段渲染全部元素（含网关等），不认识的元素只读展示；
 * 生成时只处理开始 / 用户任务 / 结束 / 顺序流，保证老编辑器 importXML 能原样显示。
 */

const NS_BPMN = 'http://www.omg.org/spec/BPMN/20100524/MODEL';
const NS_BPMN_DI = 'http://www.omg.org/spec/BPMN/20100524/DI';
const NS_DC = 'http://www.omg.org/spec/DD/20100524/DC';
const NS_DI = 'http://www.omg.org/spec/DD/20100524/DI';
const NS_FLOWABLE = 'http://flowable.org/bpmn';

export type NodeKind = 'start' | 'userTask' | 'end' | 'other';

export interface FlowPoint {
  x: number;
  y: number;
}

/** 画布连接点方向：四边中点 + 四个角，共 8 个，拉线时都能显式选 */
export type NodeSide = 'top' | 'right' | 'bottom' | 'left' | 'top-left' | 'top-right' | 'bottom-right' | 'bottom-left';

export type CardinalSide = 'top' | 'right' | 'bottom' | 'left';

/** 自动路由只用四边中点，避免角点被自动挑中导致连线贴着拐角走 */
export const CARDINAL_SIDES: CardinalSide[] = ['top', 'right', 'bottom', 'left'];
/** 画布渲染的 8 个连接点顺序：四边中点在前，四角在后 */
export const ANCHOR_SIDES: NodeSide[] = [
  'top',
  'right',
  'bottom',
  'left',
  'top-left',
  'top-right',
  'bottom-right',
  'bottom-left'
];

export interface FlowNode {
  id: string;
  kind: NodeKind;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 不支持的元素只读，禁止拖动 / 改名 / 删除 */
  readonly: boolean;
  /** other 元素的 BPMN 标签名，用于占位块上标注类型 */
  tagName?: string;
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  /** 关联了不支持元素的连线禁止编辑 */
  readonly: boolean;
  /**
   * 完整折点（含首尾锚点）。空数组 = 交给自动路由；
   * 老图 DI 自带折点、或用户拖过拐点后即为固定路径，画布与 XML DI 都以它为准。
   */
  waypoints: FlowPoint[];
  /** 连线文字，写进标准 BPMN sequenceFlow@name，老编辑器同样能显示 */
  label?: string;
  /** 非 sequenceFlow 的连线类型，用于不兼容提示 */
  tagName?: string;
  /**
   * 拉线时用户选的出入边，只在内存里生效。标准 BPMN DI 没有这个字段，
   * 序列化时把算好的首尾 waypoint 写进 BPMNEdge 就足以让老编辑器还原线形。
   */
  sourceSide?: NodeSide;
  targetSide?: NodeSide;
}

export interface FlowGraph {
  nodes: FlowNode[];
  edges: FlowEdge[];
  processId: string;
  processName: string;
  targetNamespace: string;
  /** 含不支持元素时整页只读，避免保存覆盖复杂流程 */
  hasUnsupported: boolean;
  /** 不支持元素的标签名清单，用于打开时的不兼容弹框 */
  unsupportedTags: string[];
  /** 原始 XML：只读模式下「下载 XML」用它，保证与服务端完全一致 */
  originalXml: string;
}

/** 框选矩形，坐标是画布坐标（不受缩放平移影响） */
export interface FlowRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 任意方向拖拽都归一化成左上角 + 宽高，便于做相交判定 */
export function rectFromPoints(a: FlowPoint, b: FlowPoint): FlowRect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(b.x - a.x),
    h: Math.abs(b.y - a.y)
  };
}

/** 与框选矩形相交的可编辑节点；复杂 BPMN 的只读占位块不参与多选 */
export function nodesInRect(nodes: FlowNode[], rect: FlowRect): FlowNode[] {
  const maxX = rect.x + rect.w;
  const maxY = rect.y + rect.h;
  return nodes.filter(n => !n.readonly && n.x < maxX && n.x + n.w > rect.x && n.y < maxY && n.y + n.h > rect.y);
}

/** 画布网格步长，与 SVG 点阵背景一致 */
export const GRID_SIZE = 20;

export function snapToGrid(value: number, size = GRID_SIZE): number {
  return Math.round(value / size) * size;
}

/** 智能对齐参考线：一条竖线（axis=x）或横线（axis=y），value 是画布坐标 */
export interface GuideLine {
  axis: 'x' | 'y';
  value: number;
  from: number;
  to: number;
}

export interface SnapResult {
  /** 吸附需要追加的位移，未命中对齐时为 0 */
  dx: number;
  dy: number;
  guides: GuideLine[];
}

/**
 * 拖动节点（或多选包围盒）时，与其它节点的左/中/右、上/中/下六条基线比对，
 * 差值在阈值内就吸附并显示参考线。只读占位块不作为参照，避免被不可编辑元素带偏。
 */
// eslint-disable-next-line complexity -- x/y 两组候选基线逐条比对，拆开反而看不出对齐口径
export function snapRect(rect: FlowRect, others: FlowNode[], threshold = 6): SnapResult {
  const selfX = [rect.x, rect.x + rect.w / 2, rect.x + rect.w];
  const selfY = [rect.y, rect.y + rect.h / 2, rect.y + rect.h];
  let bestX = { distance: Infinity, dx: 0, value: 0, from: 0, to: 0 };
  let bestY = { distance: Infinity, dy: 0, value: 0, from: 0, to: 0 };

  const references = others.filter(n => !n.readonly);
  for (const node of references) {
    const targetX = [node.x, node.x + node.w / 2, node.x + node.w];
    const targetY = [node.y, node.y + node.h / 2, node.y + node.h];
    for (const tx of targetX) {
      for (const sx of selfX) {
        const distance = Math.abs(tx - sx);
        if (distance < bestX.distance && distance <= threshold) {
          bestX = {
            distance,
            dx: tx - sx,
            value: tx,
            from: Math.min(node.y, rect.y) - 20,
            to: Math.max(node.y + node.h, rect.y + rect.h) + 20
          };
        }
      }
    }
    for (const ty of targetY) {
      for (const sy of selfY) {
        const distance = Math.abs(ty - sy);
        if (distance < bestY.distance && distance <= threshold) {
          bestY = {
            distance,
            dy: ty - sy,
            value: ty,
            from: Math.min(node.x, rect.x) - 20,
            to: Math.max(node.x + node.w, rect.x + rect.w) + 20
          };
        }
      }
    }
  }

  const guides: GuideLine[] = [];
  if (bestX.distance <= threshold) guides.push({ axis: 'x', value: bestX.value, from: bestX.from, to: bestX.to });
  if (bestY.distance <= threshold) guides.push({ axis: 'y', value: bestY.value, from: bestY.from, to: bestY.to });
  return {
    dx: bestX.distance <= threshold ? bestX.dx : 0,
    dy: bestY.distance <= threshold ? bestY.dy : 0,
    guides
  };
}

/** 节点包围盒；空图返回 null，调用方据此跳过 fitView / 对齐 */
export function bboxOf(nodes: FlowNode[]): FlowRect | null {
  if (!nodes.length) return null;
  const minX = Math.min(...nodes.map(n => n.x));
  const minY = Math.min(...nodes.map(n => n.y));
  const maxX = Math.max(...nodes.map(n => n.x + n.w));
  const maxY = Math.max(...nodes.map(n => n.y + n.h));
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export interface FitViewOptions {
  width: number;
  height: number;
  padding?: number;
  minScale?: number;
  maxScale?: number;
}

/** 适应画布：把整张图居中放进视口，缩放上下限与滚轮一致（0.3 ~ 2） */
export function fitViewOf(nodes: FlowNode[], options: FitViewOptions): { x: number; y: number; scale: number } | null {
  const box = bboxOf(nodes);
  if (!box || options.width <= 0 || options.height <= 0) return null;
  const padding = options.padding ?? 72;
  const minScale = options.minScale ?? 0.3;
  const maxScale = options.maxScale ?? 2;
  const scaleX = (options.width - padding * 2) / Math.max(box.w, 1);
  const scaleY = (options.height - padding * 2) / Math.max(box.h, 1);
  const scale = Math.min(maxScale, Math.max(minScale, Math.min(scaleX, scaleY)));
  return {
    x: (options.width - box.w * scale) / 2 - box.x * scale,
    y: (options.height - box.h * scale) / 2 - box.y * scale,
    scale
  };
}

export type AlignMode = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom' | 'h-distribute' | 'v-distribute';

/** 多选对齐 / 等距分布：只返回 id→新坐标，不改入参，便于画布套用与撤销 */
export function alignNodes(nodes: FlowNode[], mode: AlignMode): Map<string, FlowPoint> {
  const result = new Map<string, FlowPoint>();
  if (nodes.length === 0) return result;
  const box = bboxOf(nodes) as FlowRect;
  const left = box.x;
  const right = box.x + box.w;
  const top = box.y;
  const bottom = box.y + box.h;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;

  if (mode === 'h-distribute' || mode === 'v-distribute') {
    if (nodes.length < 3) return result;
    const horizontal = mode === 'h-distribute';
    const sorted = [...nodes].sort((a, b) => (horizontal ? a.x - b.x : a.y - b.y));
    const totalSize = sorted.reduce((sum, n) => sum + (horizontal ? n.w : n.h), 0);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const span = horizontal ? last.x + last.w - first.x : last.y + last.h - first.y;
    const gap = (span - totalSize) / (sorted.length - 1);
    let cursor = horizontal ? first.x : first.y;
    for (const node of sorted) {
      result.set(node.id, horizontal ? { x: Math.round(cursor), y: node.y } : { x: node.x, y: Math.round(cursor) });
      cursor += (horizontal ? node.w : node.h) + gap;
    }
    return result;
  }

  for (const node of nodes) {
    let x = node.x;
    let y = node.y;
    if (mode === 'left') x = left;
    if (mode === 'right') x = right - node.w;
    if (mode === 'hcenter') x = cx - node.w / 2;
    if (mode === 'top') y = top;
    if (mode === 'bottom') y = bottom - node.h;
    if (mode === 'vcenter') y = cy - node.h / 2;
    result.set(node.id, { x: Math.round(x), y: Math.round(y) });
  }
  return result;
}

/**
 * 一键整理：从开始节点按连线分层，同层纵向等距排开。
 * 只返回坐标，画布套用时会清掉自动线的固定折点，保证整理后连线不歪。
 */
export function layoutGraph(nodes: FlowNode[], edges: FlowEdge[]): Map<string, FlowPoint> {
  const result = new Map<string, FlowPoint>();
  if (!nodes.length) return result;
  const layer = new Map<string, number>();
  const roots = nodes.filter(n => n.kind === 'start');
  const inDegree = new Map<string, number>(nodes.map(n => [n.id, 0]));
  for (const edge of edges) inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
  const starts = roots.length ? roots : nodes.filter(n => (inDegree.get(n.id) || 0) === 0);
  const queue = (starts.length ? starts : [nodes[0]]).map(n => n.id);
  for (const id of queue) layer.set(id, 0);
  while (queue.length) {
    const current = queue.shift() as string;
    const nextLayer = (layer.get(current) || 0) + 1;
    for (const edge of edges) {
      if (edge.source === current && !layer.has(edge.target)) {
        layer.set(edge.target, nextLayer);
        queue.push(edge.target);
      }
    }
  }
  const fallback = Math.max(0, ...layer.values()) + 1;
  const groups = new Map<number, FlowNode[]>();
  for (const node of nodes) {
    const index = layer.get(node.id) ?? fallback;
    groups.set(index, [...(groups.get(index) || []), node]);
  }
  for (const [index, group] of groups) {
    group.forEach((node, row) => {
      result.set(node.id, { x: 120 + index * 220, y: 120 + row * 120 });
    });
  }
  return result;
}

export interface FlowStep {
  stepId: string;
  stepName: string;
  stepType: string;
  iconType: number;
}

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

/** process 直接子级里没有图形坐标的纯元数据元素，不进画布 */
const META_TAGS = new Set([
  'documentation',
  'extensionElements',
  'laneSet',
  'property',
  'ioSpecification',
  'dataObject',
  'dataObjectReference',
  'dataStoreReference',
  'textAnnotation'
]);

/** 这些元数据虽不画图，但说明老图用了极简版没有的结构，必须提示不兼容 */
const STRUCTURAL_META_TAGS = new Set([
  'laneSet',
  'ioSpecification',
  'dataObject',
  'dataObjectReference',
  'dataStoreReference',
  'textAnnotation'
]);

/**
 * 这些子元素携带极简版无法表达的语义（条件路由 / 会签 / 定时器 / 边界事件定义等）。
 * 本页保存时会重新生成 XML，遇到它们必须视为不兼容并只读，否则会把别人的配置静默丢掉。
 * 刻意不收 incoming/outgoing/documentation —— bpmn-js 几乎每张图都有，但重建后语义等价。
 */
const SEMANTIC_CHILD_TAGS = new Set([
  'conditionExpression',
  'multiInstanceLoopCharacteristics',
  'loopCharacteristics',
  'executionListener',
  'taskListener',
  'script',
  'timerEventDefinition',
  'signalEventDefinition',
  'messageEventDefinition',
  'errorEventDefinition',
  'compensateEventDefinition'
]);

const DEFAULT_TARGET_NAMESPACE = 'http://flowable.org/test';

function directElements(el: Element): Element[] {
  return Array.from(el.childNodes).filter((n): n is Element => n.nodeType === Node.ELEMENT_NODE);
}

function numberAttr(el: Element, name: string, fallback: number): number {
  const raw = el.getAttribute(name);
  if (raw === null || raw === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

function findByNs(doc: Document, ns: string, localName: string): Element | null {
  const found = doc.getElementsByTagNameNS(ns, localName);
  if (found.length > 0) return found[0];
  // 少数老图没把命名空间声明写全，退化到按前缀 / 无前缀标签名找
  const prefixed = doc.getElementsByTagName(`bpmn:${localName}`);
  if (prefixed.length > 0) return prefixed[0];
  const plain = doc.getElementsByTagName(localName);
  return plain.length > 0 ? plain[0] : null;
}

interface DiData {
  shapes: Map<string, FlowPoint & { w: number; h: number }>;
  edges: Map<string, FlowPoint[]>;
}

function parseDi(doc: Document): DiData {
  const shapes = new Map<string, FlowPoint & { w: number; h: number }>();
  const edges = new Map<string, FlowPoint[]>();
  const plane = findByNs(doc, NS_BPMN_DI, 'BPMNPlane');
  if (!plane) return { shapes, edges };

  for (const child of directElements(plane)) {
    const ref = child.getAttribute('bpmnElement');
    if (ref) {
      if (child.localName === 'BPMNShape') {
        const bounds = directElements(child).find(e => e.localName === 'Bounds');
        if (bounds) {
          shapes.set(ref, {
            x: numberAttr(bounds, 'x', 0),
            y: numberAttr(bounds, 'y', 0),
            w: numberAttr(bounds, 'width', 100),
            h: numberAttr(bounds, 'height', 80)
          });
        }
      } else if (child.localName === 'BPMNEdge') {
        const points = directElements(child)
          .filter(e => e.localName === 'waypoint')
          .map(e => ({ x: numberAttr(e, 'x', 0), y: numberAttr(e, 'y', 0) }));
        if (points.length >= 2) edges.set(ref, points);
      }
    }
  }
  return { shapes, edges };
}

function defaultSize(kind: NodeKind): { w: number; h: number } {
  if (kind === 'userTask') return { w: 132, h: 64 };
  if (kind === 'other') return { w: 100, h: 60 };
  return { w: 36, h: 36 };
}

function kindOfTag(tag: string): NodeKind {
  if (tag === 'startEvent') return 'start';
  if (tag === 'userTask') return 'userTask';
  if (tag === 'endEvent') return 'end';
  return 'other';
}

/** 开始 / 结束也要给中文名，否则步骤页签会显示成原始 id */
function defaultLabel(kind: NodeKind): string {
  if (kind === 'start') return '开始';
  if (kind === 'end') return '结束';
  return '用户任务';
}

function parseFlowEdge(el: Element, id: string, di: DiData): FlowEdge | null {
  const source = el.getAttribute('sourceRef') || '';
  const target = el.getAttribute('targetRef') || '';
  if (!source || !target) return null;
  return {
    id,
    source,
    target,
    readonly: false,
    waypoints: di.edges.get(id) || [],
    label: el.getAttribute('name') || undefined,
    tagName: el.localName === 'sequenceFlow' ? undefined : el.localName
  };
}

function parseFlowNode(el: Element, di: DiData, fallbackIndex: number): FlowNode {
  const id = el.getAttribute('id') || '';
  const kind = kindOfTag(el.localName);
  const size = defaultSize(kind);
  const bounds = di.shapes.get(id);
  return {
    id,
    kind,
    name: el.getAttribute('name') || (kind === 'other' ? '' : defaultLabel(kind)),
    // 老图缺 DI 时按网格兜底排布，避免所有节点堆在左上角
    x: bounds?.x ?? 120 + (fallbackIndex % 4) * 190,
    y: bounds?.y ?? 120 + Math.floor(fallbackIndex / 4) * 140,
    w: bounds?.w ?? size.w,
    h: bounds?.h ?? size.h,
    readonly: kind === 'other',
    tagName: kind === 'other' ? el.localName : undefined
  };
}

/**
 * 解析任意 BPMN 2.0 XML 为画布数据。
 * 不做白名单过滤：所有有图形坐标的元素都渲染，不认识的统一标记 other + readonly。
 */
// eslint-disable-next-line complexity -- 解析 + 不兼容探测按元素类型逐条平铺，拆分会打散判定清单
export function parseBpmnXml(xml: string): FlowGraph {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const parseError = doc.getElementsByTagName('parsererror');
  if (parseError.length > 0) {
    // 把解析器的原始报错（含行列号）带出来：只写"不是合法的 XML"时，
    // 用户/开发都分不清是编辑器写坏了还是文件被外部工具改过，定位全靠猜。
    const detail = (parseError[0].textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    throw new Error(`BPMN XML 解析失败：${detail || '文件不是合法的 XML'}`);
  }

  const definitions = doc.documentElement;
  const process = findByNs(doc, NS_BPMN, 'process');
  if (!process) {
    throw new Error('BPMN XML 解析失败：缺少 process 元素');
  }

  const di = parseDi(doc);
  const processId = process.getAttribute('id') || 'Process_1';
  const processName = process.getAttribute('name') || '';
  const targetNamespace = definitions?.getAttribute('targetNamespace') || DEFAULT_TARGET_NAMESPACE;

  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const unsupportedTags: string[] = [];

  let fallbackIndex = 0;
  for (const el of directElements(process)) {
    const tag = el.localName;
    if (STRUCTURAL_META_TAGS.has(tag)) unsupportedTags.push(tag);
    const id = el.getAttribute('id');
    if (!META_TAGS.has(tag) && id) {
      if (tag === 'sequenceFlow' || tag === 'association') {
        const edge = parseFlowEdge(el, id, di);
        if (edge) edges.push(edge);
      } else {
        const node = parseFlowNode(el, di, fallbackIndex);
        nodes.push(node);
        fallbackIndex += 1;
        if (node.readonly && node.tagName) unsupportedTags.push(node.tagName);
      }
    }
  }
  for (const edge of edges) {
    if (edge.tagName) unsupportedTags.push(edge.tagName);
  }

  // 语义型子元素与多个 process 同样无法在极简画布上表达，一并算不兼容
  for (const el of directElements(process)) {
    for (const child of directElements(el)) {
      if (SEMANTIC_CHILD_TAGS.has(child.localName)) unsupportedTags.push(child.localName);
    }
  }
  if (doc.getElementsByTagNameNS(NS_BPMN, 'process').length > 1) unsupportedTags.push('multipleProcess');

  // 连线只要有一端是不支持元素或已不在画布上，就禁止编辑，防止把老图的线改坏
  const supportedIds = new Set(nodes.filter(n => !n.readonly).map(n => n.id));
  for (const edge of edges) {
    edge.readonly = !supportedIds.has(edge.source) || !supportedIds.has(edge.target);
  }

  const tags = [...new Set(unsupportedTags)];
  return {
    nodes,
    edges,
    processId,
    processName,
    targetNamespace,
    hasUnsupported: tags.length > 0,
    unsupportedTags: tags,
    originalXml: xml
  };
}

interface SideAnchor {
  side: NodeSide;
  /** 连接点的画布绝对坐标 */
  point: FlowPoint;
  /** 朝外的正交单位法向；角点按连线方向从两条候选边里挑一条 */
  normal: FlowPoint;
  /** 角点由哪两条边组成，边中点没有这个字段 */
  corner?: [CardinalSide, CardinalSide];
}

/** 自动路由的可选项：避障用的其它节点 + 拉线时指定的出入边 */
export interface RouteOptions {
  others?: FlowNode[];
  sourceSide?: NodeSide;
  targetSide?: NodeSide;
}

const SIDE_NORMAL: Record<CardinalSide, FlowPoint> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 }
};

const CORNER_PARENTS: Record<string, [CardinalSide, CardinalSide]> = {
  'top-left': ['top', 'left'],
  'top-right': ['top', 'right'],
  'bottom-right': ['bottom', 'right'],
  'bottom-left': ['bottom', 'left']
};

/** 出/入边先沿法向离开节点一小段，线才不会贴着节点边缘拐弯 */
const STUB = 18;

/** 8 个连接点的画布绝对坐标：四边中点 + 四角 */
const POINT_OF: Record<NodeSide, (node: FlowNode) => FlowPoint> = {
  top: n => ({ x: n.x + n.w / 2, y: n.y }),
  right: n => ({ x: n.x + n.w, y: n.y + n.h / 2 }),
  bottom: n => ({ x: n.x + n.w / 2, y: n.y + n.h }),
  left: n => ({ x: n.x, y: n.y + n.h / 2 }),
  'top-left': n => ({ x: n.x, y: n.y }),
  'top-right': n => ({ x: n.x + n.w, y: n.y }),
  'bottom-right': n => ({ x: n.x + n.w, y: n.y + n.h }),
  'bottom-left': n => ({ x: n.x, y: n.y + n.h })
};

/** 画布渲染用的连接点（相对节点左上角坐标），模板直接用，不必重复算 8 次 */
export interface AnchorSlot {
  side: NodeSide;
  x: number;
  y: number;
  corner: boolean;
}

export function anchorSlotsOf(node: FlowNode): AnchorSlot[] {
  return ANCHOR_SIDES.map(side => {
    const p = POINT_OF[side](node);
    return { side, x: p.x - node.x, y: p.y - node.y, corner: Boolean(CORNER_PARENTS[side]) };
  });
}

/** 解析 data-anchor 字符串，非法值返回 null，避免模板里写死方向枚举 */
export function normalizeAnchorSide(value: string | null | undefined): NodeSide | null {
  return value && ANCHOR_SIDES.includes(value as NodeSide) ? (value as NodeSide) : null;
}

/**
 * 8 个连接点全部可拉线。角点虽然位于拐角，出线仍沿正交方向，
 * 依据是「与目标方向的点积最大的那条边」，这样线不会从角上斜着穿出去。
 */
export function anchorsOf(node: FlowNode): SideAnchor[] {
  return ANCHOR_SIDES.map(side => {
    const corner = CORNER_PARENTS[side];
    return {
      side,
      point: POINT_OF[side](node),
      normal: SIDE_NORMAL[corner ? corner[0] : (side as CardinalSide)],
      corner
    };
  });
}

export function anchorPointOf(node: FlowNode, side: NodeSide): FlowPoint {
  return { ...POINT_OF[side](node) };
}

/** 落点离哪个连接点最近（8 点）；用于目标高亮与预览线吸附 */
export function nearestAnchorSide(node: FlowNode, point: FlowPoint): NodeSide {
  let best: NodeSide = 'left';
  let distance = Infinity;
  for (const slot of anchorSlotsOf(node)) {
    const current = Math.hypot(node.x + slot.x - point.x, node.y + slot.y - point.y);
    if (current < distance) {
      distance = current;
      best = slot.side;
    }
  }
  return best;
}

/**
 * 拉线松手时决定入边：指针贴近某个连接点（16px 内，画布坐标）就是显式选点；
 * 落在节点内部则按「从哪边过来」推断自然入边，避免中心落点随便挑中上/左边。
 */
export function dropAnchorSide(target: FlowNode, pointer: FlowPoint, from: FlowPoint): NodeSide {
  let best: NodeSide = 'left';
  let distance = Infinity;
  for (const slot of anchorSlotsOf(target)) {
    const current = Math.hypot(target.x + slot.x - pointer.x, target.y + slot.y - pointer.y);
    if (current < distance) {
      distance = current;
      best = slot.side;
    }
  }
  if (distance <= 16) return best;
  const dx = target.x + target.w / 2 - from.x;
  const dy = target.y + target.h / 2 - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'left' : 'right';
  return dy >= 0 ? 'top' : 'bottom';
}

interface ExplicitAnchorInput {
  node: FlowNode;
  side: NodeSide;
  /** 连线前进方向（入边传反方向），用来给角点挑正交法向 */
  dx: number;
  dy: number;
}

/** 按用户指定的连接点构造锚点；角点选点积最大的那条正交边作为法向 */
function explicitAnchor(input: ExplicitAnchorInput): SideAnchor {
  const { node, side, dx, dy } = input;
  const found = anchorsOf(node).find(a => a.side === side);
  if (!found) return anchorsOf(node)[0];
  if (!found.corner) return found;
  const [first, second] = found.corner;
  const scoreFirst = SIDE_NORMAL[first].x * dx + SIDE_NORMAL[first].y * dy;
  const scoreSecond = SIDE_NORMAL[second].x * dx + SIDE_NORMAL[second].y * dy;
  return { ...found, normal: scoreFirst >= scoreSecond ? SIDE_NORMAL[first] : SIDE_NORMAL[second] };
}

/**
 * 自动路由在 4×4 种「四边中点出入组合」里挑最短的一对；
 * 用户显式选了某个连接点（含四角）时优先用那一对，仍走正交折线。
 * 评分 = 两锚点的曼哈顿距离 + 出入法向与连线方向的夹角惩罚。
 * 指定方向若与两节点相对方位相反（硬走会让线穿过节点本体），忽略它回退到自然出入边。
 */
// eslint-disable-next-line complexity -- 显式锚点 + 方向过滤 + 16 组合评分 + 避障按几何平铺，拆分反而看不出取舍
function pickAnchorPair(
  source: FlowNode,
  target: FlowNode,
  options: RouteOptions
): { out: SideAnchor; into: SideAnchor } {
  const others = options.others || [];
  const cx = target.x + target.w / 2 - (source.x + source.w / 2);
  const cy = target.y + target.h / 2 - (source.y + source.h / 2);
  const length = Math.hypot(cx, cy) || 1;
  const ux = cx / length;
  const uy = cy / length;
  const forwardOut = anchorsOf(source).filter(a => !a.corner && a.normal.x * ux + a.normal.y * uy > -0.2);
  const forwardIn = anchorsOf(target).filter(a => !a.corner && a.normal.x * -ux + a.normal.y * -uy > -0.2);
  const specifiedOut = options.sourceSide
    ? explicitAnchor({ node: source, side: options.sourceSide, dx: ux, dy: uy })
    : null;
  const specifiedIn = options.targetSide
    ? explicitAnchor({ node: target, side: options.targetSide, dx: -ux, dy: -uy })
    : null;
  const usableOut =
    specifiedOut && specifiedOut.normal.x * ux + specifiedOut.normal.y * uy > -0.2 ? specifiedOut : null;
  const usableIn = specifiedIn && specifiedIn.normal.x * -ux + specifiedIn.normal.y * -uy > -0.2 ? specifiedIn : null;
  const outs = usableOut ? [usableOut] : forwardOut;
  const ins = usableIn ? [usableIn] : forwardIn;
  let bestOut = outs[0];
  let bestInto = ins[0];
  let bestScore = Infinity;

  for (const out of outs) {
    for (const inn of ins) {
      const dx = inn.point.x - out.point.x;
      const dy = inn.point.y - out.point.y;
      const len = Math.hypot(dx, dy) || 1;
      const ex = dx / len;
      const ey = dy / len;
      const outDot = out.normal.x * ex + out.normal.y * ey;
      const inDot = inn.normal.x * -ex + inn.normal.y * -ey;
      const reversePenalty = (Math.max(0, -outDot) + Math.max(0, -inDot)) * 400;
      // 粗粒度避障：两锚点中点落在别的节点里就换一组，避免线横穿第三个节点
      const mid = { x: (out.point.x + inn.point.x) / 2, y: (out.point.y + inn.point.y) / 2 };
      const blocked = others.some(
        n =>
          n.id !== source.id &&
          n.id !== target.id &&
          mid.x > n.x - 8 &&
          mid.x < n.x + n.w + 8 &&
          mid.y > n.y - 8 &&
          mid.y < n.y + n.h + 8
      );
      const score = Math.abs(dx) + Math.abs(dy) + (2 - outDot - inDot) * 40 + reversePenalty + (blocked ? 300 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestOut = out;
        bestInto = inn;
      }
    }
  }
  return { out: bestOut, into: bestInto };
}

function dedupePoints(points: FlowPoint[]): FlowPoint[] {
  const unique: FlowPoint[] = [];
  for (const p of points) {
    const last = unique[unique.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.5) unique.push(p);
  }
  // 去掉共线的中间点：直线只需首尾两个 waypoint，DI 更干净、老编辑器也更好读
  const result: FlowPoint[] = [];
  for (let i = 0; i < unique.length; i += 1) {
    const prev = result[result.length - 1];
    const cur = unique[i];
    const next = unique[i + 1];
    const cross = prev && next ? (cur.x - prev.x) * (next.y - cur.y) - (cur.y - prev.y) * (next.x - cur.x) : 1;
    if (!prev || !next || Math.abs(cross) >= 0.5) result.push(cur);
  }
  return result;
}

/** 先沿各自法向出/入 stub，再用一条正交 Z 形把两个 stub 端点接起来 */
function buildRoute(out: SideAnchor, inn: SideAnchor): FlowPoint[] {
  const p1 = { x: out.point.x + out.normal.x * STUB, y: out.point.y + out.normal.y * STUB };
  const p2 = { x: inn.point.x + inn.normal.x * STUB, y: inn.point.y + inn.normal.y * STUB };
  const points: FlowPoint[] = [out.point, p1];
  if (out.normal.x !== 0) {
    if (Math.abs(p1.y - p2.y) > 1) {
      const mx = (p1.x + p2.x) / 2;
      points.push({ x: mx, y: p1.y }, { x: mx, y: p2.y });
    }
  } else if (Math.abs(p1.x - p2.x) > 1) {
    const my = (p1.y + p2.y) / 2;
    points.push({ x: p1.x, y: my }, { x: p2.x, y: my });
  }
  points.push(p2, inn.point);
  return dedupePoints(points);
}

/**
 * 两点之间的自动路由。画布绘制与 XML DI 共用同一份结果，保证两边看到的线一致。
 * 默认按最近的一对四边中点走直线 / 正交折线；拉线时指定的出入边优先。
 * 上下排列不再是绕上方一大圈，而是「下边 → 上边」一条竖线。
 */
export function computeWaypoints(source: FlowNode, target: FlowNode, options: RouteOptions = {}): FlowPoint[] {
  // 自环已被保存校验拦下，这里只留一条兜底路径，避免拖动过程出现零长度线
  if (source.id === target.id) {
    const right = anchorPointOf(source, 'right');
    const top = anchorPointOf(source, 'top');
    const left = anchorPointOf(source, 'left');
    const over = source.y - 48;
    return [
      right,
      { x: right.x + 32, y: right.y },
      { x: right.x + 32, y: over },
      { x: top.x, y: over },
      { x: left.x - 16, y: over },
      { x: left.x - 16, y: left.y },
      left
    ];
  }
  const pair = pickAnchorPair(source, target, options);
  return buildRoute(pair.out, pair.into);
}

/**
 * 一条边最终用于渲染与写 DI 的折点。
 * 优先级：固定折点（老图 DI / 用户手调） > 反向边共享几何 > 自动路由。
 *
 * 互为反向且都走自动路由的两条线共用同一条几何，一正一反，
 * 于是两端各有一个箭头，呈现「一条线上双向箭头」的效果（BPMN 里本来就是两条线）。
 */
export function resolveWaypoints(graph: FlowGraph, edge: FlowEdge): FlowPoint[] {
  const source = graph.nodes.find(n => n.id === edge.source);
  const target = graph.nodes.find(n => n.id === edge.target);
  if (!source || !target) return edge.waypoints;
  if (edge.waypoints.length >= 2) return edge.waypoints;

  const reverseEdge = graph.edges.find(e => e.id !== edge.id && e.source === edge.target && e.target === edge.source);
  if (reverseEdge && reverseEdge.waypoints.length < 2) {
    // 以 id 较小的一端为几何起点。曾按「谁在左边」取起点，两节点 x 相同（上下排列）时
    // 两条边各自把对方当起点，算出的 base 不同，双向箭头就落成两条平行线。
    const forward = source.id <= target.id;
    const from = forward ? source : target;
    const to = forward ? target : source;
    const base = computeWaypoints(from, to, { others: graph.nodes });
    return edge.source === from.id ? base : [...base].reverse();
  }
  return computeWaypoints(source, target, {
    others: graph.nodes,
    sourceSide: edge.sourceSide,
    targetSide: edge.targetSide
  });
}

/**
 * 载入时把固定折点还原成自动路由。
 *
 * DI 里的折点不是"用户意图"，而是上一次保存时谁算出来的就写谁的：极简版的自动路由、
 * 完整编辑器（bpmn-js）的 manhattan 路由、或外部工具。把它当成手调固定后，拖动节点只会
 * 替换首尾锚点、中间旧拐点留在原地，线就绕出带斜段的大回勾 —— 看起来完全不是最近的那条。
 *
 * 几何上无法区分"bpmn-js 算出来的怪线"和"用户真拖过的线"（实测偏差都能到 130px），
 * 所以这里一律归自动：手调只在本次会话内有效（用户拖过拐点后 waypoints 会重新长出固定折点，
 * 移动节点时按用户摆的形状重接）。含不支持元素的只读图保持原样，不重排任何线。
 */
export function normalizeRoutes(graph: FlowGraph): FlowGraph {
  if (graph.hasUnsupported) return graph;
  let changed = false;
  const edges = graph.edges.map(edge => {
    if (edge.readonly || edge.waypoints.length < 2) return edge;
    changed = true;
    return { ...edge, waypoints: [] as FlowPoint[] };
  });
  return changed ? { ...graph, edges } : graph;
}

/** 两点之间补一个拐点，让连线变成正交折线；axis 表示先沿哪个轴走 */
function orthoJoin(from: FlowPoint, to: FlowPoint, axis: 'x' | 'y'): FlowPoint[] {
  if (Math.abs(from.x - to.x) <= 1 || Math.abs(from.y - to.y) <= 1) return [];
  return axis === 'x' ? [{ x: to.x, y: from.y }] : [{ x: from.x, y: to.y }];
}

/** 末端按进入法向收口：法向是水平就保证最后一段水平，垂直线同理 */
function orthoApproach(from: FlowPoint, to: FlowPoint, normal: FlowPoint): FlowPoint[] {
  if (Math.abs(from.x - to.x) <= 1 || Math.abs(from.y - to.y) <= 1) return [];
  return normal.x !== 0 ? [{ x: from.x, y: to.y }] : [{ x: to.x, y: from.y }];
}

export interface ReattachOptions extends RouteOptions {
  /** 当前固定折点（首尾是两个旧锚点） */
  points: FlowPoint[];
}

/**
 * 节点移动后重接「用户手调过」的连线：首尾锚点跟随节点，中间的拐点保持用户摆的位置，
 * 首末段若因为锚点位移变斜，就地补正交拐点，避免整条线突然斜着穿过去。
 */
export function reattachRoute(source: FlowNode, target: FlowNode, options: ReattachOptions): FlowPoint[] {
  const pair = pickAnchorPair(source, target, options);
  const inner = options.points.slice(1, -1);
  // 没有中间拐点说明用户没动过形状，等同于自动路由
  if (!inner.length) return buildRoute(pair.out, pair.into);
  const result: FlowPoint[] = [
    pair.out.point,
    ...orthoJoin(pair.out.point, inner[0], pair.out.normal.x !== 0 ? 'x' : 'y'),
    ...inner
  ];
  const last = inner[inner.length - 1];
  result.push(...orthoApproach(last, pair.into.point, pair.into.normal), pair.into.point);
  return dedupePoints(result);
}

/** 连线文字锚点：取最长一段的中点，折线上更好读 */
export function labelAnchor(points: FlowPoint[]): FlowPoint {
  if (points.length < 2) return { x: 0, y: 0 };
  let best = 0;
  let bestLen = -1;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > bestLen) {
      bestLen = len;
      best = i;
    }
  }
  const a = points[best];
  const b = points[best + 1];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** 折点转 SVG path，拐角带圆角，视觉上不发硬 */
export function waypointsToPath(points: FlowPoint[], radius = 10): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1];
    const cur = points[i];
    const next = points[i + 1];
    const len1 = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const len2 = Math.hypot(next.x - cur.x, next.y - cur.y);
    if (len1 < 0.001 || len2 < 0.001) {
      d += ` L ${cur.x} ${cur.y}`;
    } else {
      const r = Math.min(radius, len1 / 2, len2 / 2);
      const ax = cur.x - ((cur.x - prev.x) / len1) * r;
      const ay = cur.y - ((cur.y - prev.y) / len1) * r;
      const bx = cur.x + ((next.x - cur.x) / len2) * r;
      const by = cur.y + ((next.y - cur.y) / len2) * r;
      d += ` L ${ax} ${ay} Q ${cur.x} ${cur.y} ${bx} ${by}`;
    }
  }
  const last = points[points.length - 1];
  return `${d} L ${last.x} ${last.y}`;
}

/**
 * 线段方向决定可拖动的坐标轴：水平段只能上下（改 y），竖直段只能左右（改 x）。
 * 老图 DI 偶尔有斜线，按主轴归类即可，不必强求正交。
 */
export function segmentAxis(a: FlowPoint, b: FlowPoint): 'x' | 'y' {
  return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? 'y' : 'x';
}

/**
 * 整体平移一条线段（区别于只拖某一个拐点），结果直接作为固定折点写进 DI。
 * 首尾 waypoint 是节点边框锚点，不能跟着动：此时在锚点旁补一个正交拐点，
 * 既保住连线贴合节点，又让被拖的整段真的平移到新位置。
 * 每次都基于按下瞬间的点列重算，连续拖动不会累积多余拐点。
 */
export function moveSegment(points: FlowPoint[], index: number, pointer: FlowPoint): FlowPoint[] {
  if (index < 0 || index >= points.length - 1 || points.length < 2) {
    return points.map(p => ({ ...p }));
  }
  const axis = segmentAxis(points[index], points[index + 1]);
  const value = Math.round(axis === 'y' ? pointer.y : pointer.x);
  const last = points.length - 1;
  const result: FlowPoint[] = [];

  for (let i = 0; i <= last; i += 1) {
    const cur = points[i];
    const onSegment = i === index || i === index + 1;
    const moved: FlowPoint = axis === 'y' ? { x: cur.x, y: value } : { x: value, y: cur.y };
    if (i === 0 && onSegment) {
      // 源锚点保持，后面补一个与锚点同法向的连接点
      result.push({ ...cur }, moved);
    } else if (i === last && onSegment) {
      // 目标锚点保持，前面补一个连接点
      result.push(moved, { ...cur });
    } else {
      result.push(onSegment ? moved : { ...cur });
    }
  }
  return dedupePoints(result);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** 元素输出顺序 = 步骤设置页页签顺序：开始 → 任务 → 结束 */
export function orderedNodes(graph: FlowGraph): FlowNode[] {
  const weight: Record<NodeKind, number> = { start: 0, userTask: 1, end: 2, other: 3 };
  return [...graph.nodes].sort((a, b) => weight[a.kind] - weight[b.kind]);
}

/**
 * 生成标准 BPMN 2.0 XML。只允许在 hasUnsupported=false 时调用。
 * 统一 bpmn: 前缀 + 显式配对闭合，与后端三处正则和 fixSelfClosingTags 的口径一致。
 * DI 折点直接取画布当前显示的路径，保证老编辑器看到的线与本页完全一致。
 */
export function serializeBpmnXml(graph: FlowGraph, modelKey: string, processName: string): string {
  const processId = modelKey || graph.processId || 'Process_1';
  const name = processName || graph.processName || '新流程';
  const nodes = orderedNodes(graph);
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    `<bpmn:definitions xmlns:bpmn="${NS_BPMN}" xmlns:bpmndi="${NS_BPMN_DI}" xmlns:dc="${NS_DC}" xmlns:di="${NS_DI}" xmlns:flowable="${NS_FLOWABLE}" id="Definitions_1" targetNamespace="${escapeXml(graph.targetNamespace || DEFAULT_TARGET_NAMESPACE)}">`
  );
  lines.push(`  <bpmn:process id="${escapeXml(processId)}" name="${escapeXml(name)}" isExecutable="true">`);

  const tagOf: Record<NodeKind, string> = {
    start: 'startEvent',
    userTask: 'userTask',
    end: 'endEvent',
    other: 'task'
  };
  for (const node of nodes) {
    const label = node.name || defaultLabel(node.kind);
    lines.push(
      `    <bpmn:${tagOf[node.kind]} id="${escapeXml(node.id)}" name="${escapeXml(label)}"></bpmn:${tagOf[node.kind]}>`
    );
  }
  for (const edge of graph.edges) {
    // 连线文字是标准 sequenceFlow@name，bpmn-js 会渲染成线上标签；
    // 后端 parseStepsFromBpmnXml 只收 userTask/task/serviceTask，不会被当作步骤
    const labelAttr = edge.label?.trim() ? ` name="${escapeXml(edge.label.trim())}"` : '';
    lines.push(
      `    <bpmn:sequenceFlow id="${escapeXml(edge.id)}" sourceRef="${escapeXml(edge.source)}" targetRef="${escapeXml(edge.target)}"${labelAttr}></bpmn:sequenceFlow>`
    );
  }
  lines.push('  </bpmn:process>');

  lines.push('  <bpmndi:BPMNDiagram id="BPMNDiagram_1">');
  lines.push(`    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="${escapeXml(processId)}">`);
  for (const node of nodes) {
    lines.push(`      <bpmndi:BPMNShape id="${escapeXml(node.id)}_di" bpmnElement="${escapeXml(node.id)}">`);
    lines.push(
      `        <dc:Bounds x="${Math.round(node.x)}" y="${Math.round(node.y)}" width="${Math.round(node.w)}" height="${Math.round(node.h)}"></dc:Bounds>`
    );
    lines.push('      </bpmndi:BPMNShape>');
  }
  for (const edge of graph.edges) {
    const source = nodeMap.get(edge.source);
    const target = nodeMap.get(edge.target);
    if (source && target) {
      const points = resolveWaypoints(graph, edge);
      lines.push(`      <bpmndi:BPMNEdge id="${escapeXml(edge.id)}_di" bpmnElement="${escapeXml(edge.id)}">`);
      for (const p of points) {
        lines.push(`        <di:waypoint x="${Math.round(p.x)}" y="${Math.round(p.y)}"></di:waypoint>`);
      }
      lines.push('      </bpmndi:BPMNEdge>');
    }
  }
  lines.push('    </bpmndi:BPMNPlane>');
  lines.push('  </bpmndi:BPMNDiagram>');
  lines.push('</bpmn:definitions>');

  return lines.join('\n');
}

/** 步骤字典：字段与老页面 BpmnEditor.getSteps() 完全同构 */
export function buildSteps(graph: FlowGraph): FlowStep[] {
  const typeOf: Record<NodeKind, { stepType: string; iconType: number } | null> = {
    start: { stepType: 'startEvent', iconType: 2 },
    userTask: { stepType: 'userTask', iconType: 1 },
    end: { stepType: 'endEvent', iconType: 3 },
    other: null
  };
  const steps: FlowStep[] = [];
  let taskIndex = 0;
  for (const node of orderedNodes(graph)) {
    const meta = typeOf[node.kind];
    if (meta) {
      if (node.kind === 'userTask') taskIndex += 1;
      const fallback = node.kind === 'userTask' ? `用户任务${taskIndex}` : defaultLabel(node.kind);
      steps.push({
        stepId: node.id,
        stepName: node.name || fallback,
        stepType: meta.stepType,
        iconType: meta.iconType
      });
    }
  }
  return steps;
}

/** 生成不与现有 id 冲突的新 id；结束节点必须是 Event_[a-z0-9]+，否则步骤页会判错类型 */
const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function randomSuffix(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += ID_CHARS[Math.floor(Math.random() * ID_CHARS.length)];
  return out;
}

/** 结束节点必须是 Event_[a-z0-9]+，否则步骤设置页会把它当成普通任务 */
function nodeIdPrefix(kind: NodeKind): string {
  if (kind === 'start') return 'StartEvent_';
  if (kind === 'end') return 'Event_';
  return 'Activity_';
}

export function genNodeId(kind: NodeKind, graph: FlowGraph): string {
  const used = new Set([...graph.nodes.map(n => n.id), ...graph.edges.map(e => e.id)]);
  const prefix = nodeIdPrefix(kind);
  let id = '';
  do {
    id = kind === 'userTask' ? `${prefix}${randomSuffix(7)}` : `${prefix}${used.size + 1}`;
  } while (used.has(id));
  return id;
}

export function genEdgeId(graph: FlowGraph): string {
  const used = new Set([...graph.nodes.map(n => n.id), ...graph.edges.map(e => e.id)]);
  let index = 1;
  while (used.has(`Flow_${index}`)) index += 1;
  return `Flow_${index}`;
}

/** 空白模型给一条可直接保存的三节点流程，省去从零拖拽 */
export function createDefaultGraph(processName = ''): FlowGraph {
  const startId = 'StartEvent_1';
  const taskId = `Activity_${randomSuffix(7)}`;
  const endId = 'Event_1';
  const nodes: FlowNode[] = [
    { id: startId, kind: 'start', name: '开始', x: 120, y: 200, w: 36, h: 36, readonly: false },
    { id: taskId, kind: 'userTask', name: '用户任务1', x: 240, y: 186, w: 132, h: 64, readonly: false },
    { id: endId, kind: 'end', name: '结束', x: 440, y: 200, w: 36, h: 36, readonly: false }
  ];
  const edges: FlowEdge[] = [
    { id: 'Flow_1', source: startId, target: taskId, readonly: false, waypoints: [] },
    { id: 'Flow_2', source: taskId, target: endId, readonly: false, waypoints: [] }
  ];
  return {
    nodes,
    edges,
    processId: 'Process_1',
    processName,
    targetNamespace: DEFAULT_TARGET_NAMESPACE,
    hasUnsupported: false,
    unsupportedTags: [],
    originalXml: ''
  };
}

/**
 * 生成后的结构自检：良构 + DI 数量对齐 + 回读比对。
 * 纯 DOMParser，零依赖零加载，能挡住「XML 写进库但老编辑器画不出来」这一类问题。
 */
export function validateGeneratedXml(xml: string, nodeCount: number, edgeCount: number): string | null {
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(xml, 'application/xml');
  } catch {
    return '生成的 XML 无法解析';
  }
  if (doc.getElementsByTagName('parsererror').length > 0) return '生成的 XML 不是合法 XML';
  if (!findByNs(doc, NS_BPMN, 'process')) return '生成的 XML 缺少 process 元素';
  if (!findByNs(doc, NS_BPMN_DI, 'BPMNPlane')) return '生成的 XML 缺少 DI 图形坐标段';

  const shapeCount = doc.getElementsByTagNameNS(NS_BPMN_DI, 'BPMNShape').length;
  const edgeDiCount = doc.getElementsByTagNameNS(NS_BPMN_DI, 'BPMNEdge').length;
  if (shapeCount < nodeCount) return `DI 坐标不完整（节点 ${shapeCount}/${nodeCount}）`;
  if (edgeDiCount < edgeCount) return `DI 坐标不完整（连线 ${edgeDiCount}/${edgeCount}）`;

  try {
    const parsed = parseBpmnXml(xml);
    if (parsed.nodes.length !== nodeCount || parsed.edges.length !== edgeCount) {
      return '生成的 XML 回读后结构不一致';
    }
  } catch (e) {
    return e instanceof Error ? e.message : '生成的 XML 回读失败';
  }
  return null;
}

export interface XmlInspection {
  /** 致命问题：文件不完整，拒绝导入 */
  errors: string[];
  /** 可修 / 可降级问题：允许导入，但必须明确告知 */
  warnings: string[];
  graph: FlowGraph | null;
}

/** 导入文件的体积上限，防止误选整包日志把主线程卡住 */
const MAX_IMPORT_LENGTH = 2 * 1024 * 1024;

/**
 * 导入前的完整性体检：防的是「下载到一半 / 粘贴不全 / 被别的工具改坏」的文件，
 * 不是替 Flowable 做部署校验。errors 一律拒绝，warnings 允许导入后在画布上修。
 * 检查顺序：文件 → 语法 → BPMN 结构 → id 与引用完整性 → DI 坐标 → 语义兼容。
 */
// eslint-disable-next-line complexity -- 检查项按链路平铺，拆分反而看不出「哪一段不完整」
export function inspectBpmnXml(xml: string): XmlInspection {
  const errors: string[] = [];
  const warnings: string[] = [];
  const failed = (): XmlInspection => ({ errors, warnings, graph: null });

  if (!xml || !xml.trim()) {
    errors.push('文件是空的');
    return failed();
  }
  // 按原始长度判，别让 trim() 先削掉尾部空白绕过体积限制
  if (xml.length > MAX_IMPORT_LENGTH) {
    errors.push('文件超过 2MB，请确认选的是流程 XML 而不是别的资料');
    return failed();
  }
  const text = xml.trim();

  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(text, 'application/xml');
  } catch {
    errors.push('XML 无法解析');
    return failed();
  }
  if (doc.getElementsByTagName('parsererror').length > 0) {
    errors.push('XML 语法不完整：标签未闭合、内容被截断或含非法字符');
    return failed();
  }
  const root = doc.documentElement;
  if (!root || root.localName !== 'definitions') {
    errors.push('根元素不是 BPMN definitions，这不像是一份流程图文件');
    return failed();
  }
  const process = findByNs(doc, NS_BPMN, 'process');
  if (!process) {
    errors.push('缺少 bpmn:process 流程定义');
    return failed();
  }
  if (!process.getAttribute('id')) {
    errors.push('process 缺少 id，无法确定流程定义 key');
    return failed();
  }
  if (doc.getElementsByTagNameNS(NS_BPMN, 'process').length > 1) {
    warnings.push('含多个 process（流程池），极简版只能显示第一个');
  }

  const children = directElements(process);
  const ids = new Set<string>();
  let nodeCount = 0;
  let flowCount = 0;
  for (const el of children) {
    const tag = el.localName;
    if (!META_TAGS.has(tag)) {
      const id = el.getAttribute('id');
      if (!id) {
        errors.push(`流程元素 <${tag}> 缺少 id，导入后会丢失`);
      } else {
        if (ids.has(id)) errors.push(`元素 id 重复：${id}`);
        ids.add(id);
        if (tag === 'sequenceFlow' || tag === 'association') flowCount += 1;
        else nodeCount += 1;
      }
    }
  }
  if (nodeCount === 0) errors.push('流程里没有任何节点');

  // 引用完整性是「文件被截断」最典型的症状：线还在，指向的节点已经没了
  for (const el of children) {
    const isFlow = el.localName === 'sequenceFlow' || el.localName === 'association';
    if (isFlow) {
      const label = el.getAttribute('id') || el.localName;
      const source = el.getAttribute('sourceRef') || '';
      const target = el.getAttribute('targetRef') || '';
      if (!source || !ids.has(source)) {
        errors.push(`连线 ${label} 的 sourceRef 指向不存在的节点（${source || '空'}）`);
      }
      if (!target || !ids.has(target)) {
        errors.push(`连线 ${label} 的 targetRef 指向不存在的节点（${target || '空'}）`);
      }
    }
  }

  const plane = findByNs(doc, NS_BPMN_DI, 'BPMNPlane');
  if (!plane) {
    warnings.push('缺少 BPMNPlane 图形坐标段，节点位置将按网格重排，建议用完整编辑器重新保存');
  } else {
    const shapes = Array.from(doc.getElementsByTagNameNS(NS_BPMN_DI, 'BPMNShape'));
    const shapeRefs = new Set(shapes.map(item => item.getAttribute('bpmnElement')));
    const missingShapes = [...ids].filter(id => !shapeRefs.has(id)).length - flowCount;
    if (missingShapes > 0) warnings.push(`有 ${missingShapes} 个节点缺少 BPMNShape 坐标，位置将按网格估算`);
    const edgeDis = Array.from(doc.getElementsByTagNameNS(NS_BPMN_DI, 'BPMNEdge'));
    if (edgeDis.length < flowCount) {
      warnings.push(`有 ${flowCount - edgeDis.length} 条连线缺少 BPMNEdge 折点，将按自动路由重画`);
    }
    const brokenDi = edgeDis.find(item => directElements(item).filter(p => p.localName === 'waypoint').length < 2);
    if (brokenDi) warnings.push(`连线 ${brokenDi.getAttribute('bpmnElement') || ''} 的折点少于 2 个，线形可能不准`);
  }

  let graph: FlowGraph;
  try {
    graph = parseBpmnXml(text);
  } catch (e) {
    errors.push(e instanceof Error ? e.message : '流程图解析失败');
    return failed();
  }
  if (graph.hasUnsupported) {
    warnings.push(`含极简版不支持的元素（${graph.unsupportedTags.join('、')}），导入后只读`);
  }
  // 结构问题允许导入后在画布上补，不阻断；底栏校验会持续显示
  const structure = validateGraph(graph);
  for (const item of [...structure.errors, ...structure.warnings]) warnings.push(`图结构：${item}`);

  return { errors, warnings, graph };
}

/** 保存前校验：errors 阻止保存，warnings 只提示 */
// eslint-disable-next-line complexity -- 校验规则按 BPMN 语义逐条平铺，拆分会打散规则清单
export function validateGraph(graph: FlowGraph): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const nodes = graph.nodes;
  const startNodes = nodes.filter(n => n.kind === 'start');
  const endNodes = nodes.filter(n => n.kind === 'end');
  const tasks = nodes.filter(n => n.kind === 'userTask');
  const ids = new Set(nodes.map(n => n.id));
  const nameOf = (id: string) => nodes.find(n => n.id === id)?.name || id;

  if (startNodes.length !== 1) errors.push(`开始节点必须且只能有 1 个（当前 ${startNodes.length} 个）`);
  if (endNodes.length < 1) errors.push('至少需要 1 个结束节点');
  if (tasks.length < 1) warnings.push('当前没有用户任务节点，流程发起后会直接结束');

  const seen = new Set<string>();
  for (const node of nodes) {
    if (seen.has(node.id)) errors.push(`节点 id 重复：${node.id}`);
    seen.add(node.id);
    if (node.kind === 'userTask' && !node.name.trim()) errors.push(`用户任务「${node.id}」还没有名称`);
  }

  const incoming = new Map<string, number>();
  const outgoing = new Map<string, number>();
  for (const edge of graph.edges) {
    if (edge.source === edge.target) errors.push(`「${nameOf(edge.source)}」存在指向自己的连线`);
    if (!ids.has(edge.source) || !ids.has(edge.target)) errors.push(`连线「${edge.id}」指向了不存在的节点`);
    outgoing.set(edge.source, (outgoing.get(edge.source) || 0) + 1);
    incoming.set(edge.target, (incoming.get(edge.target) || 0) + 1);
    // 多条出边是允许的：BPMN 无网关时 Flowable 并行走完全部分支（不是二选一），
    // 条件路由在步骤设置页「自动化」Tab 配 nextStepId，与画线无关。不作警告。
  }

  for (const node of nodes) {
    const inn = incoming.get(node.id) || 0;
    const out = outgoing.get(node.id) || 0;
    if (node.kind === 'start' && inn > 0) errors.push('开始节点不能有入边');
    if (node.kind === 'start' && out === 0) errors.push('开始节点至少需要 1 条出边');
    if (node.kind === 'end' && out > 0) errors.push(`结束节点「${node.name}」不能有出边`);
    if (node.kind === 'end' && inn === 0) errors.push(`结束节点「${node.name}」没有入边`);
    if (node.kind === 'userTask' && inn === 0) errors.push(`用户任务「${node.name}」没有入边`);
    if (node.kind === 'userTask' && out === 0) errors.push(`用户任务「${node.name}」没有出边`);
  }

  // 从开始可达 + 能到某个结束：双端 DFS，防止孤立子图发起后卡死
  if (startNodes.length === 1 && errors.length === 0) {
    const adjacency = new Map<string, string[]>();
    const reverse = new Map<string, string[]>();
    for (const edge of graph.edges) {
      adjacency.set(edge.source, [...(adjacency.get(edge.source) || []), edge.target]);
      reverse.set(edge.target, [...(reverse.get(edge.target) || []), edge.source]);
    }
    const walk = (from: string[], map: Map<string, string[]>) => {
      const visited = new Set<string>(from);
      const stack = [...from];
      while (stack.length) {
        const cur = stack.pop() as string;
        for (const next of map.get(cur) || []) {
          if (!visited.has(next)) {
            visited.add(next);
            stack.push(next);
          }
        }
      }
      return visited;
    };
    const reachable = walk([startNodes[0].id], adjacency);
    const canFinish = walk(
      endNodes.map(n => n.id),
      reverse
    );
    for (const node of nodes) {
      if (!reachable.has(node.id)) errors.push(`「${node.name}」从开始节点不可达`);
      else if (!canFinish.has(node.id)) errors.push(`「${node.name}」无法到达任何结束节点`);
    }
    // 回环检测：DFS 遇到灰色节点即成环
    const color = new Map<string, number>();
    let hasCycle = false;
    const dfs = (id: string) => {
      color.set(id, 1);
      for (const next of adjacency.get(id) || []) {
        if (color.get(next) === 1) hasCycle = true;
        else if (!color.get(next)) dfs(next);
      }
      color.set(id, 2);
    };
    if (startNodes[0]) dfs(startNodes[0].id);
    if (hasCycle) warnings.push('图中存在回环：Flowable 可能循环执行，部署前请确认业务上是否需要退回');
  }

  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}
