<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 画布内的单个节点：es-drager 外壳 + 按类型渲染的内容。
 *
 * 依赖：es-drager、types/schema.ts、types/paint.ts、core/constants.ts
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. **拖拽期一次都不写 store**：只在 `*-end` 时提交一次几何（document.commitGeometry）。
 *      在 `change` 里写会每帧触发全量重渲染，300 组件直接掉到 15fps（文档 01 §5.2-①）。
 *   2. `scaleRatio` 必须传当前 zoom：es-drager 内部按 `屏幕位移 / scaleRatio + 起始值` 算世界坐标，
 *      不传或传 1 会让缩放下拖拽速度与光标不一致（表现为"拖不动"/"拖飞"）。
 *   3. M4 阶段**不启用吸附与参考线**：那是 M5 的自研引擎职责，
 *      内置 markline 只画一条线且 resize 完全不吸附，接进来只会得到一个残废的实现。
 *   4. 本组件是画布内唯一绑定 es-drager 的地方。左侧素材卡片绑的是 pragmatic D&D，
 *      两者不得出现在同一个 DOM 上。
 *   5. 根元素上的 `draggable="true"` + `@dragstart.prevent` 是一对，**两个都不能删**：
 *      仓里存在一条外部编辑器遗留的规则
 *      `.es-drager:not([draggable="true"]) { left: 0 !important; top: 0 !important }`，
 *      缺了属性，节点的 left/top 会被 !important 归零 —— 表现为「拖进去的组件全堆在画布左上角」，
 *      而且内联样式里明明写着正确的 left/top，从 DOM 上极难看出问题。
 *      但原生 draggable 会抢占 mousedown→mousemove 序列，让 es-drager 的鼠标拖拽失效
 *      （实测位移只剩 7px），所以必须再 prevent 掉 dragstart。
 */

import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import { ESDrager } from 'es-drager';
import 'es-drager/lib/style.css';
import { SNAP_THRESHOLD_SCREEN } from '../../core/constants';
import { canConvertToVector } from '../../core/geom';
import { subPathsToD } from '../../core/geom/pathSvg';
import { isVirtualInstanceChildId } from '../../core/component/model';
import { nodeVisualStyle, paintToCss } from '../../core/paint';
import { resolveToken } from '../../core/token/resolve';
import { isShapePathType, shapePathD } from '../../core/shapePath';
import { commentClipPath, lineDraw, polygonPath, starPath } from '../../core/specific/geom';
import {
  CONTROL_SIZE,
  SWITCH_SIZE,
  ancestorClipPath,
  avatarStatusColor,
  badgeCountText,
  parentClipsChildren,
  progressBarColor,
  readAvatarStatus,
  readAvatarText,
  readBadgeCount,
  readBadgeOverflow,
  readBadgeVariant,
  readBool,
  readButtonIcon,
  readCardDesc,
  readCardExtra,
  readCardTitle,
  readCarouselActive,
  readCarouselInterval,
  readControlSize,
  readDash,
  readDividerDirection,
  readDividerText,
  readFormStatus,
  readHttpUrl,
  readIconId,
  readImageFit,
  readImageSources,
  readInnerRatio,
  readLineCap,
  readListActive,
  readMaxLength,
  readModalTitle,
  readMultiLine,
  readOptions,
  readPoints,
  readProgressColor,
  readProgressStatus,
  readProgressValue,
  readScrollOverflow,
  readSelectIndex,
  readShapeStar,
  readShowInfo,
  readSides,
  readSingleLine,
  readStringList,
  readSwitchSize,
  readTabsVariant,
  readTagActive,
  readTagItems,
  readTagMode,
  selectDisplayText
} from '../../core/specific/read';
import { findIcon } from '../../core/specific/icons';
import { arrowPathD, inferSide, readRouteKind, routePathD, routePoints } from '../../core/connector/route';
import { type TableFrame, buildTableFrame, dragColWidths, setCell } from '../../core/table/cells';
import { textEditRequest } from '../../core/text/intent';
import { useDocumentStore } from '../../stores/document';
import type { DragPayload } from '../../composables/useBatchDrag';
import type { ComponentSchema, VectorNode } from '../../types/schema';
import { nodeRegistry } from './nodeRegistry';

const props = defineProps<{
  node: ComponentSchema;
  selected: boolean;
  /** 当前缩放比，用于 es-drager 的位移换算 */
  zoom: number;
  /** 框选进行中、该节点已进入框选范围。用于实时反馈（尚未提交到选中集） */
  marqueeHit: boolean;
  /**
   * 文档版本号，用作**重渲染锚点**。
   *
   * 节点是普通对象（文档 01 §5.2-① 的性能前提），改它的字段（locked / style / radius …）
   * 不会触发任何响应式更新 —— 表现为「点了锁定，面板显示已锁定，但节点还能拖」。
   * 所以这里接收 store 的 version：结构性变更推进它 → props 变化 → 本组件重渲染。
   * 配合下面把 visual / text 写成**普通函数**（computed 会因为依赖没变而返回缓存），
   * 字段变更才能真正反映到界面。
   */
  revision: number;
  /** 路径编辑中：关掉 es-drager，避免和锚点抢指针（文档 07 §1.2.4） */
  pathEditing?: boolean;
}>();

const emit = defineEmits<{
  (
    e: 'transformEnd',
    node: ComponentSchema,
    data: { left: number; top: number; width: number; height: number; angle: number }
  ): void;
  (e: 'select', id: string, additive: boolean): void;
  /** 拖拽三段：起手建批次、拖动广播位移、结束统一提交（批量移动，见 useBatchDrag） */
  (e: 'dragStart', node: ComponentSchema): void;
  (e: 'drag', node: ComponentSchema, payload: DragPayload): void;
  (e: 'dragEnd', node: ComponentSchema, payload: DragPayload): void;
  /**
   * 缩放两段。es-drager 在写完内部 dragData 之后才 emit，且传出的是**活引用**，
   * 所以父级在回调里改 payload 就能改变最终渲染结果 —— 这是自研 resize 吸附的落点
   * （库本身完全不做 resize 对齐，见文档 09 §1）。
   */
  (e: 'resizeStart', node: ComponentSchema, payload: DragPayload): void;
  (e: 'resize', node: ComponentSchema, payload: DragPayload): void;
  /**
   * 缩放结束。
   *
   * 20260917-chenweihua: **必须在这里显式声明**，不能省。
   * 未声明的事件不会被 Vue 当作组件事件，而是作为 attrs **透传到根元素**（ESDrager），
   * 与根元素上原有的 `@resize-end` 监听合并 —— 结果父组件的处理函数被调用两次，
   * 且其中一次只收到库传出的**裸 dragData**，拿不到本组件包装的 (node, payload)，
   * 表现为 `payload` 为 undefined、读 `.left` 直接抛异常（本轮 resize 实测踩到）。
   * 同类问题对 dragStart / drag / dragEnd / resizeStart / resize 都不存在 —— 它们都已声明。
   */
  (e: 'resizeEnd', node: ComponentSchema, payload: DragPayload): void;
  (e: 'enterPathEdit', id: string): void;
}>();

/** 把自己登记到 DOM 注册表：批量移动需要按 id 直接改其他成员的 style */
const rootRef = ref<ComponentPublicInstance | null>(null);

onMounted(() => {
  const el = rootRef.value?.$el;
  if (el instanceof HTMLElement) nodeRegistry.register(props.node.id, el);
});

onBeforeUnmount(() => {
  // 必须注销：漏掉这一步，反复进出编辑器会让注册表单调增长
  nodeRegistry.unregister(props.node.id);
});

