/**
 * STUDIO-AI-04-WP1：布局 DSL → ComponentSchema 编译器。
 *
 * 职责：
 *   1. 语义容器 page / stack / row / grid / split / card / tabs → frame / card / tabs + autoLayout
 *      （vertical / horizontal / wrap、gap / gapCross / pad、primary / cross / wrapAlign）；
 *   2. 叶子节点 → 既有 ComponentType + props 透传（默认 props 只使用 Catalog 已登记字段）；
 *   3. 几何求解完全复用既有 `core/layout/reflow.reflowPage`（内部调用 `core/layout/solver.solveAllLayouts`），
 *      不另造布局引擎；编译期多遍求解直至稳定（嵌套 fill / hug 需要自底向上逐层收敛）；
 *   4. autoLayout 父容器下的流内子节点不得写绝对 left/top：
 *      - DSL 输入写了 x/y → 剥离并记录违规 AUTO_LAYOUT_CHILD_XY_STRIPPED，坐标交给 solver；
 *      - 仅 `position: 'absolute'`（脱离布局流）或 `layout: 'absolute'` 的非 autoLayout 容器保留坐标；
 *   5. 输出 ComponentSchema[] 可直接包成 UI Document v2（见 toUiDocument）通过 AI-03 校验。
 *
 * 20261227-chenweihua
 */

import type { AutoLayout, Constraints, CrossAlign, LayoutGrid, PrimaryAlign, SizeMode } from '../../../types/layout';
import type { ComponentStyle } from '../../../types/paint';
import type { ComponentSchema, ComponentType } from '../../../types/schema';
import { UI_DOCUMENT_VERSION, createDefaultTheme } from '../../document';
import type { UiDocumentMeta, UiDocumentV2 } from '../../document';
import { nextId } from '../../id';
import { reflowPage, translateDescendants } from '../reflow';
import { defaultAutoLayout, isAutoLayoutActive } from '../types';
import {
  CHART_TYPES,
  CONTAINER_LABELS,
  DSL_ALLOWED_COMPONENT_SET,
  LEAF_SPECS,
  type LeafSpec,
  WIDGET_DEFAULT_HEIGHT,
  WIDGET_DEFAULT_WIDTH
} from './components';
import type {
  CompiledLayout,
  DslBase,
  DslCardNode,
  DslCompileOptions,
  DslContainerType,
  DslGridNode,
  DslLeafNode,
  DslLeafType,
  DslNode,
  DslPaddingInput,
  DslPageNode,
  DslRowNode,
  DslSplitNode,
  DslStackNode,
  DslTabsNode,
  LayoutViolation
} from './types';

type DslContainerNode =
  DslPageNode | DslStackNode | DslRowNode | DslGridNode | DslSplitNode | DslCardNode | DslTabsNode;

/** DSL 编译错误（结构非法 / 未知类型 / 未注册组件 / 非法数值） */
export class DslCompileError extends Error {
  readonly code: string;
  readonly path: string;

  constructor(code: string, path: string, message: string) {
    super(`[${code}] ${path}: ${message}`);
    this.name = 'DslCompileError';
    this.code = code;
    this.path = path;
  }
}

const CONTAINER_TYPES: ReadonlySet<string> = new Set(['page', 'stack', 'row', 'grid', 'split', 'card', 'tabs']);
const LEAF_TYPES: ReadonlySet<string> = new Set([...Object.keys(LEAF_SPECS), 'widget']);

interface ContainerDefaults {
  mode: 'vertical' | 'horizontal' | 'wrap';
  pad: number;
  gap: number;
  primary: PrimaryAlign;
  cross: CrossAlign;
  fallbackWidth: number;
}

