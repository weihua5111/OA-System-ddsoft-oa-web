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

import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import { ESDrager } from 'es-drager';
import 'es-drager/lib/style.css';
import { SNAP_THRESHOLD_SCREEN } from '../../core/constants';
import { canConvertToVector } from '../../core/geom';
import { subPathsToD } from '../../core/geom/pathSvg';
import { nodeVisualStyle, paintToCss } from '../../core/paint';
import { isShapePathType, shapePathD } from '../../core/shapePath';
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
function visualStyle(): Record<string, string> {
  const style = nodeVisualStyle(props.node);
  // shape* 与转曲后的 vector：外观走 SVG fill/stroke，清掉矩形 CSS 底
  if (!isShape() && props.node.type !== 'vector') return style;
  style.background = 'transparent';
  delete style.borderWidth;
  delete style.borderStyle;
  delete style.borderColor;
  return style;
}

/** 节点文案。与 visualStyle 同理写成普通函数，保证改 props.text 后立即反映 */
function textContent(): string {
  // 白板参数化形状也允许携带文本（miro 的 shape 均支持文字），
  // 文本渲染在形状路径之上、居中显示
  const textual = TEXTUAL_TYPES.has(props.node.type) || isShape();
  if (!textual) return '';
  const value = props.node.props?.text ?? props.node.props?.placeholder ?? props.node.props?.title;
  return typeof value === 'string' ? value : '';
}

// ============================================================
// 双击内联编辑文本
// ============================================================

const documentStore = useDocumentStore();
/** 编辑中：显示居中 textarea 覆盖层，blur 提交、Esc 取消（blur 与 Esc 竞态见 cancelEditing） */
const editingText = ref(false);
const textDraft = ref('');
/** 按 Esc 后 textarea 随之失焦，blur 处理器要用这个标志区分「取消」与「正常失焦提交」 */
let cancelledByEsc = false;
const textAreaRef = ref<HTMLTextAreaElement | null>(null);

/** 哪些类型允许双击输入文字：文本类组件 + 白板参数化形状（miro 的形状都带文字） */
function canEditText(): boolean {
  if (props.node.locked) return false;
  return TEXTUAL_TYPES.has(props.node.type) || isShape();
}

function onDblClick() {
  if (props.node.type === 'vector' && !props.node.locked) {
    emit('enterPathEdit', props.node.id);
    return;
  }
  // 文本类 / 白板形状：内联改字优先
  if (canEditText()) {
    textDraft.value = textContent();
    editingText.value = true;
    cancelledByEsc = false;
    void nextTick(() => {
      const el = textAreaRef.value;
      if (el) {
        el.focus();
        el.select();
      }
    });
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

/** 失焦提交：有变化才写 store（值没动不触发 markStruct，白省一次全量版本号推进） */
function commitEditing() {
  if (cancelledByEsc) {
    cancelledByEsc = false;
    return;
  }
  const value = textDraft.value;
  if (value !== textContent()) {
    documentStore.setNodeProps([props.node.id], { text: value });
  }
  editingText.value = false;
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
    textAlign: s.textAlign ?? 'left',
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
  if (!isShape()) return null;
  return shapePathD(props.node.type, props.node.width, props.node.height);
}

/**
 * 形状填充色。
 * 直接复用 paintToCss：它输出的颜色 / 渐变字符串对 SVG 的 fill 属性同样有效
 * （fill 接受 CSS 颜色与渐变函数）。none 类型返回 transparent，与节点外观一致。
 */
function shapeFill(): string {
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
  const result: Record<string, string> = {
    stroke: stroke.color ?? '#1e1e1e',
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

/**
 * 连线箭头：在终点处按线段方向画一个小实心三角。
 * 轨迹太短（< 8px）时不画箭头，避免箭头比线还长。
 */
function arrowPath(): string {
  const { from, to } = connAnchor();
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 8) return '';
  const ux = dx / length;
  const uy = dy / length;
  const size = 8;
  const baseX = to.x - ux * size;
  const baseY = to.y - uy * size;
  const px = -uy * (size / 2);
  const py = ux * (size / 2);
  return `M${to.x} ${to.y} L${baseX + px} ${baseY + py} L${baseX - px} ${baseY - py} Z`;
}

/**
 * 变换结束：把几何提交上去。
 * 三个事件都传同一份 DragData，因此共用一个处理器 ——
 * 分开写三个函数只会让「忘了提交 angle」这类疏漏更容易发生。
 */
function onTransformEnd(data: { left: number; top: number; width: number; height: number; angle: number }) {
  emit('transformEnd', props.node, data);
}

function onPointerDown(event: PointerEvent) {
  emit('select', props.node.id, event.shiftKey);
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
    :disabled="node.locked || pathEditing"
    :selected="selected"
    :min-width="8"
    :min-height="8"
    class="studio-node"
    :class="[{ 'is-selected': selected, 'is-locked': node.locked, 'is-marquee-hit': marqueeHit }]"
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
    <div class="studio-node__body" :class="{ 'is-shape': isShape() || node.type === 'vector' }" :style="visualStyle()">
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
        <line
          :x1="connAnchor().from.x"
          :y1="connAnchor().from.y"
          :x2="connAnchor().to.x"
          :y2="connAnchor().to.y"
          :stroke="vectorStroke()"
          :stroke-width="vectorStrokeWidth()"
        />
        <path v-if="arrowPath()" :d="arrowPath()" :fill="vectorStroke()" />
      </svg>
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
      <span
        v-if="textContent()"
        class="studio-node__text"
        :class="{ 'is-hug-wrap': node.sizeH === 'hug' || node.sizeV === 'hug' }"
      >
        {{ textContent() }}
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
        @keydown.esc="cancelEditing"
        @blur="commitEditing"
        @pointerdown.stop
        @dblclick.stop
      />
    </div>
  </ESDrager>
</template>
