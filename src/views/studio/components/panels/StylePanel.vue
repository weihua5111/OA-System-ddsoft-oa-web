<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 对象外观面板：填充 / 描边 / 圆角 / 阴影 / 透明度 / 混合模式（用户需求第 4 条）。
 *
 * 依赖：stores/document.ts、stores/selection.ts、core/paint.ts、components/commons/*
 * 被依赖：components/PanelRight.vue
 * 约束：
 *   1. 面板直接读 store（理由见 BackgroundPanel 的文件头约束 1）。
 *   2. **多选时以第一个选中对象的取值回显，修改则应用到全部选中对象**。
 *      Figma 的多选会显示「混合值」占位符，那需要为每个字段引入三态；
 *      本项目先取前者，但要保证写操作始终作用于整批 —— 否则「看着改了但只改了一个」。
 *   3. 写入一律走 `setNodeStyle` / `setNodeField` 的合并语义：
 *      覆盖式写入会在只改填充色时把描边、阴影一起清空。
 *   4. 填充为「无」时不写 `type:'none'` 而是**不设 fill**：
 *      两种写法渲染结果相同，但后者让数据结构更干净（缺省即无）。
 */

import { computed, ref } from 'vue';
import type { ComponentStyle, Paint, StrokeStyle } from '../../types/paint';
import { useDocumentStore, useSelectionStore } from '../../stores';
import ColorPicker from '../commons/ColorPicker.vue';
import GradientEditor from '../commons/GradientEditor.vue';

defineOptions({ name: 'StudioStylePanel' });

const document = useDocumentStore();
const selection = useSelectionStore();

/** 填充类型直接取数据模型的联合，避免这里维护一份会与 `Paint` 漂移的副本 */
type FillType = Paint['type'];
type ImageFill = Extract<Paint, { type: 'image' }>;

const FILL_TYPES: { value: FillType; label: string }[] = [
  { value: 'none', label: '无' },
  { value: 'solid', label: '纯色' },
  { value: 'linear', label: '线性' },
  { value: 'radial', label: '径向' },
  { value: 'image', label: '图片' }
];

/** 图片填充的铺放方式 */
const FIT_OPTIONS: { value: ImageFill['fit']; label: string }[] = [
  { value: 'fill', label: '拉伸' },
  { value: 'contain', label: '完整显示' },
  { value: 'cover', label: '裁剪填满' },
  { value: 'tile', label: '平铺' },
  { value: 'none', label: '原始尺寸' }
];

/** 混合模式取 CSS 全量中常用的这一段，足够覆盖设计稿的绝大多数场景 */
const BLEND_MODES: { value: string; label: string }[] = [
  { value: 'normal', label: '正常' },
  { value: 'multiply', label: '正片叠底' },
  { value: 'screen', label: '滤色' },
  { value: 'overlay', label: '叠加' },
  { value: 'darken', label: '变暗' },
  { value: 'lighten', label: '变亮' },
  { value: 'color-dodge', label: '颜色减淡' },
  { value: 'color-burn', label: '颜色加深' },
  { value: 'difference', label: '差值' },
  { value: 'exclusion', label: '排除' },
  { value: 'hue', label: '色相' },
  { value: 'saturation', label: '饱和度' },
  { value: 'color', label: '颜色' },
  { value: 'luminosity', label: '明度' }
];

/** 新建渐变填充的默认色标 */
const DEFAULT_STOPS = [
  { pos: 0, color: '#ffffff' },
  { pos: 1, color: '#0d99ff' }
];

/**
 * 拷一层 `style` 里的复合字段。
 *
 * 只换 `style` 的引用不够：`fill` / `stroke` / `shadow` 仍指向原对象，
 * 下游 `computed(() => style.fill)` 拿到的还是同一个引用，同样会被 Vue 的
 * `hasChanged` 判定成「没变」而掐断传播。
 */
function copyStyle(style: ComponentStyle | undefined): ComponentStyle {
  if (!style) return {};
  return {
    ...style,
    fill: style.fill ? { ...style.fill } : style.fill,
    stroke: style.stroke ? { ...style.stroke } : style.stroke,
    shadow: style.shadow ? style.shadow.map(layer => ({ ...layer })) : style.shadow
  };
}