const CONTAINER_DEFAULTS: Record<DslContainerType, ContainerDefaults> = {
  page: { mode: 'vertical', pad: 0, gap: 0, primary: 'start', cross: 'stretch', fallbackWidth: 1440 },
  stack: { mode: 'vertical', pad: 0, gap: 12, primary: 'start', cross: 'stretch', fallbackWidth: 320 },
  row: { mode: 'horizontal', pad: 0, gap: 12, primary: 'start', cross: 'center', fallbackWidth: 640 },
  grid: { mode: 'wrap', pad: 0, gap: 12, primary: 'start', cross: 'start', fallbackWidth: 640 },
  split: { mode: 'horizontal', pad: 0, gap: 12, primary: 'start', cross: 'start', fallbackWidth: 640 },
  card: { mode: 'vertical', pad: 16, gap: 12, primary: 'start', cross: 'stretch', fallbackWidth: 400 },
  tabs: { mode: 'vertical', pad: 12, gap: 12, primary: 'start', cross: 'stretch', fallbackWidth: 400 }
};

/** 编译期透传给子节点的布局提示（全部由父容器语义推导，非绝对坐标） */
interface EmitHint {
  /** 纵向 stretch 容器向下传递的可用内宽（px），仅用于计算子容器/栅格列宽 */
  availableWidth?: number;
  forcedWidth?: number;
  forcedSizeH?: SizeMode;
  forcedHeight?: number;
  forcedSizeV?: SizeMode;
}

interface EmitContext {
  nodes: ComponentSchema[];
  violations: LayoutViolation[];
  ids: Set<string>;
  z: number;
  prefix: string;
  defaultWidth: number;
  defaultHeight: number;
  origin: { x: number; y: number };
  /** absolute 子节点相对父容器的偏移（求解后据此对齐父最终位置） */
  absoluteOffsets: Map<string, { x: number; y: number }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function finiteNumber(value: unknown, path: string, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new DslCompileError('DSL_INVALID_NUMBER', path, `${field} 必须是有限数字`);
  }
  return value;
}

function nonNegative(value: unknown, path: string, field: string): number {
  const n = finiteNumber(value, path, field);
  if (n < 0) throw new DslCompileError('DSL_INVALID_NUMBER', path, `${field} 不能为负数`);
  return n;
}

function solid(color: string): ComponentStyle['fill'] {
  return { type: 'solid', color, opacity: 1 };
}

function resolvePadding(input: DslPaddingInput | undefined, fallback: number, path: string): AutoLayout['pad'] {
  if (input === undefined) return { top: fallback, right: fallback, bottom: fallback, left: fallback };
  if (typeof input === 'number') {
    const v = nonNegative(input, path, 'padding');
    return { top: v, right: v, bottom: v, left: v };
  }
  if (!isRecord(input)) {
    throw new DslCompileError('DSL_INVALID_NUMBER', path, 'padding 必须是数字或 {top,right,bottom,left} 对象');
  }
  const side = (key: 'top' | 'right' | 'bottom' | 'left'): number => {
    const raw = input[key];
    if (raw === undefined) return 0;
    return nonNegative(raw, path, `padding.${key}`);
  };
  return { top: side('top'), right: side('right'), bottom: side('bottom'), left: side('left') };
}

function buildAutoLayout(
  mode: 'vertical' | 'horizontal' | 'wrap',
  cfg: {
    gap: number;
    gapCross: number;
    pad: AutoLayout['pad'];
    primary: PrimaryAlign;
    cross: CrossAlign;
    wrapAlign: 'start' | 'center' | 'end';
  }
): AutoLayout {
  const layout = defaultAutoLayout(mode);
  layout.gap = cfg.gap;
  layout.gapCross = cfg.gapCross;
  layout.pad = cfg.pad;
  layout.primary = cfg.primary;
  layout.cross = cfg.cross;
  layout.wrapAlign = cfg.wrapAlign;
  layout.ignoreAbsolute = true;
  return layout;
}