function onDragStart() {
  emit('dragStart', props.node);
}

function onDrag(payload: DragPayload) {
  emit('drag', props.node, payload);
}

function onDragEnd(payload: DragPayload) {
  emit('dragEnd', props.node, payload);
}

function onResizeStart(payload: DragPayload) {
  emit('resizeStart', props.node, payload);
}

function onResize(payload: DragPayload) {
  emit('resize', props.node, payload);
}

/**
 * 缩放结束：只发 resizeEnd，**不再同时发 transformEnd**。
 * 父组件在 resizeEnd 里做吸附收尾并提交几何，两条路都发会让同一次缩放提交两遍。
 */
function onResizeEnd(payload: DragPayload) {
  emit('resizeEnd', props.node, payload);
}

/** 需要显示文案的节点类型。其余按纯色块渲染 */
const TEXTUAL_TYPES = new Set(['text', 'button', 'badge', 'tag', 'sticky', 'comment', 'checkbox', 'radio']);

defineOptions({ name: 'StudioDomNode' });

/**
 * 外观样式 → 行内样式。
 *
 * 映射本身在 `core/paint.ts`：画布背景层、缩略图、预览态都要用同一套规则，
 * 各写一份时「组件上的渐变与画布上的渐变颜色不同」这类问题会极难定位。
 *
 * 这里写成**普通函数**而不是 computed：节点是普通对象，computed 的依赖不会因字段变化而失效，
 * 会一直返回第一次算出的缓存。普通函数在每次重渲染时重新执行，
 * 配合 `revision` prop 才能让「改外观」立即生效。
 *
 * 形状节点（shape* 的 SVG path 类）特殊处理：CSS background/border 会画出矩形
 * 底色与矩形边框，把 SVG 路径盖住。此时外观由 SVG 的 fill/stroke 承载，
 * 这里只保留透明度与阴影 —— background 改 transparent、border 不输出。
 */
const documentStore = useDocumentStore();

function applyTokenBindings(style: Record<string, string>): Record<string, string> {
  const bindings = props.node.tokenBindings;
  if (!bindings) return style;
  const collections = documentStore.tokenCollections();
  if (collections.length === 0) return style;
  const mode = documentStore.tokenMode;
  if (bindings.fillTokenId) {
    const value = resolveToken(collections, bindings.fillTokenId, mode);
    if (typeof value === 'string') style.background = value;
  }
  if (bindings.strokeTokenId) {
    const value = resolveToken(collections, bindings.strokeTokenId, mode);
    if (typeof value === 'string') style.borderColor = value;
  }
  if (bindings.textTokenId) {
    const value = resolveToken(collections, bindings.textTokenId, mode);
    if (typeof value === 'string') style.color = value;
  }
  return style;
}

function visualStyle(): Record<string, string> {
  const style = applyTokenBindings(nodeVisualStyle(props.node));
  if (props.node.type === 'ellipse') style.borderRadius = '50%';
  if (props.node.type === 'comment') {
    const radius = typeof props.node.radius === 'number' ? props.node.radius : 8;
    style.clipPath = commentClipPath(props.node.width, props.node.height, radius);
    // 尾角占底部，文案略上移。20260920-chenweihua
    style.paddingBottom = '14px';
    style.boxSizing = 'border-box';
  }
  if (props.node.type === 'button') {
    const size = readControlSize(props.node.props?.size);
    const pad = CONTROL_SIZE[size];
    style.padding = `${pad.padV}px ${pad.padH}px`;
    style.gap = '6px';
    style.boxSizing = 'border-box';
    if (readBool(props.node.props?.disabled, false)) style.opacity = '0.45';
  }
  if (props.node.type === 'badge') {
    const variant = readBadgeVariant(props.node.props?.variant);
    if (variant === 'dot' || (variant === 'count' && readBadgeCount(props.node.props?.count) <= 0)) {
      style.background = 'transparent';
      delete style.borderWidth;
      delete style.borderStyle;
      delete style.borderColor;
    }
  }
  // 路径、线段、表单控件自己画填充描边，清掉矩形 CSS 底
  if (!isPathNode() && !isChromeNode() && props.node.type !== 'vector') return style;
  style.background = 'transparent';
  delete style.borderWidth;
  delete style.borderStyle;
  delete style.borderColor;
  return style;
}

function isPathNode(): boolean {
  return isShape() || props.node.type === 'polygon' || props.node.type === 'star';
}

/** 自绘外壳的类型：线段与表单，不再用整块矩形冒充。20260920-chenweihua */
function isChromeNode(): boolean {
  return (
    props.node.type === 'line' ||
    props.node.type === 'divider' ||
    props.node.type === 'progress' ||
    props.node.type === 'input' ||
    props.node.type === 'textarea' ||
    props.node.type === 'select' ||
    props.node.type === 'checkbox' ||
    props.node.type === 'radio' ||
    props.node.type === 'switch' ||
    props.node.type === 'image' ||
    props.node.type === 'avatar' ||
    props.node.type === 'icon' ||
    props.node.type === 'tag' ||
    props.node.type === 'tabs' ||
    props.node.type === 'nav'
  );
}

function isCheckControl(): boolean {
  return props.node.type === 'checkbox' || props.node.type === 'radio';
}

/** 文本节点出厂占位，只有正在输入或已换成用户文字时才不显示。20260920-chenweihua */
function isTextPlaceholder(value: string): boolean {
  if (props.node.type !== 'text') return false;
  return value === '' || value === '文本内容' || value === '文字内容';
}

function rawText(): string {
  const value = props.node.props?.text ?? props.node.props?.placeholder ?? props.node.props?.title;
  return typeof value === 'string' ? value : '';
}

/** 节点文案。与 visualStyle 同理写成普通函数，保证改 props.text 后立即反映 */
function textContent(): string {
  if (props.node.type === 'badge') {
    const variant = readBadgeVariant(props.node.props?.variant);
    if (variant === 'dot') return '';
    if (variant === 'count') {
      return badgeCountText(readBadgeCount(props.node.props?.count), readBadgeOverflow(props.node.props?.overflow));
    }
  }
  // 白板参数化形状也允许携带文本（miro 的 shape 均支持文字），
  // 文本渲染在形状路径之上、居中显示
  const textual = TEXTUAL_TYPES.has(props.node.type) || isShape();
  if (!textual) return '';
  const value = rawText();
  if (isTextPlaceholder(value)) return '文字内容';
  return value;
}

function buttonIconClass(): string {
  if (props.node.type !== 'button') return '';
  if (readBool(props.node.props?.loading, false)) return '';
  const id = readButtonIcon(props.node.props?.icon);
  return findIcon(id)?.className ?? '';
}

function buttonIsLoading(): boolean {
  return props.node.type === 'button' && readBool(props.node.props?.loading, false);
}

function tagView(): {
  mode: string;
  active: number;
  items: { text: string; closable: boolean }[];
  style: Record<string, string>;
} | null {
  if (props.node.type !== 'tag') return null;
  const items = readTagItems(props.node.props);
  const fill = props.node.style?.fill;
  const bg = fill && fill.type === 'solid' ? fill.color : '#dbeafe';
  const color = props.node.style?.color ?? '#1d4ed8';
  const radius = typeof props.node.radius === 'number' ? props.node.radius : 4;
  const fontSize = props.node.style?.fontSize ?? 12;
  return {
    mode: readTagMode(props.node.props?.mode),
    active: readTagActive(props.node.props?.active, items.length),
    items,
    style: {
      '--tag-bg': bg,
      '--tag-color': color,
      '--tag-radius': `${radius}px`,
      '--tag-size': `${fontSize}px`
    }
  };
}