/**
 * 选中对象的外观快照，**面板所有回显都从它派生**。
 *
 * 为什么不写成 `nodes -> base -> fill` 那样一层层往下取：节点是**就地改写**的
 * （见 stores/document.ts：为了 DOM 模式的性能，节点保持普通对象，写入时改字段
 * 再 `markStruct()` 换掉 doc 的浅拷贝）。中间层一旦把节点对象原样透出去，
 * Vue 的 `hasChanged` 会判定「值没变」而不把变更往下传 —— 表现是
 * **画布改了、面板不动**：点「无描边」画布立刻出现边框，面板却仍写着「无描边」、
 * 「虚线」按钮一直禁用（M6 浏览器实测抓到的就是这个）。
 *
 * 解法是让这条链上**每一层都产出新对象**：`orderedComponents` 在 `markStruct()`
 * 之后本来就是新数组，这里再把 `style` 及其复合字段浅拷一层即可。
 * 面板一次最多读十几个节点的几个字段，这点拷贝成本可以忽略。
 */
const view = computed(() => {
  const selected = document.orderedComponents.filter(node => selection.isSelected(node.id));
  const first = selected[0];
  const style = copyStyle(first?.style);
  return {
    ids: selected.map(node => node.id),
    count: selected.length,
    fill: style.fill,
    stroke: style.stroke,
    shadow: style.shadow,
    radius: first?.radius,
    opacity: first?.opacity ?? 1,
    blendMode: style.blendMode ?? 'normal',
    // 几何属性
    left: first?.left ?? 0,
    top: first?.top ?? 0,
    width: first?.width ?? 0,
    height: first?.height ?? 0,
    rotate: first?.rotate ?? 0
  };
});

const ids = computed(() => view.value.ids);

/** 第一个选中对象的类型，用于判断是否为文本 */
const firstType = computed(() => {
  const first = document.orderedComponents.find(node => selection.isSelected(node.id));
  return first?.type ?? '';
});
const isText = computed(() => firstType.value === 'text');

/** 文本内容（双击编辑写入的同一字段 props.text，面板这里也编辑） */
const nodeText = computed(() => {
  const first = document.orderedComponents.find(node => selection.isSelected(node.id));
  const text = first?.props?.text ?? first?.props?.placeholder ?? first?.props?.title;
  return typeof text === 'string' ? text : '';
});

function onNodeText(event: Event) {
  if (ids.value.length === 0) return;
  document.setNodeProps(ids.value, { text: (event.target as HTMLTextAreaElement).value });
}

// ============================================================
// 圆角：统一 / 独立四向模式
// ============================================================

const radiusLinked = ref(true);

const radiusAll = computed(() => {
  const r = view.value.radius;
  if (r === undefined) return 0;
  return Array.isArray(r) ? r[0] : r;
});

const radiusArray = computed<[number, number, number, number]>(() => {
  const r = view.value.radius;
  if (Array.isArray(r)) return r;
  const v = r ?? 0;
  return [v, v, v, v];
});

function onRadiusAll(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value < 0 || ids.value.length === 0) return;
  document.setNodeField(ids.value, { radius: value });
}

function onRadiusCorner(index: number, event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value < 0 || ids.value.length === 0) return;
  const arr = [...radiusArray.value];
  arr[index] = value;
  document.setNodeField(ids.value, { radius: arr as [number, number, number, number] });
}

// ============================================================
// 文本属性（仅 text 类型显示）
// ============================================================

const textStyle = computed(() => {
  const first = document.orderedComponents.find(node => selection.isSelected(node.id));
  return first?.style ?? {};
});

function patchTextStyle(patch: Partial<ComponentStyle>) {
  if (ids.value.length === 0) return;
  document.setNodeStyle(ids.value, patch);
}

function onTextColor(color: string) {
  patchTextStyle({ color });
}

function onTextFontSize(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value <= 0) return;
  patchTextStyle({ fontSize: value });
}

function onTextLineHeight(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  patchTextStyle({ lineHeight: value });
}

function onTextLetterSpacing(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  patchTextStyle({ letterSpacing: value });
}

function toggleTextWeight() {
  const current = textStyle.value.fontWeight ?? 400;
  patchTextStyle({ fontWeight: current >= 600 ? 400 : 700 });
}

function toggleTextItalic() {
  const current = textStyle.value.fontStyle ?? 'normal';
  patchTextStyle({ fontStyle: current === 'italic' ? 'normal' : 'italic' });
}