function resolveId(node: { id?: string }, ctx: EmitContext, path: string): string {
  if (node.id !== undefined) {
    if (typeof node.id !== 'string' || !node.id.trim()) {
      throw new DslCompileError('DSL_INVALID_ID', path, 'id 必须是非空字符串');
    }
    if (ctx.ids.has(node.id)) throw new DslCompileError('DSL_DUPLICATE_ID', path, `节点 id 重复: ${node.id}`);
    ctx.ids.add(node.id);
    return node.id;
  }
  let id = nextId(ctx.prefix);
  while (ctx.ids.has(id)) id = nextId(ctx.prefix);
  ctx.ids.add(id);
  return id;
}

/** autoLayout 父容器下的流内子节点写了 x/y → 剥离并记违规（返回 true 表示已剥离） */
function stripAutoLayoutChildXY(
  node: DslBase,
  id: string,
  type: string,
  parent: ComponentSchema | null,
  ctx: EmitContext,
  path: string
): void {
  if (!parent || !isAutoLayoutActive(parent.autoLayout)) return;
  if ((node.position ?? 'flow') === 'absolute') return;
  if (node.x === undefined && node.y === undefined) return;
  ctx.violations.push({
    code: 'AUTO_LAYOUT_CHILD_XY_STRIPPED',
    path,
    nodeId: id,
    parentId: parent.id,
    message: `节点 ${id}(${type}) 位于 autoLayout 父容器 ${parent.id} 下，DSL 中写的绝对坐标 (x=${String(node.x)}, y=${String(node.y)}) 已剥离，改由 core/layout/solver 求解`,
    repair:
      "移除 autoLayout 子节点的 x/y，改用 width/height/grow/gap/pad 表达；确需绝对定位时用 position='absolute' 或父容器 layout='absolute'",
    before: { x: node.x, y: node.y }
  });
}

function initialPosition(
  node: DslBase,
  parent: ComponentSchema | null,
  ctx: EmitContext
): { left: number; top: number } {
  if (!parent) return { left: node.x ?? ctx.origin.x, top: node.y ?? ctx.origin.y };
  const parentAuto = isAutoLayoutActive(parent.autoLayout);
  const absolute = (node.position ?? 'flow') === 'absolute';
  if (parentAuto && !absolute) {
    // 流内子节点不写绝对坐标：占位与父起点一致，最终 left/top 由 solver 求解并写回
    return { left: parent.left, top: parent.top };
  }
  return { left: parent.left + (node.x ?? 0), top: parent.top + (node.y ?? 0) };
}

function readOptionalNumber(value: unknown, path: string, field: string): number | undefined {
  if (value === undefined) return undefined;
  return finiteNumber(value, path, field);
}

function emitNode(
  raw: DslNode,
  parent: ComponentSchema | null,
  ctx: EmitContext,
  path: string,
  hint: EmitHint,
  siblingIndex: number
): ComponentSchema {
  if (!isRecord(raw) || typeof (raw as { type?: unknown }).type !== 'string') {
    throw new DslCompileError('DSL_INVALID_NODE', path, 'DSL 节点必须是带 type 字符串字段的对象');
  }
  const type = raw.type;
  if (CONTAINER_TYPES.has(type)) {
    return emitContainer(raw as DslContainerNode, parent, ctx, path, hint, siblingIndex);
  }
  if (LEAF_TYPES.has(type)) {
    return emitLeaf(raw as DslLeafNode, parent, ctx, path, hint, siblingIndex);
  }
  throw new DslCompileError('DSL_UNKNOWN_TYPE', path, `未支持的 DSL 节点类型: ${String(type)}`);
}

function emitChildren(
  children: DslNode[] | undefined,
  parent: ComponentSchema,
  ctx: EmitContext,
  path: string,
  hintFor: (child: DslNode, index: number, childPath: string) => EmitHint
): void {
  const list = children ?? [];
  for (let i = 0; i < list.length; i += 1) {
    const childPath = `${path}.children[${i}]`;
    const child = emitNode(list[i], parent, ctx, childPath, hintFor(list[i], i, childPath), i);
    void child;
  }
}

