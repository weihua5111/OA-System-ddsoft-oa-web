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

import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import { ESDrager } from 'es-drager';
import 'es-drager/lib/style.css';
import { SNAP_THRESHOLD_SCREEN } from '../../core/constants';
import { nodeVisualStyle } from '../../core/paint';
import type { DragPayload } from '../../composables/useBatchDrag';
import type { ComponentSchema } from '../../types/schema';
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
 */
function visualStyle(): Record<string, string> {
  return nodeVisualStyle(props.node);
}

/** 节点文案。与 visualStyle 同理写成普通函数，保证改 props.text 后立即反映 */
function textContent(): string {
  if (!TEXTUAL_TYPES.has(props.node.type)) return '';
  const value = props.node.props?.text ?? props.node.props?.placeholder ?? props.node.props?.title;
  return typeof value === 'string' ? value : '';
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
    :snap-threshold="SNAP_THRESHOLD_SCREEN / zoom"
    :boundary="true"
    :disabled="node.locked"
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
  >
    <div class="studio-node__body" :style="visualStyle()">
      <span v-if="textContent()" class="studio-node__text">{{ textContent() }}</span>
    </div>
  </ESDrager>
</template>