function toggleTextUnderline() {
  const current = textStyle.value.textDecoration ?? 'none';
  const next = current === 'underline' ? 'none' : 'underline';
  patchTextStyle({ textDecoration: next });
}

function toggleTextStrikethrough() {
  const current = textStyle.value.textDecoration ?? 'none';
  const next = current === 'line-through' ? 'none' : 'line-through';
  patchTextStyle({ textDecoration: next });
}

function setTextAlign(align: 'left' | 'center' | 'right' | 'justify') {
  patchTextStyle({ textAlign: align });
}

function setVAlign(vAlign: 'top' | 'middle' | 'bottom') {
  patchTextStyle({ vAlign });
}

// ============================================================
// 填充
// ============================================================

const fill = computed<Paint | undefined>(() => view.value.fill);
const fillType = computed<FillType>(() => fill.value?.type ?? 'none');

/**
 * 分类别取出渐变 / 图片填充。
 *
 * 不靠模板里的 `v-if="fillType === 'linear' && fill"` 做窄化：判别式在
 * `fillType` 上成立，TS 并不会因此认为 `fill` 是线性渐变，
 * 于是 `fill.stops` 报“属性不存在”。分成三个 computed 后，每个分支的类型都是确定的。
 */
const linearFill = computed(() => (fill.value?.type === 'linear' ? fill.value : null));
const radialFill = computed(() => (fill.value?.type === 'radial' ? fill.value : null));
const imageFill = computed(() => (fill.value?.type === 'image' ? fill.value : null));

function patchStyle(patch: Partial<ComponentStyle>) {
  if (ids.value.length === 0) return;
  document.setNodeStyle(ids.value, patch);
}

/** 填充类型切换。纯色与渐变之间的色标/颜色能沿用就沿用 */
function switchFillType(type: FillType) {
  if (type === fillType.value) return;
  if (type === 'none') {
    patchStyle({ fill: { type: 'none' } });
    return;
  }
  if (type === 'solid') {
    const stops = fill.value?.type === 'linear' || fill.value?.type === 'radial' ? fill.value.stops : undefined;
    patchStyle({ fill: { type: 'solid', color: stops?.[0]?.color ?? '#ffffff', opacity: 1 } });
    return;
  }
  if (type === 'image') {
    const url = fill.value?.type === 'image' ? fill.value.url : '';
    patchStyle({ fill: { type: 'image', url, fit: 'cover', opacity: 1 } });
    return;
  }
  const stops = fill.value?.type === 'linear' || fill.value?.type === 'radial' ? fill.value.stops : DEFAULT_STOPS;
  if (type === 'radial') patchStyle({ fill: { type: 'radial', stops } });
  else patchStyle({ fill: { type: 'linear', angle: 90, stops } });
}

const solidColor = computed(() => (fill.value?.type === 'solid' ? fill.value.color : '#ffffff'));
const solidOpacity = computed(() => (fill.value?.type === 'solid' ? (fill.value.opacity ?? 1) : 1));

function onSolidColor(color: string) {
  patchStyle({ fill: { type: 'solid', color, opacity: solidOpacity.value } });
}

function onSolidOpacity(value: number) {
  patchStyle({ fill: { type: 'solid', color: solidColor.value, opacity: value } });
}

function onAngle(value: number) {
  if (fill.value?.type !== 'linear') return;
  patchStyle({ fill: { ...fill.value, angle: value } });
}

function onStops(stops: Extract<Paint, { type: 'linear' | 'radial' }>['stops']) {
  if (fill.value?.type !== 'linear' && fill.value?.type !== 'radial') return;
  patchStyle({ fill: { ...fill.value, stops } });
}

function onFillUrl(event: Event) {
  const current = imageFill.value;
  if (!current) return;
  patchStyle({ fill: { ...current, url: (event.target as HTMLInputElement).value.trim() } });
}

function onFillFit(event: Event) {
  const current = imageFill.value;
  if (!current) return;
  const value = (event.target as HTMLSelectElement).value;
  const fit = FIT_OPTIONS.find(option => option.value === value);
  if (fit) patchStyle({ fill: { ...current, fit: fit.value } });
}

function onFillOpacity(event: Event) {
  const current = imageFill.value;
  if (!current) return;
  const value = Number((event.target as HTMLInputElement).value) / 100;
  if (!Number.isFinite(value)) return;
  patchStyle({ fill: { ...current, opacity: Math.min(1, Math.max(0, value)) } });
}