function badgeIsDot(): boolean {
  return props.node.type === 'badge' && readBadgeVariant(props.node.props?.variant) === 'dot';
}

function badgeHidden(): boolean {
  return (
    props.node.type === 'badge' &&
    readBadgeVariant(props.node.props?.variant) === 'count' &&
    readBadgeCount(props.node.props?.count) <= 0
  );
}

function badgeDotStyle(): Record<string, string> {
  const fill = props.node.style?.fill;
  const color = fill && fill.type === 'solid' ? fill.color : '#ef4444';
  return { background: color };
}

// ============================================================
// 双击内联编辑文本
// ============================================================

/** 编辑中：显示居中 textarea 覆盖层，blur 提交、Esc 取消（blur 与 Esc 竞态见 cancelEditing） */
const editingText = ref(false);
const textDraft = ref('');
/** 表格单元格编辑：null = 未编 */
const editingCell = ref<{ row: number; col: number } | null>(null);
const cellDraft = ref('');
/** 按 Esc 后 textarea 随之失焦，blur 处理器要用这个标志区分「取消」与「正常失焦提交」 */
let cancelledByEsc = false;
/** 中文输入法组合期间不提交，避免把拼音写进节点 */
let composing = false;
const textAreaRef = ref<HTMLTextAreaElement | null>(null);
const cellInputRef = ref<HTMLInputElement | null>(null);

/** 哪些类型允许双击输入文字：文本类组件 + 白板参数化形状（miro 的形状都带文字） */
function canEditText(): boolean {
  if (props.node.locked) return false;
  if (props.node.type === 'badge' && readBadgeVariant(props.node.props?.variant) !== 'text') return false;
  // 标签文案在专属面板的项列表里改，不在画布双击
  if (props.node.type === 'tag') return false;
  return TEXTUAL_TYPES.has(props.node.type) || isShape();
}

/** 拖列宽中的草稿；松手再写 store。20260921-chenweihua */
const draftColWidths = ref<number[] | null>(null);
let colResizeCleanup: (() => void) | null = null;

/**
 * 同一 revision、同一格子引用、同一列宽草稿只算一帧。
 * 不用 computed：节点是普通对象，字段变化靠 revision 推进重渲染。
 * 20260921-chenweihua
 */
let tableFrameCache: {
  revision: number;
  cells: unknown;
  merges: unknown;
  colWidths: unknown;
  header: unknown;
  draft: number[] | null;
  frame: TableFrame;
} | null = null;

function tableFrame(): TableFrame {
  const draft = draftColWidths.value;
  const nodeProps = props.node.props;
  const hit = tableFrameCache;
  if (
    hit &&
    hit.revision === props.revision &&
    hit.cells === props.node.cells &&
    hit.merges === nodeProps?.merges &&
    hit.colWidths === nodeProps?.colWidths &&
    hit.header === nodeProps?.header &&
    hit.draft === draft
  ) {
    return hit.frame;
  }
  const frame = buildTableFrame(props.node.cells, nodeProps, draft);
  tableFrameCache = {
    revision: props.revision,
    cells: props.node.cells,
    merges: nodeProps?.merges,
    colWidths: nodeProps?.colWidths,
    header: nodeProps?.header,
    draft,
    frame
  };
  return frame;
}

function tableGrid() {
  return tableFrame().grid;
}

function tableHeaderOn(): boolean {
  return tableFrame().header;
}

function tableCellRole(row: number, col: number) {
  const frame = tableFrame();
  const cols = frame.grid[0]?.length ?? 1;
  const bind = frame.binds[row * cols + col];
  if (!bind) return { kind: 'covered' as const };
  if (bind.rowspan || bind.colspan) return { kind: 'anchor' as const, rs: bind.rowspan ?? 1, cs: bind.colspan ?? 1 };
  return { kind: 'normal' as const };
}

/** 画布 td 属性；covered 返回 null 表示不渲染。 */
function tableTdBind(row: number, col: number): { rowspan?: number; colspan?: number } | null {
  const frame = tableFrame();
  const cols = frame.grid[0]?.length ?? 1;
  return frame.binds[row * cols + col] ?? null;
}

function tableColWidths(): number[] {
  return tableFrame().widths;
}

function colHandleLeft(border: number): string {
  return tableFrame().handleLeft[border] ?? '0%';
}

/** 列缝下标 0..n-2，供模板 v-for。 */
function tableColBorders(): number[] {
  return tableFrame().borders;
}

function onColResizeDown(border: number, event: PointerEvent) {
  if (props.node.locked || !props.selected || props.node.type !== 'table') return;
  if (event.button !== 0) return;
  event.stopPropagation();
  event.preventDefault();
  const startX = event.clientX;
  const startWidths = tableColWidths().slice();
  const tableW = Math.max(8, props.node.width);
  const zoom = Math.max(0.01, props.zoom);
  draftColWidths.value = startWidths;

  const onMove = (move: PointerEvent) => {
    const delta = (move.clientX - startX) / zoom / tableW;
    draftColWidths.value = dragColWidths(startWidths, border, delta);
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    colResizeCleanup = null;
    const next = draftColWidths.value;
    draftColWidths.value = null;
    if (next) documentStore.setNodeColWidths([props.node.id], next);
  };
  colResizeCleanup?.();
  colResizeCleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
}

onBeforeUnmount(() => {
  colResizeCleanup?.();
  colResizeCleanup = null;
});

function startCellEdit(row: number, col: number) {
  if (props.node.locked || props.node.type !== 'table') return;
  if (tableCellRole(row, col).kind === 'covered') return;
  const grid = tableGrid();
  cellDraft.value = grid[row]?.[col] ?? '';
  editingCell.value = { row, col };
  cancelledByEsc = false;
  void nextTick(() => {
    cellInputRef.value?.focus();
    cellInputRef.value?.select();
  });
}

function onCellInput(event: Event) {
  cellDraft.value = (event.target as HTMLInputElement).value;
}

function commitCellEdit() {
  if (cancelledByEsc) {
    cancelledByEsc = false;
    return;
  }
  const slot = editingCell.value;
  if (!slot) return;
  const next = setCell(tableGrid(), slot.row, slot.col, cellDraft.value);
  const prev = tableGrid();
  if (next[slot.row][slot.col] !== prev[slot.row][slot.col]) {
    documentStore.setNodeCells([props.node.id], next);
  }
  editingCell.value = null;
}

function startTextEdit() {
  const stored = rawText();
  textDraft.value = isTextPlaceholder(stored) ? '' : stored;
  editingText.value = true;
  cancelledByEsc = false;
  composing = false;
  void nextTick(() => {
    const el = textAreaRef.value;
    if (el) {
      el.focus();
      el.select();
    }
  });
}

function onDblClick() {
  if (props.node.type === 'vector' && !props.node.locked) {
    emit('enterPathEdit', props.node.id);
    return;
  }
  // 文本类 / 白板形状：内联改字优先
  if (canEditText()) {
    startTextEdit();
    return;
  }
  // 设计类可转曲图形：双击直接转曲（文档 20 一期：无确认框）
  if (props.node.type !== 'vector' && canConvertToVector(props.node)) {
    documentStore.convertToVector([props.node.id]);
  }
}

/** 键盘输入实时同步草稿；Enter 默认换行（多行文本），点外部 blur 提交 */
function onEditInput(event: Event) {
  textDraft.value = (event.target as HTMLTextAreaElement).value;
}

/** Esc：回滚草稿、退出编辑；置 cancelledByEsc 防 blur 处理器重复提交 */
function cancelEditing() {
  cancelledByEsc = true;
  editingText.value = false;
}