function emitContainer(
  node: DslContainerNode,
  parent: ComponentSchema | null,
  ctx: EmitContext,
  path: string,
  hint: EmitHint,
  siblingIndex: number
): ComponentSchema {
  const type = node.type;
  const defaults = CONTAINER_DEFAULTS[type];
  const absolute = (node.position ?? 'flow') === 'absolute';
  const id = resolveId(node, ctx, path);

  stripAutoLayoutChildXY(node, id, type, parent, ctx, path);

  const layoutMode = node.layout ?? 'auto';
  const grid = node.type === 'grid' ? node : null;
  const split = node.type === 'split' ? node : null;
  const card = node.type === 'card' ? node : null;
  const tabs = node.type === 'tabs' ? node : null;
  const verticalSplit = Boolean(split && (split.direction ?? 'horizontal') === 'vertical');
  const autoLayoutActive = layoutMode === 'auto';

  const pad = resolvePadding(node.padding, defaults.pad, path);
  const gap = node.gap !== undefined ? nonNegative(node.gap, path, 'gap') : defaults.gap;
  const gapCross = node.gapCross !== undefined ? nonNegative(node.gapCross, path, 'gapCross') : gap;

  // —— 尺寸解析（自上而下：显式 width/height > 父可用内宽 > 类型缺省）——
  const explicitWidth = readOptionalNumber(node.width, path, 'width');
  if (explicitWidth !== undefined) nonNegative(explicitWidth, path, 'width');
  let width: number;
  if (type === 'page') {
    width = hint.forcedWidth ?? explicitWidth ?? ctx.defaultWidth;
  } else {
    width = hint.forcedWidth ?? explicitWidth ?? hint.availableWidth ?? defaults.fallbackWidth;
  }

  let height: number;
  let sizeV: SizeMode;
  if (type === 'page') {
    const explicitHeight = readOptionalNumber(node.height, path, 'height');
    if (explicitHeight !== undefined) nonNegative(explicitHeight, path, 'height');
    height = explicitHeight ?? ctx.defaultHeight;
    sizeV = hint.forcedSizeV ?? node.sizeV ?? 'fixed';
  } else if (hint.forcedHeight !== undefined) {
    height = hint.forcedHeight;
    sizeV = hint.forcedSizeV ?? 'fixed';
  } else if (node.height !== undefined) {
    height = nonNegative(node.height, path, 'height');
    sizeV = node.sizeV ?? 'fixed';
  } else if (!autoLayoutActive) {
    height = verticalSplit ? 480 : 240;
    sizeV = node.sizeV ?? 'fixed';
  } else if (verticalSplit) {
    height = 480;
    sizeV = node.sizeV ?? 'fixed';
  } else if (node.sizeV !== undefined) {
    sizeV = node.sizeV;
    height = 0;
  } else {
    sizeV = 'hug';
    height = 0;
  }

  const sizeH: SizeMode = hint.forcedSizeH ?? node.sizeH ?? (node.grow ? 'fill' : 'fixed');

  // —— autoLayout ——
  let autoLayout: AutoLayout | undefined;
  if (autoLayoutActive) {
    const mode = verticalSplit ? 'vertical' : defaults.mode;
    autoLayout = buildAutoLayout(mode, {
      gap,
      gapCross,
      pad,
      primary: node.primary ?? defaults.primary,
      cross: node.cross ?? defaults.cross,
      wrapAlign: node.wrapAlign ?? 'start'
    });
  }

  // —— 外观 ——
  const style: ComponentStyle = {};
  if (type === 'page') {
    style.fill = solid(node.background ?? '#f5f7fa');
  } else if (type === 'card' || type === 'tabs') {
    style.fill = solid(node.background ?? '#ffffff');
    style.stroke = node.stroke ? { ...node.stroke } : { color: '#e5e7eb', width: 1 };
  } else if (node.background !== undefined) {
    style.fill = solid(node.background);
  }
  if (node.stroke && type !== 'card' && type !== 'tabs') style.stroke = { ...node.stroke };
  if (node.style) Object.assign(style, node.style);

  // —— props ——
  let props: Record<string, unknown>;
  if (type === 'card') {
    const c = card as DslCardNode;
    props = { title: c.title ?? c.name ?? '卡片标题', desc: c.desc ?? '', extra: c.extra ?? '' };
  } else if (type === 'tabs') {
    const t = tabs as DslTabsNode;
    props = {
      items: t.items ?? [{ text: '页签一' }, { text: '页签二' }],
      active: t.active ?? 0,
      variant: t.variant ?? 'line',
      optionSource: 'custom'
    };
  } else {
    props = { clip: true };
  }

  const pos = initialPosition(node, parent, ctx);
  if (absolute && parent) ctx.absoluteOffsets.set(id, { x: node.x ?? 0, y: node.y ?? 0 });

  const schema: ComponentSchema = {
    id,
    type: type === 'card' ? 'card' : type === 'tabs' ? 'tabs' : 'frame',
    left: pos.left,
    top: pos.top,
    width,
    height,
    rotate: 0,
    name: node.name ?? CONTAINER_LABELS[type] ?? type,
    zIndex: ctx.z,
    locked: false,
    hidden: node.visible === false,
    groupId: null,
    parentId: parent ? parent.id : null,
    style,
    radius: node.radius ?? (type === 'card' ? 12 : type === 'tabs' ? 8 : 0),
    opacity: node.opacity ?? 1,
    props
  };
  ctx.z += 1;
  if (autoLayout) schema.autoLayout = autoLayout;
  schema.sizeH = sizeH;
  schema.sizeV = sizeV;
  schema.layoutOrder = node.order ?? siblingIndex;
  if (absolute) schema.absolute = true;
  if (node.constraints !== undefined) schema.constraints = { ...node.constraints } as Constraints;
  if (node.layoutGrids !== undefined) schema.layoutGrids = node.layoutGrids.map((g: LayoutGrid) => ({ ...g }));
  ctx.nodes.push(schema);

  // —— 子节点 ——
  const children = node.children ?? [];
  if (!autoLayoutActive) {
    // 非 autoLayout（绝对定位场景）：子项 x/y 直接保留为相对父坐标，不传 availableWidth
    emitChildren(children, schema, ctx, path, () => ({}));
    return schema;
  }

  if (grid) {
    const columns = resolveGridColumns(grid, width, pad, gap, path);
    const innerW = Math.max(0, width - pad.left - pad.right);
    const colW = Math.max(0, (innerW - gap * (columns - 1)) / columns);
    const rowHeight = readOptionalNumber(grid.rowHeight, path, 'rowHeight');
    if (rowHeight !== undefined) nonNegative(rowHeight, path, 'rowHeight');
    emitChildren(children, schema, ctx, path, (child, _index, childPath) => {
      const spanRaw = child.span ?? 1;
      const spanNum = finiteNumber(spanRaw, childPath, 'span');
      if (!Number.isInteger(spanNum) || spanNum < 1) {
        throw new DslCompileError(
          'DSL_INVALID_SPAN',
          childPath,
          `grid 子项 span 必须为正整数（实际 ${String(spanRaw)}）`
        );
      }
      const span = Math.min(columns, spanNum);
      const forcedWidth = colW * span + gap * (span - 1);
      const childHint: EmitHint = { availableWidth: forcedWidth, forcedWidth, forcedSizeH: 'fixed' };
      if (rowHeight !== undefined) {
        childHint.forcedHeight = rowHeight;
        childHint.forcedSizeV = 'fixed';
      }
      return childHint;
    });
    return schema;
  }

  if (split) {
    if (children.length !== 2) {
      throw new DslCompileError(
        'DSL_SPLIT_CHILDREN',
        path,
        `split 容器必须恰好 2 个子节点（起始侧 + 占满侧），实际 ${children.length} 个`
      );
    }
    const ratioRaw = split.ratio ?? 0.3;
    const ratio = finiteNumber(ratioRaw, path, 'ratio');
    if (ratio < 0 || ratio > 1) throw new DslCompileError('DSL_INVALID_RATIO', path, 'split.ratio 必须在 0~1 之间');
    const innerW = Math.max(0, width - pad.left - pad.right);
    if (verticalSplit) {
      const innerH = Math.max(0, height - pad.top - pad.bottom);
      const startH = Math.max(0, (innerH - gap) * ratio);
      const endH = Math.max(0, innerH - gap - startH);
      const hints: EmitHint[] = [
        { availableWidth: innerW, forcedHeight: startH, forcedSizeV: 'fixed' },
        { availableWidth: innerW, forcedHeight: endH, forcedSizeV: 'fill' }
      ];
      emitChildren(children, schema, ctx, path, (_child, index) => hints[index]);
      return schema;
    }
    const startW = Math.max(0, (innerW - gap) * ratio);
    const endW = Math.max(0, innerW - gap - startW);
    const hints: EmitHint[] = [
      { availableWidth: startW, forcedWidth: startW, forcedSizeH: 'fixed' },
      { availableWidth: endW, forcedWidth: endW, forcedSizeH: 'fill' }
    ];
    emitChildren(children, schema, ctx, path, (_child, index) => hints[index]);
    return schema;
  }

  // 纵向 stretch 容器向下传递可用内宽（用于子容器/栅格的宽度推导）；横向 row 不传
  if (!autoLayout) return schema;
  const verticalStretch = autoLayout.mode === 'vertical' && autoLayout.cross === 'stretch' && sizeH !== 'hug';
  const innerWidth = verticalStretch ? Math.max(0, width - pad.left - pad.right) : undefined;
  emitChildren(children, schema, ctx, path, () => (innerWidth !== undefined ? { availableWidth: innerWidth } : {}));
  return schema;
}