// ============================================================
// 描边
// ============================================================

const stroke = computed<StrokeStyle | undefined>(() => view.value.stroke);
const strokeOn = computed(() => (stroke.value?.width ?? 0) > 0);

function toggleStroke(on: boolean) {
  // 关闭时保留颜色只把宽度归零：再次打开能回到原来的颜色，不必重新调
  patchStyle({ stroke: { color: stroke.value?.color ?? '#d9d9d9', width: on ? stroke.value?.width || 1 : 0 } });
}

function patchStroke(patch: Partial<StrokeStyle>) {
  const current = stroke.value ?? { color: '#d9d9d9', width: 1 };
  patchStyle({ stroke: { ...current, ...patch } });
}

function onStrokeWidth(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value < 0) return;
  patchStroke({ width: value });
}

// ============================================================
// 圆角 / 透明度 / 阴影 / 混合模式
// ============================================================

/**
 * 圆角回显。
 * 四角不一致时（数组）取左上角显示 —— 本轮 UI 只提供统一圆角，
 * 分角编辑放到 M7 的布局面板，那里才有位置摆四个输入框。
 */
const radiusValue = computed(() => {
  const radius = view.value.radius;
  if (radius === undefined) return 0;
  return Array.isArray(radius) ? radius[0] : radius;
});

function onRadius(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value < 0) return;
  if (ids.value.length === 0) return;
  document.setNodeField(ids.value, { radius: value });
}

const opacityPercent = computed(() => Math.round(view.value.opacity * 100));

function onOpacity(event: Event) {
  const value = Number((event.target as HTMLInputElement).value) / 100;
  if (!Number.isFinite(value) || ids.value.length === 0) return;
  document.setNodeField(ids.value, { opacity: Math.min(1, Math.max(0, value)) });
}

const shadow = computed(() => view.value.shadow?.[0]);
const shadowOn = computed(() => (view.value.shadow?.length ?? 0) > 0);

function toggleShadow(on: boolean) {
  // 模型支持多层阴影，本轮 UI 只编辑第一层 —— 关闭时清空整组，
  // 打开时给一套柔和默认值（偏移 2px + 8px 模糊，与 Figma 的默认阴影接近）
  patchStyle({ shadow: on ? [{ x: 0, y: 2, blur: 8, spread: 0, color: 'rgba(0, 0, 0, 0.16)' }] : [] });
}

function patchShadowField(field: 'x' | 'y' | 'blur' | 'spread', event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  const current = shadow.value;
  if (!Number.isFinite(value) || !current) return;
  // 模糊与扩散不能为负：负值在 CSS 里会被忽略，界面却显示成了已生效
  const safe = field === 'blur' || field === 'spread' ? Math.max(0, value) : value;
  patchStyle({ shadow: [{ ...current, [field]: safe }] });
}

function onShadowColor(color: string) {
  const current = shadow.value;
  if (!current) return;
  patchStyle({ shadow: [{ ...current, color }] });
}

/**
 * 混合模式写回。
 *
 * 「正常」写空串而不是 `undefined`：store 的 `setNodeStyle` 会剔除值为 undefined 的键
 * （因为 undefined 存不进后端），传 undefined 等于这次修改被静默丢弃 ——
 * 表现是「模式切回正常没反应」。空串在 core/paint.ts 里被当作「不设置」，
 * 因此渲染结果与 true normal 一致。
 */
function onBlendMode(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  patchStyle({ blendMode: value === 'normal' ? '' : value });
}

// ============================================================
// 位置与尺寸（Figma 风格 Position / Layout）
// ============================================================

function onPositionField(field: 'left' | 'top', event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || ids.value.length === 0) return;
  document.setNodeField(ids.value, { [field]: value });
}

function onDimensionField(field: 'width' | 'height', event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value <= 0 || ids.value.length === 0) return;
  document.setNodeField(ids.value, { [field]: value });
}

function onRotate(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || ids.value.length === 0) return;
  document.setNodeField(ids.value, { rotate: value });
}

/** 旋转预设角度 */
function rotateBy(delta: number) {
  if (ids.value.length === 0) return;
  const current = view.value.rotate ?? 0;
  document.setNodeField(ids.value, { rotate: current + delta });
}

/** 水平 / 垂直翻转 */
function flip(axis: 'horizontal' | 'vertical') {
  if (ids.value.length === 0) return;
  const current = view.value.rotate ?? 0;
  document.setNodeField(ids.value, { rotate: axis === 'horizontal' ? -current : current + 180 });
}
</script>