function onCompositionStart() {
  composing = true;
}

function onCompositionEnd(event: CompositionEvent) {
  composing = false;
  textDraft.value = (event.target as HTMLTextAreaElement).value;
}

/** 失焦提交：有变化才写 store（值没动不触发 markStruct，白省一次全量版本号推进） */
function commitEditing() {
  if (composing) return;
  if (cancelledByEsc) {
    cancelledByEsc = false;
    return;
  }
  const value = textDraft.value;
  const stored = rawText();
  if (isTextPlaceholder(stored) && value === '') {
    if (stored !== '文字内容') {
      documentStore.setNodeProps([props.node.id], { text: '文字内容' });
    }
    editingText.value = false;
    return;
  }
  if (value !== stored) {
    documentStore.setNodeProps([props.node.id], { text: value });
  }
  editingText.value = false;
}

function commitByChord() {
  const el = textAreaRef.value;
  el?.blur();
  commitEditing();
}

watch(textEditRequest, request => {
  if (!request || request.id !== props.node.id || !canEditText() || editingText.value) return;
  startTextEdit();
});

function textOverflowMode(): 'clip' | 'ellipsis' | 'middle' {
  return props.node.style?.textOverflow ?? 'ellipsis';
}

function textSpanClass(): Record<string, boolean> {
  const mode = textOverflowMode();
  const baseline = props.node.props?.baseline;
  return {
    'is-hug-wrap': props.node.sizeH === 'hug' || props.node.sizeV === 'hug',
    'is-clip': mode === 'clip',
    'is-ellipsis-middle': mode === 'middle',
    'is-justify': props.node.style?.textAlign === 'justify',
    'is-super': baseline === 'super',
    'is-sub': baseline === 'sub'
  };
}

function paraBlocks(): string[] {
  const gap = props.node.style?.paragraphSpacing ?? 0;
  const text = textContent();
  if (gap <= 0 || !text.includes('\n\n')) return [];
  return text.split(/\n\n/);
}

function textHalves(): { start: string; end: string } {
  const text = textContent();
  const mid = Math.ceil(text.length / 2);
  return { start: text.slice(0, mid), end: text.slice(mid) };
}

function paraStyle(index: number): Record<string, string> | undefined {
  if (index === 0) return undefined;
  const gap = props.node.style?.paragraphSpacing ?? 0;
  return gap > 0 ? { marginTop: `${gap}px` } : undefined;
}

/** 编辑浮层样式：透明底 + 继承节点文本样式，输入时所见即所得 */
function textEditStyle(): Record<string, string> {
  const s = props.node.style ?? {};
  return {
    fontFamily: s.fontFamily ?? 'Inter',
    fontSize: `${s.fontSize ?? 14}px`,
    fontWeight: String(s.fontWeight ?? 400),
    fontStyle: s.fontStyle ?? 'normal',
    lineHeight: String(s.lineHeight ?? 1.5),
    letterSpacing: `${s.letterSpacing ?? 0}px`,
    textAlign: s.textAlign ?? 'center',
    color: s.color ?? '#1e1e1e'
  };
}

/**
 * 画笔折线：points 是 [x0, y0, x1, y1, …] 的扁平数组，全部相对节点原点。
 * 由 CanvasDom 的画笔拖拽生成，这里只负责把轨迹画出来。
 */
function penPointsAttr(): string {
  return (props.node.points ?? []).join(' ');
}

/** 连线锚点：from/to 相对节点原点；缺省时退化为「左上角 → 右下角」 */
function connAnchor(): { from: { x: number; y: number }; to: { x: number; y: number } } {
  const node = props.node;
  return {
    from: { x: node.from?.x ?? 0, y: node.from?.y ?? 0 },
    to: { x: node.to?.x ?? node.width, y: node.to?.y ?? node.height }
  };
}

/** 矢量描边。样式缺失时给中性默认值 —— 画笔/连线是纯描边对象，没有描边就什么都看不见 */
function vectorStroke(): string {
  return props.node.style?.stroke?.color ?? '#1e1e1e';
}

function vectorStrokeWidth(): number {
  return props.node.style?.stroke?.width ?? 2;
}

/**
 * 白板参数化形状：当前节点类型是否走 SVG path 渲染。
 * 与 shapePath 模块约定一致：shapeRect / shapeRound 由 CSS border-radius 处理，
 * 其余 14 种形状一律由 <path> 绘制，否则会退化成矩形色块。
 */
function isShape(): boolean {
  return isShapePathType(props.node.type);
}

/** 形状的 SVG path d 字符串；节点尺寸异常时返回 null（模板按 v-if 跳过） */
function shapeD(): string | null {
  const node = props.node;
  if (node.type === 'polygon') return polygonPath(node.width, node.height, readSides(node.props?.sides));
  if (node.type === 'star') {
    return starPath(node.width, node.height, readPoints(node.props?.points), readInnerRatio(node.props?.innerRatio));
  }
  if (node.type === 'shapeStar') {
    const star = readShapeStar(node.props);
    if (!star.legacy) return starPath(node.width, node.height, star.points, star.innerRatio);
  }
  if (!isShape()) return null;
  return shapePathD(node.type, node.width, node.height);
}

function lineFigure() {
  const node = props.node;
  return lineDraw(
    node.width,
    node.height,
    vectorStrokeWidth(),
    readDash(node.props?.dash),
    readLineCap(node.props?.startCap, 'none'),
    readLineCap(node.props?.endCap, 'none'),
    false
  );
}

function dividerText(): string {
  return readDividerText(props.node.props?.text);
}

function dividerVertical(): boolean {
  return readDividerDirection(props.node.props?.direction) === 'vertical';
}

function dividerLineStyle(): Record<string, string> {
  const width = Math.max(1, vectorStrokeWidth());
  const color = vectorStroke();
  const dashed = readDash(props.node.props?.dash) === 'dashed';
  const size = Math.max(4, width * 3);
  const gap = Math.max(3, width * 2);
  const vertical = dividerVertical();
  const background = dashed
    ? `repeating-linear-gradient(${vertical ? 'to bottom' : 'to right'}, ${color} 0 ${size}px, transparent ${size}px ${size + gap}px)`
    : color;
  if (vertical) return { width: `${width}px`, flex: '1', background };
  return { height: `${width}px`, flex: '1', background };
}

function trackFill(): string {
  return shapeFill() === 'transparent' ? '#e5e7eb' : shapeFill();
}

function progressView() {
  const propsMap = props.node.props;
  const value = readProgressValue(propsMap?.value);
  const status = readProgressStatus(propsMap?.status);
  const color = progressBarColor(status, readProgressColor(propsMap?.color));
  return { value, color, showInfo: readShowInfo(propsMap?.showInfo) };
}

function formDisabled(): boolean {
  return readBool(props.node.props?.disabled, false);
}

function formError(): boolean {
  return !formDisabled() && readFormStatus(props.node.props?.status) === 'error';
}

function formLabel(): string {
  return readSingleLine(props.node.props?.label, '');
}

function formSize() {
  return CONTROL_SIZE[readControlSize(props.node.props?.size)];
}

function formControlStyle(): Record<string, string> {
  const size = formSize();
  const fill = props.node.style?.fill;
  const stroke = props.node.style?.stroke;
  const radius = props.node.radius;
  const borderColor = formError() ? '#dc2626' : (stroke?.color ?? '#9ca3af');
  const borderWidth = Math.max(1, stroke?.width ?? 1);
  return {
    background: paintToCss(fill) === 'transparent' ? '#ffffff' : paintToCss(fill),
    border: `${borderWidth}px solid ${borderColor}`,
    borderRadius: typeof radius === 'number' ? `${radius}px` : '6px',
    padding: `${size.padV}px ${size.padH}px`,
    fontSize: `${size.fontSize}px`,
    color: props.node.style?.color ?? '#111827',
    opacity: formDisabled() ? '0.45' : '1'
  };
}