function resolveGridColumns(
  grid: DslGridNode,
  width: number,
  pad: AutoLayout['pad'],
  gap: number,
  path: string
): number {
  if (grid.columns !== undefined) {
    const cols = finiteNumber(grid.columns, path, 'columns');
    if (!Number.isInteger(cols) || cols < 1) {
      throw new DslCompileError('DSL_INVALID_GRID', path, `grid.columns 必须为正整数（实际 ${String(grid.columns)}）`);
    }
    return cols;
  }
  if (grid.minColumnWidth !== undefined) {
    const minW = finiteNumber(grid.minColumnWidth, path, 'minColumnWidth');
    if (minW <= 0) throw new DslCompileError('DSL_INVALID_GRID', path, 'grid.minColumnWidth 必须大于 0');
    const innerW = Math.max(0, width - pad.left - pad.right);
    return Math.max(1, Math.floor((innerW + gap) / (minW + gap)));
  }
  return 2;
}

function emitLeaf(
  node: DslLeafNode,
  parent: ComponentSchema | null,
  ctx: EmitContext,
  path: string,
  hint: EmitHint,
  siblingIndex: number
): ComponentSchema {
  const absolute = (node.position ?? 'flow') === 'absolute';
  const id = resolveId(node, ctx, path);

  stripAutoLayoutChildXY(node, id, node.type, parent, ctx, path);

  let spec: LeafSpec;
  let component: ComponentType;
  if (node.type === 'widget') {
    if (typeof node.component !== 'string' || !node.component) {
      throw new DslCompileError('DSL_WIDGET_COMPONENT_REQUIRED', path, 'widget 叶子必须提供 component 字段');
    }
    if (!DSL_ALLOWED_COMPONENT_SET.has(node.component)) {
      throw new DslCompileError(
        'DSL_UNKNOWN_COMPONENT',
        path,
        `component ${node.component} 不在 Catalog 可生成类型白名单内（禁止输出未注册/不可生成类型）`
      );
    }
    component = node.component;
    spec = {
      component,
      label: component,
      defaultWidth: WIDGET_DEFAULT_WIDTH,
      defaultHeight: WIDGET_DEFAULT_HEIGHT
    };
  } else {
    const leafType = node.type as Exclude<DslLeafType, 'widget'>;
    const leafSpec = LEAF_SPECS[leafType];
    if (!leafSpec) throw new DslCompileError('DSL_UNKNOWN_TYPE', path, `未支持的叶子类型: ${String(node.type)}`);
    spec = leafSpec;
    component = spec.component;
  }

  const props: Record<string, unknown> = { ...(spec.defaultProps ?? {}) };
  if (node.text !== undefined) props.text = node.text;
  if (node.src !== undefined) props.src = node.src;
  if (node.props !== undefined) {
    if (!isRecord(node.props)) throw new DslCompileError('DSL_INVALID_PROPS', path, 'props 必须是普通对象');
    for (const [key, value] of Object.entries(node.props)) props[key] = value;
  }
  if (component === 'chart') {
    const chartType = props.chartType;
    if (chartType !== undefined && !(CHART_TYPES as readonly string[]).includes(String(chartType))) {
      throw new DslCompileError(
        'DSL_INVALID_CHART_TYPE',
        path,
        `chartType "${String(chartType)}" 不在 12 类图表白名单（${CHART_TYPES.join('/')}）内`
      );
    }
  }

  const style: ComponentStyle = { ...(spec.defaultStyle ?? {}) };
  if (node.style) Object.assign(style, node.style);

  const explicitWidth = readOptionalNumber(node.width, path, 'width');
  if (explicitWidth !== undefined) nonNegative(explicitWidth, path, 'width');
  const width = hint.forcedWidth ?? explicitWidth ?? hint.availableWidth ?? spec.defaultWidth;

  let height: number;
  let sizeV: SizeMode;
  if (hint.forcedHeight !== undefined) {
    height = hint.forcedHeight;
    sizeV = hint.forcedSizeV ?? 'fixed';
  } else if (node.height !== undefined) {
    height = nonNegative(node.height, path, 'height');
    sizeV = node.sizeV ?? 'fixed';
  } else if (node.sizeV !== undefined) {
    sizeV = node.sizeV;
    height = spec.defaultHeight;
  } else {
    sizeV = 'fixed';
    height = spec.defaultHeight;
  }
  const sizeH: SizeMode = hint.forcedSizeH ?? node.sizeH ?? (node.grow ? 'fill' : 'fixed');

  const pos = initialPosition(node, parent, ctx);
  if (absolute && parent) ctx.absoluteOffsets.set(id, { x: node.x ?? 0, y: node.y ?? 0 });

  const schema: ComponentSchema = {
    id,
    type: component,
    left: pos.left,
    top: pos.top,
    width,
    height,
    rotate: 0,
    name: defaultLeafName(node, spec, props),
    zIndex: ctx.z,
    locked: false,
    hidden: node.visible === false,
    groupId: null,
    parentId: parent ? parent.id : null,
    style,
    radius: node.radius ?? spec.defaultRadius ?? 0,
    opacity: node.opacity ?? 1,
    props
  };
  ctx.z += 1;
  schema.sizeH = sizeH;
  schema.sizeV = sizeV;
  schema.layoutOrder = node.order ?? siblingIndex;
  if (absolute) schema.absolute = true;
  if (node.cells !== undefined) {
    if (!Array.isArray(node.cells)) throw new DslCompileError('DSL_INVALID_CELLS', path, 'cells 必须是二维字符串数组');
    schema.cells = node.cells.map(row => row.map((cell: string) => String(cell)));
  }
  if (node.constraints !== undefined) schema.constraints = { ...node.constraints } as Constraints;
  if (node.layoutGrids !== undefined) schema.layoutGrids = node.layoutGrids.map((g: LayoutGrid) => ({ ...g }));
  ctx.nodes.push(schema);
  return schema;
}