<template>
  <div class="studio-style-panel">
    <p v-if="view.count > 1" class="studio-panel__hint">已选中 {{ view.count }} 个对象，修改将同时应用。</p>

    <!-- ===== 位置 ===== -->
    <h4 class="studio-group__title">位置</h4>
    <div class="studio-prop--duo">
      <div class="studio-field">
        <span class="studio-prop__label">X 轴</span>
        <input
          class="studio-input studio-input--num"
          type="number"
          :value="Math.round(view.left)"
          @input="onPositionField('left', $event)"
        />
      </div>
      <div class="studio-field">
        <span class="studio-prop__label">Y 轴</span>
        <input
          class="studio-input studio-input--num"
          type="number"
          :value="Math.round(view.top)"
          @input="onPositionField('top', $event)"
        />
      </div>
    </div>
    <div class="studio-prop">
      <span class="studio-prop__label">旋转</span>
      <div class="studio-prop__body">
        <input
          class="studio-input studio-input--num"
          type="number"
          step="1"
          :value="Math.round(view.rotate)"
          @input="onRotate"
        />
        <button type="button" class="studio-icon-btn" title="逆时针旋转 90°" @click="rotateBy(-90)">
          <span class="i-lucide-rotate-ccw" />
        </button>
        <button type="button" class="studio-icon-btn" title="顺时针旋转 90°" @click="rotateBy(90)">
          <span class="i-lucide-rotate-cw" />
        </button>
      </div>
    </div>
    <div class="studio-prop">
      <span class="studio-prop__label">翻转</span>
      <div class="studio-prop__body">
        <button type="button" class="studio-icon-btn" title="水平翻转" @click="flip('horizontal')">
          <span class="i-lucide-flip-horizontal" />
        </button>
        <button type="button" class="studio-icon-btn" title="垂直翻转" @click="flip('vertical')">
          <span class="i-lucide-flip-vertical" />
        </button>
      </div>
    </div>

    <!-- ===== 尺寸 ===== -->
    <h4 class="studio-group__title">尺寸</h4>
    <div class="studio-prop--duo">
      <div class="studio-field">
        <span class="studio-prop__label">宽</span>
        <input
          class="studio-input studio-input--num"
          type="number"
          min="1"
          :value="Math.round(view.width)"
          @input="onDimensionField('width', $event)"
        />
      </div>
      <div class="studio-field">
        <span class="studio-prop__label">高</span>
        <input
          class="studio-input studio-input--num"
          type="number"
          min="1"
          :value="Math.round(view.height)"
          @input="onDimensionField('height', $event)"
        />
      </div>
      <button type="button" class="studio-icon-btn studio-field__action" title="锁定宽高比">
        <span class="i-lucide-link" />
      </button>
    </div>

    <!-- ===== 外观（圆角 + 不透明度） ===== -->
    <h4 class="studio-group__title">外观</h4>
    <div class="studio-prop">
      <span class="studio-prop__label">圆角</span>
      <div class="studio-prop__body">
        <button
          type="button"
          class="studio-icon-btn"
          :class="[{ 'is-active': radiusLinked }]"
          title="统一/独立圆角"
          @click="radiusLinked = !radiusLinked"
        >
          <span :class="radiusLinked ? 'i-lucide-link' : 'i-lucide-unlink'" />
        </button>
        <template v-if="radiusLinked">
          <input class="studio-range" type="range" min="0" max="200" :value="radiusAll" @input="onRadiusAll" />
          <input class="studio-input studio-input--num" type="number" min="0" :value="radiusAll" @input="onRadiusAll" />
        </template>
        <template v-else>
          <div class="studio-radius-grid">
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :value="radiusArray[0]"
              title="左上"
              @input="onRadiusCorner(0, $event)"
            />
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :value="radiusArray[1]"
              title="右上"
              @input="onRadiusCorner(1, $event)"
            />
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :value="radiusArray[2]"
              title="右下"
              @input="onRadiusCorner(2, $event)"
            />
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :value="radiusArray[3]"
              title="左下"
              @input="onRadiusCorner(3, $event)"
            />
          </div>
        </template>
      </div>
    </div>
    <div class="studio-prop">
      <span class="studio-prop__label">不透明度</span>
      <div class="studio-prop__body">
        <input class="studio-range" type="range" min="0" max="100" :value="opacityPercent" @input="onOpacity" />
        <input
          class="studio-input studio-input--num"
          type="number"
          min="0"
          max="100"
          :value="opacityPercent"
          @input="onOpacity"
        />
      </div>
    </div>

    <!-- ===== 文本属性（仅文本对象） ===== -->
    <template v-if="isText">
      <h4 class="studio-group__title">文本</h4>
      <div class="studio-prop">
        <span class="studio-prop__label">内容</span>
        <div class="studio-prop__body">
          <textarea
            class="studio-input studio-text-content"
            rows="3"
            :value="nodeText"
            placeholder="双击画布中的组件也可以直接编辑…"
            @input="onNodeText"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">字体</span>
        <div class="studio-prop__body">
          <select
            class="studio-select"
            :value="textStyle.fontFamily ?? 'Inter'"
            @change="patchTextStyle({ fontFamily: ($event.target as HTMLSelectElement).value })"
          >
            <option value="Inter">Inter</option>
            <option value="PingFang SC">苹方（PingFang SC）</option>
            <option value="Microsoft YaHei">微软雅黑（Microsoft YaHei）</option>
            <option value="Arial">Arial</option>
          </select>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">颜色</span>
        <div class="studio-prop__body">
          <ColorPicker label="" :model-value="textStyle.color ?? '#1e1e1e'" @update:model-value="onTextColor" />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">字号</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="1"
            :value="textStyle.fontSize ?? 14"
            @input="onTextFontSize"
          />
        </div>
      </div>
      <div class="studio-btn-row">
        <button
          type="button"
          class="studio-icon-btn"
          :class="[{ 'is-active': (textStyle.fontWeight ?? 400) >= 600 }]"
          title="加粗"
          @click="toggleTextWeight"
        >
          <span class="i-lucide-bold" />
        </button>
        <button
          type="button"
          class="studio-icon-btn"
          :class="[{ 'is-active': textStyle.fontStyle === 'italic' }]"
          title="斜体"
          @click="toggleTextItalic"
        >
          <span class="i-lucide-italic" />
        </button>
        <button
          type="button"
          class="studio-icon-btn"
          :class="[{ 'is-active': textStyle.textDecoration === 'underline' }]"
          title="下划线"
          @click="toggleTextUnderline"
        >
          <span class="i-lucide-underline" />
        </button>
        <button
          type="button"
          class="studio-icon-btn"
          :class="[{ 'is-active': textStyle.textDecoration === 'line-through' }]"
          title="删除线"
          @click="toggleTextStrikethrough"
        >
          <span class="i-lucide-strikethrough" />
        </button>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">对齐</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-icon-btn"
            :class="[{ 'is-active': (textStyle.textAlign ?? 'left') === 'left' }]"
            @click="setTextAlign('left')"
          >
            <span class="i-lucide-align-left" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            :class="[{ 'is-active': textStyle.textAlign === 'center' }]"
            @click="setTextAlign('center')"
          >
            <span class="i-lucide-align-center" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            :class="[{ 'is-active': textStyle.textAlign === 'right' }]"
            @click="setTextAlign('right')"
          >
            <span class="i-lucide-align-right" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            :class="[{ 'is-active': textStyle.textAlign === 'justify' }]"
            @click="setTextAlign('justify')"
          >
            <span class="i-lucide-align-justify" />
          </button>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">垂直对齐</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-icon-btn"
            :class="[{ 'is-active': (textStyle.vAlign ?? 'top') === 'top' }]"
            @click="setVAlign('top')"
          >
            <span class="i-lucide-align-start-vertical" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            :class="[{ 'is-active': textStyle.vAlign === 'middle' }]"
            @click="setVAlign('middle')"
          >
            <span class="i-lucide-align-center-vertical" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            :class="[{ 'is-active': textStyle.vAlign === 'bottom' }]"
            @click="setVAlign('bottom')"
          >
            <span class="i-lucide-align-end-vertical" />
          </button>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">行高</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            step="0.1"
            :value="textStyle.lineHeight ?? 1.5"
            @input="onTextLineHeight"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">字距</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            :value="textStyle.letterSpacing ?? 0"
            @input="onTextLetterSpacing"
          />
        </div>
      </div>
    </template>

    <!-- ===== 填充 ===== -->
    <h4 class="studio-group__title">填充</h4>
    <div class="studio-btn-row">
      <button
        v-for="item in FILL_TYPES"
        :key="item.value"
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': item.value === fillType }]"
        @click="switchFillType(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <template v-if="fillType === 'solid'">
      <ColorPicker
        label=""
        :model-value="solidColor"
        :opacity="solidOpacity"
        @update:model-value="onSolidColor"
        @update:opacity="onSolidOpacity"
      />
    </template>
    <template v-else-if="radialFill">
      <GradientEditor mode="radial" :model-value="radialFill.stops" @update:model-value="onStops" />
    </template>
    <template v-else-if="imageFill">
      <div class="studio-prop">
        <span class="studio-prop__label">图片链接</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            :value="imageFill.url"
            placeholder="粘贴图片链接"
            spellcheck="false"
            @change="onFillUrl"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">适配</span>
        <div class="studio-prop__body">
          <select class="studio-select" :value="imageFill.fit" @change="onFillFit">
            <option v-for="option in FIT_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">不透明度</span>
        <div class="studio-prop__body">
          <input
            class="studio-range"
            type="range"
            min="0"
            max="100"
            :value="Math.round((imageFill.opacity ?? 1) * 100)"
            @input="onFillOpacity"
          />
        </div>
      </div>
    </template>

    <!-- ===== 描边 ===== -->
    <h4 class="studio-group__title">描边</h4>
    <div class="studio-btn-row">
      <button type="button" class="studio-chip" :class="[{ 'is-active': strokeOn }]" @click="toggleStroke(!strokeOn)">
        <span :class="strokeOn ? 'i-lucide-check' : 'i-lucide-ban'" />
        <span>{{ strokeOn ? '开启' : '无' }}</span>
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': (stroke?.dash?.length ?? 0) > 0 }]"
        :disabled="!strokeOn"
        @click="patchStroke({ dash: (stroke?.dash?.length ?? 0) > 0 ? [] : [6, 4] })"
      >
        <span class="i-lucide-minus" />
        <span>虚线</span>
      </button>
    </div>
    <template v-if="strokeOn">
      <div class="studio-prop">
        <span class="studio-prop__label">粗细</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            step="0.5"
            :value="stroke?.width ?? 1"
            @input="onStrokeWidth"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">位置</span>
        <div class="studio-prop__body">
          <select
            class="studio-select"
            :value="stroke?.align ?? 'center'"
            @change="patchStroke({ align: ($event.target as HTMLSelectElement).value as any })"
          >
            <option value="inside">内侧</option>
            <option value="center">居中</option>
            <option value="outside">外侧</option>
          </select>
        </div>
      </div>
      <ColorPicker
        label=""
        :model-value="stroke?.color ?? '#d9d9d9'"
        @update:model-value="patchStroke({ color: $event })"
      />
    </template>

    <!-- ===== 效果（阴影） ===== -->
    <h4 class="studio-group__title">效果</h4>
    <div class="studio-btn-row">
      <button type="button" class="studio-chip" :class="[{ 'is-active': shadowOn }]" @click="toggleShadow(!shadowOn)">
        <span :class="shadowOn ? 'i-lucide-check' : 'i-lucide-ban'" />
        <span>投影</span>
      </button>
    </div>
    <template v-if="shadowOn && shadow">
      <div class="studio-prop">
        <span class="studio-prop__label">偏移</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            :value="shadow.x"
            title="水平偏移"
            @input="patchShadowField('x', $event)"
          />
          <input
            class="studio-input studio-input--num"
            type="number"
            :value="shadow.y"
            title="垂直偏移"
            @input="patchShadowField('y', $event)"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">模糊</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            :value="shadow.blur"
            @input="patchShadowField('blur', $event)"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">扩散</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            :value="shadow.spread"
            @input="patchShadowField('spread', $event)"
          />
        </div>
      </div>
      <ColorPicker label="" :model-value="shadow.color" @update:model-value="onShadowColor" />
    </template>

    <!-- ===== 混合模式 ===== -->
    <h4 class="studio-group__title">混合模式</h4>
    <div class="studio-prop">
      <span class="studio-prop__label">模式</span>
      <div class="studio-prop__body">
        <select class="studio-select" :value="view.blendMode" @change="onBlendMode">
          <option v-for="mode in BLEND_MODES" :key="mode.value" :value="mode.value">{{ mode.label }}</option>
        </select>
      </div>
    </div>
  </div>
</template>