function formFieldText(): { text: string; placeholder: boolean } {
  const type = props.node.type;
  if (type === 'select') {
    const options = readOptions(props.node.props?.options);
    const index = readSelectIndex(props.node.props?.index, options.length);
    return selectDisplayText(options, index, readSingleLine(props.node.props?.placeholder, '请选择'));
  }
  const value =
    type === 'textarea' ? readMultiLine(props.node.props?.value, '') : readSingleLine(props.node.props?.value, '');
  if (value) return { text: value, placeholder: false };
  return {
    text: readSingleLine(props.node.props?.placeholder, '请输入'),
    placeholder: true
  };
}

function formCounter(): string {
  const max = readMaxLength(props.node.props?.maxLength);
  if (max <= 0) return '';
  const value = readSingleLine(props.node.props?.value, '', props.node.type === 'textarea' ? 2000 : 200);
  return `${value.length}/${max}`;
}

function formCounterOver(): boolean {
  const max = readMaxLength(props.node.props?.maxLength);
  if (max <= 0) return false;
  return readSingleLine(props.node.props?.value, '', 2000).length > max;
}

function checkChecked(): boolean {
  return readBool(props.node.props?.checked, false);
}

function checkHalf(): boolean {
  return props.node.type === 'checkbox' && readBool(props.node.props?.indeterminate, false);
}

function switchOn(): boolean {
  return readBool(props.node.props?.checked, false);
}

function switchBoxStyle(): Record<string, string> {
  const size = SWITCH_SIZE[readSwitchSize(props.node.props?.size)];
  const on = switchOn();
  return {
    width: `${size.width}px`,
    height: `${size.height}px`,
    background: on ? '#2563eb' : '#9ca3af',
    opacity: formDisabled() ? '0.45' : '1'
  };
}

const mediaBroken = ref(false);
const carouselIndex = ref(0);
const carouselPaused = ref(false);
let carouselTimer: number | null = null;

function imageSourcesList(): string[] {
  if (props.node.type !== 'image') {
    const src = readHttpUrl(props.node.props?.src);
    return src ? [src] : [];
  }
  return readImageSources(props.node.props);
}

function clearCarouselTimer() {
  if (carouselTimer != null) {
    window.clearInterval(carouselTimer);
    carouselTimer = null;
  }
}

/** 自动播放只改本机索引，不写文档，避免撤销被刷。20260920-chenweihua */
function armCarouselTimer() {
  clearCarouselTimer();
  if (props.node.type !== 'image') return;
  const sources = readImageSources(props.node.props);
  if (sources.length < 2) return;
  if (!readBool(props.node.props?.autoplay, true)) return;
  const ms = readCarouselInterval(props.node.props?.interval);
  carouselTimer = window.setInterval(() => {
    if (carouselPaused.value) return;
    const list = readImageSources(props.node.props);
    if (list.length < 2) return;
    const loop = readBool(props.node.props?.loop, true);
    let next = carouselIndex.value + 1;
    if (next >= list.length) next = loop ? 0 : list.length - 1;
    if (next === carouselIndex.value) return;
    carouselIndex.value = next;
    mediaBroken.value = false;
  }, ms);
}

watch(
  () =>
    [
      props.node.id,
      props.node.type,
      props.node.props?.src,
      props.node.props?.sources,
      props.node.props?.active,
      props.node.props?.autoplay,
      props.node.props?.interval,
      props.node.props?.loop
    ] as const,
  () => {
    mediaBroken.value = false;
    const list = imageSourcesList();
    carouselIndex.value = readCarouselActive(props.node.props?.active, list.length);
    armCarouselTimer();
  },
  { immediate: true, deep: true }
);

onBeforeUnmount(() => {
  clearCarouselTimer();
});

function mediaSrc(): string {
  if (props.node.type === 'image') {
    const list = readImageSources(props.node.props);
    if (list.length === 0) return '';
    const idx = Math.min(carouselIndex.value, list.length - 1);
    return list[idx] ?? '';
  }
  return readHttpUrl(props.node.props?.src);
}

function mediaFit(): string {
  return readImageFit(props.node.props?.fit);
}

function mediaRadius(): string {
  if (props.node.type === 'avatar') return '50%';
  const radius = props.node.radius;
  return typeof radius === 'number' ? `${radius}px` : '0';
}

function onMediaError() {
  mediaBroken.value = true;
}

function imageIsCarousel(): boolean {
  return props.node.type === 'image' && readImageSources(props.node.props).length > 1;
}

function imageShowArrows(): boolean {
  return imageIsCarousel() && readBool(props.node.props?.showArrows, true);
}

function imageShowDots(): boolean {
  return imageIsCarousel() && readBool(props.node.props?.showDots, true);
}

function onCarouselEnter() {
  if (props.node.type === 'image' && readBool(props.node.props?.pauseOnHover, true)) {
    carouselPaused.value = true;
  }
}

function onCarouselLeave() {
  carouselPaused.value = false;
}

function stepCarousel(delta: number, event: Event) {
  event.stopPropagation();
  event.preventDefault();
  const list = readImageSources(props.node.props);
  if (list.length < 2) return;
  const loop = readBool(props.node.props?.loop, true);
  let next = carouselIndex.value + delta;
  if (next < 0) next = loop ? list.length - 1 : 0;
  if (next >= list.length) next = loop ? 0 : list.length - 1;
  carouselIndex.value = next;
  mediaBroken.value = false;
  documentStore.setNodeProps([props.node.id], { active: next });
}

function goCarousel(index: number, event: Event) {
  event.stopPropagation();
  event.preventDefault();
  const list = readImageSources(props.node.props);
  const next = readCarouselActive(index, list.length);
  carouselIndex.value = next;
  mediaBroken.value = false;
  documentStore.setNodeProps([props.node.id], { active: next });
}

function iconView(): { known: boolean; className: string } {
  const id = readIconId(props.node.props?.icon);
  const item = findIcon(id);
  if (!item) return { known: false, className: '' };
  return { known: true, className: item.className };
}

function avatarStatusStyle(): Record<string, string> | null {
  const status = readAvatarStatus(props.node.props?.status);
  const color = avatarStatusColor(status);
  if (!color) return null;
  return { background: color };
}

/**
 * 形状填充色。
 * 直接复用 paintToCss：它输出的颜色 / 渐变字符串对 SVG 的 fill 属性同样有效
 * （fill 接受 CSS 颜色与渐变函数）。none 类型返回 transparent，与节点外观一致。
 */
function shapeFill(): string {
  const fillId = props.node.tokenBindings?.fillTokenId;
  if (fillId) {
    const value = resolveToken(documentStore.tokenCollections(), fillId, documentStore.tokenMode);
    if (typeof value === 'string') return value;
  }
  const fill = props.node.style?.fill;
  if (!fill || fill.type === 'none') return 'transparent';
  return paintToCss(fill);
}

/**
 * 形状描边样式。
 * 与原 render.js 的 drawShape 对齐：fill + stroke 都画在 path 上。
 * stroke 的 align（inside/outside）用 SVG 难以精确表达，这里统一按 center 处理 ——
 * 白板形状的描边默认居中，差异只在视觉上缩小/放大半个线宽，可接受。
 */