function defaultLeafName(node: DslLeafNode, spec: LeafSpec, props: Record<string, unknown>): string {
  if (node.name) return node.name;
  if ((spec.textProp || node.type === 'widget') && typeof props.text === 'string' && props.text.trim()) {
    return props.text.trim().slice(0, 24);
  }
  return spec.label;
}

/**
 * 绝对定位子节点对齐：求解后把 absolute 节点按「父最终位置 + DSL 相对偏移」归位，
 * 并平移其子孙（复用 reflow.translateDescendants）。nodes 需为前序数组（父在子前）。
 */
function placeAbsoluteNodes(nodes: ComponentSchema[], offsets: Map<string, { x: number; y: number }>): void {
  if (offsets.size === 0) return;
  const byId = new Map<string, ComponentSchema>();
  for (const n of nodes) byId.set(n.id, n);
  for (const node of nodes) {
    const rel = offsets.get(node.id);
    if (!rel) continue;
    const parent = node.parentId ? byId.get(node.parentId) : undefined;
    if (!parent) continue;
    const targetLeft = parent.left + rel.x;
    const targetTop = parent.top + rel.y;
    const dx = targetLeft - node.left;
    const dy = targetTop - node.top;
    if (dx !== 0 || dy !== 0) {
      node.left = targetLeft;
      node.top = targetTop;
      translateDescendants(nodes, node.id, dx, dy);
    }
  }
}