function shapeStrokeStyle(): Record<string, string> {
  const stroke = props.node.style?.stroke;
  if (!stroke || stroke.width <= 0) return { stroke: 'none' };
  let color = stroke.color ?? '#1e1e1e';
  const strokeId = props.node.tokenBindings?.strokeTokenId;
  if (strokeId) {
    const value = resolveToken(documentStore.tokenCollections(), strokeId, documentStore.tokenMode);
    if (typeof value === 'string') color = value;
  }
  const result: Record<string, string> = {
    stroke: color,
    strokeWidth: String(stroke.width),
    strokeLinejoin: 'round'
  };
  if (stroke.dash && stroke.dash.length > 0) result.strokeDasharray = stroke.dash.join(' ');
  return result;
}

/** 转曲后的 vector 节点 path d */
function vectorPathD(): string | null {
  if (props.node.type !== 'vector') return null;
  const v = props.node as VectorNode;
  if (!v.subPaths?.length) return null;
  const d = subPathsToD(v.subPaths);
  return d || null;
}

function vectorFillRule(): string {
  if (props.node.type !== 'vector') return 'nonzero';
  return (props.node as VectorNode).fillRule ?? 'nonzero';
}

function connectorLocals() {
  const from = connAnchor().from;
  const to = connAnchor().to;
  const fromSide = props.node.from?.port ?? inferSide(from, to);
  const toSide = props.node.to?.port ?? inferSide(to, from);
  return routePoints(from, fromSide, to, toSide, readRouteKind(props.node.props?.route));
}

function connectorPathD(): string {
  return routePathD(connectorLocals(), readRouteKind(props.node.props?.route));
}

/** 连线虚线。与直线同一套间隔算法。20260920-chenweihua */
function connectorDashArray(): string | undefined {
  if (readDash(props.node.props?.dash) !== 'dashed') return undefined;
  const thickness = Math.max(1, vectorStrokeWidth());
  return `${Math.max(4, thickness * 3)} ${Math.max(3, thickness * 2)}`;
}

function connectorStartArrow(): string {
  if (readLineCap(props.node.props?.startCap, 'none') !== 'arrow') return '';
  return arrowPathD(connectorLocals(), 'start');
}

/** 终点缺省箭头，与素材默认一致。 */
function connectorEndArrow(): string {
  if (readLineCap(props.node.props?.endCap, 'arrow') !== 'arrow') return '';
  return arrowPathD(connectorLocals(), 'end');
}

/**
 * 变换结束：把几何提交上去。
 * 三个事件都传同一份 DragData，因此共用一个处理器 ——
 * 分开写三个函数只会让「忘了提交 angle」这类疏漏更容易发生。
 */
function onTransformEnd(data: { left: number; top: number; width: number; height: number; angle: number }) {
  emit('transformEnd', props.node, data);
}

function nodeChrome(): string {
  if (isVirtualInstanceChildId(props.node.id)) return 'is-instance-child';
  if (props.node.componentId) return 'is-instance';
  if (documentStore.isMainComponent(props.node.id)) return 'is-main-component';
  return '';
}

function onPointerDown(event: PointerEvent) {
  emit('select', props.node.id, event.shiftKey);
  // 按钮带合法链接时 Alt+单击打开，不挡普通选中与拖拽。20260920-chenweihua
  if (props.node.type !== 'button' || !event.altKey) return;
  if (readBool(props.node.props?.disabled, false)) return;
  const href = readHttpUrl(props.node.props?.href);
  if (!href) return;
  const newTab = readBool(props.node.props?.openInNewTab, true);
  if (newTab) window.open(href, '_blank', 'noopener,noreferrer');
  else window.location.assign(href);
}

/** 向上收集会裁子节点的祖先，供 clip-path。20260920-chenweihua */
function clippingAncestors(): Array<{ left: number; top: number; width: number; height: number }> {
  const out: Array<{ left: number; top: number; width: number; height: number }> = [];
  let walk = props.node.parentId;
  while (walk) {
    const parent = documentStore.componentById.get(walk);
    if (!parent) break;
    if (parentClipsChildren(parent.type, parent.props)) {
      out.push({ left: parent.left, top: parent.top, width: parent.width, height: parent.height });
    }
    walk = parent.parentId;
  }
  return out;
}

function nodeRootStyle(): Record<string, string> {
  const style: Record<string, string> = {};
  const path = ancestorClipPath(
    { left: props.node.left, top: props.node.top, width: props.node.width, height: props.node.height },
    clippingAncestors()
  );
  if (path) style.clipPath = path;
  if (props.node.type === 'modal' && readBool(props.node.props?.mask, false) && props.node.parentId) {
    style.overflow = 'visible';
  }
  return style;
}

function scrollShowsBar(): boolean {
  return props.node.type === 'scroll' && readScrollOverflow(props.node.props?.overflow) === 'scroll';
}

function modalMaskStyle(): Record<string, string> | null {
  if (props.node.type !== 'modal') return null;
  if (!readBool(props.node.props?.mask, false) || !props.node.parentId) return null;
  const parent = documentStore.componentById.get(props.node.parentId);
  if (!parent) return null;
  return {
    left: `${parent.left - props.node.left}px`,
    top: `${parent.top - props.node.top}px`,
    width: `${parent.width}px`,
    height: `${parent.height}px`
  };
}

function modalChrome(): { title: string; showClose: boolean } | null {
  if (props.node.type !== 'modal') return null;
  return {
    title: readModalTitle(props.node.props?.title),
    showClose: readBool(props.node.props?.showClose, true)
  };
}

function cardChrome(): { showHead: boolean; title: string; extra: string; desc: string } | null {
  if (props.node.type !== 'card') return null;
  const rawTitle = props.node.props?.title;
  const title = rawTitle === undefined ? '卡片标题' : readCardTitle(rawTitle);
  const extra = readCardExtra(props.node.props?.extra);
  const rawDesc = props.node.props?.desc;
  const desc = rawDesc === undefined ? '卡片描述' : readCardDesc(rawDesc);
  return { showHead: Boolean(title || extra), title, extra, desc };
}

function tabsChrome(): { items: string[]; active: number; variant: string } | null {
  if (props.node.type !== 'tabs') return null;
  const items = readStringList(props.node.props?.items, ['页签一', '页签二', '页签三']);
  return {
    items,
    active: readListActive(props.node.props?.active, items.length),
    variant: readTabsVariant(props.node.props?.variant)
  };
}

function navChrome(): { items: string[]; active: number } | null {
  if (props.node.type !== 'nav') return null;
  const items = readStringList(props.node.props?.items, ['首页', '产品', '关于']);
  return {
    items,
    active: readListActive(props.node.props?.active, items.length)
  };
}

function setListActive(index: number, event: Event) {
  event.stopPropagation();
  event.preventDefault();
  if (props.node.type !== 'tabs' && props.node.type !== 'nav') return;
  const fallback = props.node.type === 'nav' ? ['首页', '产品', '关于'] : ['页签一', '页签二', '页签三'];
  const items = readStringList(props.node.props?.items, fallback);
  documentStore.setNodeProps([props.node.id], { active: readListActive(index, items.length) });
}
</script>