/**
 * 编译 DSL → ComponentSchema[]（扁平 parentId 结构）。
 * 默认立即调用既有 reflowPage（solver）多遍求解直至几何稳定；
 * 返回的 violations 为编译期剥离的 autoLayout 子节点绝对坐标违规列表（已自动修复）。
 */
export function compileDsl(root: DslNode, options: DslCompileOptions = {}): CompiledLayout {
  const ctx: EmitContext = {
    nodes: [],
    violations: [],
    ids: new Set(),
    z: 0,
    prefix: options.idPrefix ?? 'dsl',
    defaultWidth: options.defaultWidth ?? 1440,
    defaultHeight: options.defaultHeight ?? 900,
    origin: options.origin ?? { x: 0, y: 0 },
    absoluteOffsets: new Map()
  };

  const rootNode = emitNode(root, null, ctx, '$', {}, 0);

  if (options.solve !== false) {
    const maxPasses = Math.max(1, Math.floor(options.solvePasses ?? 5));
    for (let pass = 0; pass < maxPasses; pass += 1) {
      const changed = reflowPage(ctx.nodes);
      if (!changed) break;
    }
    placeAbsoluteNodes(ctx.nodes, ctx.absoluteOffsets);
    for (let pass = 0; pass < maxPasses; pass += 1) {
      const changed = reflowPage(ctx.nodes);
      if (!changed) break;
    }
  }

  return { rootId: rootNode.id, nodes: ctx.nodes, violations: ctx.violations };
}

/** 把编译得到的节点数组包成 UI Document v2（供 AI-03 validateUiDocument / writeDocumentV2 校验） */
export function toUiDocument(nodes: ComponentSchema[], meta: UiDocumentMeta = {}): UiDocumentV2 {
  return {
    version: UI_DOCUMENT_VERSION,
    meta: { source: 'studio-layout-dsl', generator: 'STUDIO-AI-04-WP1', ...meta },
    nodes,
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: [],
    dataSources: [],
    variables: [],
    events: [],
    theme: createDefaultTheme()
  };
}

/** 编译 + 打包 v2 文档的一步式入口 */
export function compileToUiDocument(
  root: DslNode,
  options: DslCompileOptions = {},
  meta: UiDocumentMeta = {}
): { layout: CompiledLayout; document: UiDocumentV2 } {
  const layout = compileDsl(root, options);
  return { layout, document: toUiDocument(layout.nodes, meta) };
}