<template>
  <ESDrager
    ref="rootRef"
    :left="node.left"
    :top="node.top"
    :width="node.width"
    :height="node.height"
    :angle="node.rotate"
    :scale-ratio="zoom"
    :snap="false"
    :markline="false"
    :border="false"
    :snap-threshold="SNAP_THRESHOLD_SCREEN / zoom"
    :boundary="true"
    :disabled="
      node.locked ||
      pathEditing ||
      editingText ||
      editingCell !== null ||
      draftColWidths !== null ||
      isVirtualInstanceChildId(node.id)
    "
    :selected="selected"
    :min-width="8"
    :min-height="8"
    class="studio-node"
    :class="[{ 'is-selected': selected, 'is-locked': node.locked, 'is-marquee-hit': marqueeHit }, nodeChrome()]"
    :style="nodeRootStyle()"
    :data-node-id="node.id"
    :data-revision="revision"
    draggable="true"
    @dragstart.prevent
    @drag-start="onDragStart"
    @drag="onDrag"
    @drag-end="onDragEnd"
    @resize-start="onResizeStart"
    @resize="onResize"
    @resize-end="onResizeEnd"
    @rotate-end="onTransformEnd"
    @pointerdown="onPointerDown"
    @dblclick="onDblClick"
  >
    <div v-if="modalMaskStyle()" class="studio-node__modal-mask" :style="modalMaskStyle()!" />
    <div
      class="studio-node__body"
      :class="{ 'is-shape': isPathNode() || node.type === 'vector' }"
      :style="visualStyle()"
    >
      <!-- 画笔/连线是矢量对象，不能按色块渲染：pen 画折线，connector 画带箭头的线段 -->
      <svg
        v-if="node.type === 'pen'"
        class="studio-node__vector"
        :viewBox="`0 0 ${node.width} ${node.height}`"
        preserveAspectRatio="none"
      >
        <polyline
          :points="penPointsAttr()"
          fill="none"
          :stroke="vectorStroke()"
          :stroke-width="vectorStrokeWidth()"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
      </svg>
      <svg
        v-else-if="node.type === 'connector'"
        class="studio-node__vector"
        :viewBox="`0 0 ${node.width} ${node.height}`"
        preserveAspectRatio="none"
      >
        <path
          :d="connectorPathD()"
          fill="none"
          :stroke="vectorStroke()"
          :stroke-width="vectorStrokeWidth()"
          :stroke-dasharray="connectorDashArray()"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        <path v-if="connectorStartArrow()" :d="connectorStartArrow()" :fill="vectorStroke()" />
        <path v-if="connectorEndArrow()" :d="connectorEndArrow()" :fill="vectorStroke()" />
      </svg>
      <svg v-else-if="node.type === 'line'" class="studio-node__vector" :viewBox="`0 0 ${node.width} ${node.height}`">
        <line
          :x1="lineFigure().x1"
          :y1="lineFigure().y1"
          :x2="lineFigure().x2"
          :y2="lineFigure().y2"
          fill="none"
          :stroke="vectorStroke()"
          :stroke-width="vectorStrokeWidth()"
          :stroke-dasharray="lineFigure().dash || undefined"
          stroke-linecap="round"
        />
        <polygon v-if="lineFigure().start" :points="lineFigure().start" :fill="vectorStroke()" />
        <polygon v-if="lineFigure().end" :points="lineFigure().end" :fill="vectorStroke()" />
      </svg>
      <div
        v-else-if="node.type === 'divider'"
        class="studio-node__divider"
        :class="{ 'is-vertical': dividerVertical() }"
      >
        <i :style="dividerLineStyle()" />
        <span v-if="dividerText()" class="studio-node__divider-text">{{ dividerText() }}</span>
        <i v-if="dividerText()" :style="dividerLineStyle()" />
      </div>
      <div v-else-if="node.type === 'progress'" class="studio-node__progress">
        <div
          class="studio-node__progress-track"
          :style="{
            background: trackFill(),
            borderRadius: typeof node.radius === 'number' ? `${node.radius}px` : '5px'
          }"
        >
          <i
            class="studio-node__progress-bar"
            :style="{
              width: `${progressView().value}%`,
              background: progressView().color,
              borderRadius: typeof node.radius === 'number' ? `${node.radius}px` : '5px'
            }"
          />
        </div>
        <span v-if="progressView().showInfo" class="studio-node__progress-info">{{ progressView().value }}%</span>
      </div>
      <div
        v-else-if="node.type === 'switch'"
        class="studio-node__switch"
        :class="{ 'is-on': switchOn() }"
        :style="switchBoxStyle()"
      >
        <i class="studio-node__switch-knob" />
      </div>
      <div
        v-else-if="node.type === 'image'"
        class="studio-node__media"
        :class="{ 'is-carousel': imageIsCarousel() }"
        :style="{ borderRadius: mediaRadius(), background: trackFill() }"
        @pointerenter="onCarouselEnter"
        @pointerleave="onCarouselLeave"
      >
        <img
          v-if="mediaSrc() && !mediaBroken"
          class="studio-node__media-img"
          :src="mediaSrc()"
          :style="{ objectFit: mediaFit() }"
          alt=""
          draggable="false"
          @error="onMediaError"
        />
        <div v-else class="studio-node__media-ph">
          <span class="studio-node__media-ph-icon i-lucide-image" />
          <span>图片</span>
        </div>
        <button
          v-if="imageShowArrows()"
          type="button"
          class="studio-node__carousel-arrow is-prev"
          aria-label="上一张"
          @pointerdown.stop="stepCarousel(-1, $event)"
        >
          ‹
        </button>
        <button
          v-if="imageShowArrows()"
          type="button"
          class="studio-node__carousel-arrow is-next"
          aria-label="下一张"
          @pointerdown.stop="stepCarousel(1, $event)"
        >
          ›
        </button>
        <div v-if="imageShowDots()" class="studio-node__carousel-dots">
          <button
            v-for="(_, index) in imageSourcesList()"
            :key="index"
            type="button"
            class="studio-node__carousel-dot"
            :class="{ 'is-active': index === carouselIndex }"
            :aria-label="`第 ${index + 1} 张`"
            @pointerdown.stop="goCarousel(index, $event)"
          />
        </div>
      </div>
      <div v-else-if="node.type === 'avatar'" class="studio-node__avatar" :style="{ background: trackFill() }">
        <img
          v-if="mediaSrc() && !mediaBroken"
          class="studio-node__avatar-img"
          :src="mediaSrc()"
          alt=""
          draggable="false"
          @error="onMediaError"
        />
        <span v-else class="studio-node__avatar-text">{{ readAvatarText(node.props?.text) }}</span>
        <i v-if="avatarStatusStyle()" class="studio-node__avatar-dot" :style="avatarStatusStyle()!" />
      </div>
      <div
        v-else-if="node.type === 'icon'"
        class="studio-node__glyph"
        :style="{ color: node.style?.color ?? '#111827' }"
      >
        <span v-if="iconView().known" :class="iconView().className" class="studio-node__glyph-icon" />
        <span v-else class="studio-node__glyph-unknown">?</span>
      </div>
      <div v-else-if="isCheckControl()" class="studio-node__check" :style="{ opacity: formDisabled() ? '0.45' : '1' }">
        <span
          class="studio-node__check-mark"
          :class="{
            'is-radio': node.type === 'radio',
            'is-on': checkHalf() || checkChecked(),
            'is-half': checkHalf()
          }"
        />
        <span class="studio-node__check-label">{{ textContent() }}</span>
      </div>
      <div
        v-else-if="node.type === 'input' || node.type === 'textarea' || node.type === 'select'"
        class="studio-node__form"
        :class="{ 'is-textarea': node.type === 'textarea' }"
      >
        <span v-if="formLabel()" class="studio-node__form-label">{{ formLabel() }}</span>
        <div
          class="studio-node__form-control"
          :class="{ 'is-textarea': node.type === 'textarea', 'is-select': node.type === 'select' }"
          :style="formControlStyle()"
        >
          <span class="studio-node__form-value" :class="{ 'is-placeholder': formFieldText().placeholder }">
            {{ formFieldText().text }}
          </span>
          <span
            v-if="formCounter()"
            class="studio-node__form-counter"
            :class="{ 'is-over': formCounterOver(), 'is-corner': node.type === 'textarea' }"
          >
            {{ formCounter() }}
          </span>
          <span v-if="node.type === 'select'" class="studio-node__form-arrow" />
        </div>
      </div>
      <!-- 转曲后的矢量路径（M9） -->
      <svg
        v-else-if="vectorPathD()"
        class="studio-node__vector studio-node__shape"
        :viewBox="`0 0 ${node.width} ${node.height}`"
        preserveAspectRatio="none"
        :style="{ fill: shapeFill(), ...shapeStrokeStyle() }"
      >
        <path :d="vectorPathD()" :fill-rule="vectorFillRule()" />
      </svg>
      <!-- 白板参数化形状：椭圆/三角/菱形/星形/云朵等 14 种，path 见 core/shapePath.ts -->
      <svg
        v-else-if="shapeD()"
        class="studio-node__vector studio-node__shape"
        :viewBox="`0 0 ${node.width} ${node.height}`"
        preserveAspectRatio="none"
        :style="{ fill: shapeFill(), ...shapeStrokeStyle() }"
      >
        <path :d="shapeD()" />
      </svg>
      <!--
        禁止在整表上 pointerdown.stop：否则点格选不中节点，
        Delete / 右栏 TablePanel / 加删行列都会像「坏了」。
        仅单元格 input 编辑时 stop，避免拖拽抢走光标。
        20260919-chenweihua
      -->
      <i v-else-if="badgeIsDot()" class="studio-node__badge-dot" :style="badgeDotStyle()" />
      <div v-else-if="tagView()" class="studio-node__tags" :class="`is-${tagView()!.mode}`" :style="tagView()!.style">
        <span
          v-for="(item, index) in tagView()!.items"
          :key="index"
          class="studio-node__tag-chip"
          :class="{ 'is-active': tagView()!.mode !== 'normal' && index === tagView()!.active }"
        >
          <span class="studio-node__tag-label">{{ item.text }}</span>
          <span v-if="item.closable" class="studio-node__tag-x i-lucide-x" aria-hidden="true" />
        </span>
      </div>
      <div v-else-if="modalChrome()" class="studio-node__modal">
        <div class="studio-node__modal-bar">
          <span class="studio-node__modal-title">{{ modalChrome()!.title }}</span>
          <span v-if="modalChrome()!.showClose" class="studio-node__modal-x" aria-hidden="true">×</span>
        </div>
        <div class="studio-node__modal-body" />
      </div>
      <div v-else-if="cardChrome()" class="studio-node__card">
        <div v-if="cardChrome()!.showHead" class="studio-node__card-head">
          <span class="studio-node__card-title">{{ cardChrome()!.title }}</span>
          <span v-if="cardChrome()!.extra" class="studio-node__card-extra">{{ cardChrome()!.extra }}</span>
        </div>
        <p v-if="cardChrome()!.desc" class="studio-node__card-desc">{{ cardChrome()!.desc }}</p>
      </div>
      <div v-else-if="tabsChrome()" class="studio-node__tabs" :class="`is-${tabsChrome()!.variant}`">
        <button
          v-for="(item, index) in tabsChrome()!.items"
          :key="index"
          type="button"
          class="studio-node__tabs-item"
          :class="{ 'is-active': index === tabsChrome()!.active }"
          @pointerdown.stop="setListActive(index, $event)"
        >
          {{ item }}
        </button>
      </div>
      <div v-else-if="navChrome()" class="studio-node__nav">
        <button
          v-for="(item, index) in navChrome()!.items"
          :key="index"
          type="button"
          class="studio-node__nav-item"
          :class="{ 'is-active': index === navChrome()!.active }"
          @pointerdown.stop="setListActive(index, $event)"
        >
          {{ item }}
        </button>
      </div>
      <div v-else-if="node.type === 'table'" class="studio-node__table-wrap">
        <table class="studio-node__table" :style="textEditStyle()">
          <colgroup>
            <col v-for="(w, ci) in tableColWidths()" :key="ci" :style="{ width: `${w * 100}%` }" />
          </colgroup>
          <tbody>
            <tr v-for="(row, ri) in tableGrid()" :key="ri" :class="{ 'is-header': tableHeaderOn() && ri === 0 }">
              <template v-for="(cell, ci) in row" :key="ci">
                <td
                  v-if="tableTdBind(ri, ci)"
                  class="studio-node__td"
                  v-bind="tableTdBind(ri, ci)!"
                  @dblclick.stop="startCellEdit(ri, ci)"
                >
                  <input
                    v-if="editingCell && editingCell.row === ri && editingCell.col === ci"
                    ref="cellInputRef"
                    class="studio-node__cell-input"
                    :value="cellDraft"
                    spellcheck="false"
                    @input="onCellInput"
                    @keydown.esc="cancelCellEdit"
                    @keydown.enter.prevent="commitCellEdit"
                    @blur="commitCellEdit"
                    @pointerdown.stop
                  />
                  <span v-else class="studio-node__cell-text">{{ cell }}</span>
                </td>
              </template>
            </tr>
          </tbody>
        </table>
        <!-- 选中时列缝可拖；stop 防止 es-drager 抢走。20260921-chenweihua -->
        <i
          v-for="border in tableColBorders()"
          v-show="selected && !node.locked"
          :key="border"
          class="studio-node__col-handle"
          :style="{ left: colHandleLeft(border) }"
          @pointerdown.stop="onColResizeDown(border, $event)"
        />
      </div>
      <span
        v-if="
          (textContent() || buttonIsLoading() || buttonIconClass()) &&
          !editingText &&
          !isCheckControl() &&
          !badgeIsDot() &&
          !badgeHidden() &&
          node.type !== 'tag'
        "
        class="studio-node__text"
        :class="[textSpanClass(), { 'is-row': node.type === 'button' }]"
        :style="{ textAlign: node.style?.textAlign ?? 'center' }"
      >
        <i v-if="buttonIsLoading()" class="studio-node__btn-spin" aria-hidden="true" />
        <span v-else-if="buttonIconClass()" :class="buttonIconClass()" class="studio-node__btn-icon" />
        <template v-if="textContent() && textOverflowMode() === 'middle'">
          <span class="studio-node__text-start">{{ textHalves().start }}</span>
          <span class="studio-node__text-end">{{ textHalves().end }}</span>
        </template>
        <template v-else-if="textContent() && paraBlocks().length > 1">
          <span v-for="(block, index) in paraBlocks()" :key="index" class="studio-node__para" :style="paraStyle(index)">
            {{ block }}
          </span>
        </template>
        <template v-else-if="textContent()">{{ textContent() }}</template>
      </span>
      <!-- 双击编辑：textarea 覆盖层居中铺满，透明底继承文本样式；blur 提交、Esc 取消 -->
      <textarea
        v-if="editingText"
        ref="textAreaRef"
        class="studio-node__editor"
        :style="textEditStyle()"
        :value="textDraft"
        rows="1"
        spellcheck="false"
        @input="onEditInput"
        @compositionstart="onCompositionStart"
        @compositionend="onCompositionEnd"
        @keydown.esc="cancelEditing"
        @keydown.ctrl.enter.prevent="commitByChord"
        @keydown.meta.enter.prevent="commitByChord"
        @blur="commitEditing"
        @pointerdown.stop
        @dblclick.stop
      />
      <i v-if="scrollShowsBar()" class="studio-node__scroll-bar" aria-hidden="true" />
    </div>
  </ESDrager>
</template>
