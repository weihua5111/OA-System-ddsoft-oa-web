<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 对象外观面板：填充 / 描边 / 圆角 / 阴影 / 透明度 / 混合模式（用户需求第 4 条）。
 * 20260922：画板选中时挂载 FramePresetPicker（P1-T26-12）。
 * 20260924：位置/尺寸/旋转多选混合占位（文档 11 §7.1 2.20）；±90°/翻转走 mapNodeRotate。
 * 20260924：几何数值框改 NumberField（scrub + 精确键入，D2.19）。
 * 20260924：面板相对几何/±90°/翻转记 lastTransform（D2.30）。
 * 20261012：分组折叠改为「默认值收起、有值展开」；圆角变量/间距变量同一行（用户紧凑布局要求）。
 *
 * 依赖：stores/document.ts、stores/selection.ts、core/paint.ts、core/panelMixed.ts、components/commons/*
 * 被依赖：components/PanelRight.vue
 * 约束：
 *   1. 面板直接读 store（理由见 BackgroundPanel 的文件头约束 1）。
 *   2. 几何 X/Y/W/H/旋转：多选不一致显示「混合」；写入仍整批。填充等其它字段仍回显首项。
 *   3. 写入一律走 `setNodeStyle` / `setNodeField` 的合并语义：
 *      覆盖式写入会在只改填充色时把描边、阴影一起清空。
 *   4. 填充为「无」时不写 `type:'none'` 而是**不设 fill**：
 *      两种写法渲染结果相同，但后者让数据结构更干净（缺省即无）。
 *   5. 填充/描边/文本色可绑变量。绑上后色值由变量决定，取色器收起，先解绑再改字面量。
 *   6. 几何：键入 commit 绝对值；scrub/↑↓ 走 adjustNodeField 相对量。
 */

import { computed, ref, watch } from 'vue';
import type { ComponentStyle, Paint, StrokeStyle } from '../../types/paint';
import type { ComponentType } from '../../types/schema';
import { isShapePathType } from '../../core/shapePath';
import { useDocumentStore, useSelectionStore } from '../../stores';
import { cloneComponentStyle } from '../../core/styleClone';
import { isUniformRounded } from '../../core/panelMixed';
import { rememberFlip, rememberMove, rememberRotate } from '../../core/lastTransform';
import ColorPicker from '../commons/ColorPicker.vue';
import GradientEditor from '../commons/GradientEditor.vue';
import NumberField from '../commons/NumberField.vue';
import type { TokenBinding } from '../../types/token';
import { hidesFill, hidesRadius } from '../../core/specific/read';
import { PATTERN_PRESETS } from '../../assets/patterns';
import FramePresetPicker from './FramePresetPicker.vue';
import TokenBindField from './TokenBindField.vue';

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

/** 平铺重复方向。仅「平铺」下有意义，与 CSS background-repeat 对齐。A4，20261005-chenweihua */
const REPEAT_OPTIONS: { value: NonNullable<ImageFill['repeat']>; label: string }[] = [
  { value: 'repeat', label: '四向' },
  { value: 'repeat-x', label: '横向' },
  { value: 'repeat-y', label: '纵向' }
];

/**
 * 混合模式 16 种（对齐文档 10 §6.7 / Figma）：在既有 14 种上补 soft-light / hard-light。
 * 渲染端经 CSS.supports + nodeVisualStyle→mixBlendMode 透传已验证支持，面板只扩选项表。
 * 20260922-chenweihua
 */
const BLEND_MODES: { value: string; label: string }[] = [
  { value: 'normal', label: '正常' },
  { value: 'multiply', label: '正片叠底' },
  { value: 'screen', label: '滤色' },
  { value: 'overlay', label: '叠加' },
  { value: 'soft-light', label: '柔光' },
  { value: 'hard-light', label: '强光' },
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

/**
 * 拐角（lineJoin）选项。语义与 CanvasLineJoin / SVG stroke-linejoin 一致。B13，20261005-chenweihua
 */
const LINE_JOIN_OPTIONS: { value: NonNullable<StrokeStyle['lineJoin']>; label: string }[] = [
  { value: 'miter', label: '尖角' },
  { value: 'round', label: '圆角' },
  { value: 'bevel', label: '斜切' }
];

/**
 * 拐角仅对以路径绘制描边的类型有意义：参数化形状（shapePath 集合）、多边形、星形、
 * 转曲矢量。矩形 / 画框类的描边是 CSS border，整条边没有拐角的概念，
 * 对这些类型展示该控件只会得到一个点了没反应的开关，故整体隐藏。
 * 20261005-chenweihua（B13）
 */
const LINE_JOIN_TYPES: ReadonlySet<ComponentType> = new Set<ComponentType>(['polygon', 'star', 'vector']);

/** 新建渐变填充的默认色标 */
const DEFAULT_STOPS = [
  { pos: 0, color: '#ffffff' },
  { pos: 1, color: '#0d99ff' }
];

/**
 * 拷一层 `style` 里的复合字段（走 core/styleClone，与导图生子同口径）。
 * 20260923-chenweihua
 */
function copyStyle(style: ComponentStyle | undefined): ComponentStyle {
  return cloneComponentStyle(style);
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
  const selected = [];
  const displayMap = document.displayById;
  const shellMap = document.componentById;
  for (const id of selection.selectedIds) {
    // 实例外观以展开结果为准（含 overrides）；几何仍以壳为准由 display 根带出。20260923-chenweihua
    const n = displayMap.get(id) ?? shellMap.get(id);
    if (n) selected.push(n);
  }
  const first = selected[0];
  const style = copyStyle(first?.style);
  // 几何混合：与展示取整口径一致。20260924-chenweihua（D2.20）
  const lefts = selected.map(n => n.left ?? 0);
  const tops = selected.map(n => n.top ?? 0);
  const widths = selected.map(n => n.width ?? 0);
  const heights = selected.map(n => n.height ?? 0);
  const rotates = selected.map(n => n.rotate ?? 0);
  return {
    ids: selected.map(node => node.id),
    count: selected.length,
    fill: style.fill,
    stroke: style.stroke,
    shadow: style.shadow,
    /** 文字色：填充取色器对比度对照（P1-T27-05） */
    color: style.color,
    radius: first?.radius,
    opacity: first?.opacity ?? 1,
    blendMode: style.blendMode ?? 'normal',
    left: first?.left ?? 0,
    top: first?.top ?? 0,
    width: first?.width ?? 0,
    height: first?.height ?? 0,
    rotate: first?.rotate ?? 0,
    leftMixed: !isUniformRounded(lefts),
    topMixed: !isUniformRounded(tops),
    widthMixed: !isUniformRounded(widths),
    heightMixed: !isUniformRounded(heights),
    rotateMixed: !isUniformRounded(rotates),
    aspectLock: Boolean(first?.aspectLock),
    type: first?.type ?? ''
  };
});

const ids = computed(() => view.value.ids);

/**
 * 属性分组折叠态（20261012 用户要求：默认值分组默认收起，有设置过的分组默认展开）。
 *
 * 两层结构：
 *  - `sectionHasValue` 按当前回显值判定每个分组是否「有设置过」；
 *  - `userCollapsed` 记录用户手动点过哪个分组，**手动态优先**，
 *    没点过的分组才按 hasValue 决定开合（默认收起 = !hasValue）。
 * 切选集时清空手动态：否则上一个节点的手动收起会被带到下一个节点上，
 * 而新节点可能完全没设过那些值。
 *
 * 各分组的「缺省」口径与写入侧保持一致（见本文件头约束 3/4：缺省即无）：
 *  - 位置：left/top/rotate 均为 0；
 *  - 尺寸：宽高正常元素必有值，故默认展开；缺失或为 0 才收起；
 *  - 外观：圆角（四向数组逐角判）非零 / 不透明度非 1 / 绑了圆角变量或间距变量；
 *  - 填充：fill 存在且 type 不是 'none'（「无」即不设 fill）；
 *  - 描边：stroke 存在且宽度 > 0（关闭时宽度归 0）；
 *  - 效果：shadow 数组非空（关闭时清空整组）；
 *  - 混合模式：blendMode 非空串且非 'normal'（「正常」写空串）。
 */
const SECTION_KEYS = ['position', 'dimension', 'appearance', 'fill', 'stroke', 'effect', 'blendMode'] as const;
type SectionKey = (typeof SECTION_KEYS)[number];

const userCollapsed = ref<Partial<Record<SectionKey, boolean>>>({});

/** 圆角任一非零即算有值；四向数组逐角判，全 0 与 undefined 同级 */
const radiusHasValue = computed(() => {
  const r = view.value.radius;
  if (r === undefined) return false;
  if (Array.isArray(r)) return r.some(v => v > 0);
  return r > 0;
});

const sectionHasValue = computed<Record<SectionKey, boolean>>(() => {
  const v = view.value;
  const fill = v.fill;
  const stroke = v.stroke;
  return {
    position: v.left !== 0 || v.top !== 0 || v.rotate !== 0,
    dimension: v.width > 0 || v.height > 0,
    appearance:
      radiusHasValue.value ||
      v.opacity !== 1 ||
      Boolean(boundToken('radiusTokenId')) ||
      Boolean(boundToken('spacingTokenId')),
    fill: fill !== undefined && fill.type !== 'none',
    stroke: stroke !== undefined && (stroke.width ?? 0) > 0,
    effect: (v.shadow?.length ?? 0) > 0,
    blendMode: v.blendMode !== '' && v.blendMode !== 'normal'
  };
});

const collapsed = computed<Record<SectionKey, boolean>>(() => {
  const out = {} as Record<SectionKey, boolean>;
  for (const key of SECTION_KEYS) {
    out[key] = userCollapsed.value[key] ?? !sectionHasValue.value[key];
  }
  return out;
});

function toggleSection(key: SectionKey) {
  userCollapsed.value = { ...userCollapsed.value, [key]: !collapsed.value[key] };
}

/** 切选集即重置手动态，让新选集按自身值重新决定默认开合 */
watch(ids, () => {
  userCollapsed.value = {};
});

/** 全体选中都该隐藏时才藏。混选里有矩形就仍显示圆角。20260920-chenweihua */
/** 选中节点（优先 display，实例才能读到覆盖后的 type/props）。20260923-chenweihua */
function selectedNodes() {
  const displayMap = document.displayById;
  const shellMap = document.componentById;
  const out = [];
  for (const id of selection.selectedIds) {
    const n = displayMap.get(id) ?? shellMap.get(id);
    if (n) out.push(n);
  }
  return out;
}

const showRadius = computed(() => {
  const nodes = selectedNodes();
  if (nodes.length === 0) return true;
  return nodes.some(node => !hidesRadius(node.type, node.props));
});

const showFill = computed(() => {
  const nodes = selectedNodes();
  if (nodes.length === 0) return true;
  return nodes.some(node => !hidesFill(node.type));
});

/** 便签 / 流程图形状：只暴露无+纯色（文档 10 §9.1 / §9.3）。20260923-chenweihua */
const SOLID_ONLY_FILL = new Set([
  'sticky',
  'shapeRect',
  'shapeRound',
  'shapeEllipse',
  'shapeTriangle',
  'shapeDiamond',
  'shapeHexagon',
  'shapePentagon',
  'shapeStar',
  'shapeCross',
  'shapeArrow',
  'shapeTerminator',
  'shapeParallelogram',
  'shapeDocument',
  'shapeDatabase',
  'shapeCallout',
  'shapeCloud'
]);

const selectedTypes = computed(() => {
  const map = document.componentById;
  const types = [];
  for (const id of selection.selectedIds) {
    const n = map.get(id);
    if (n) types.push(n.type);
  }
  return types;
});

/** 全体选中都属简化填充类型才收窄选项。20260923-chenweihua */
const fillTypeOptions = computed(() => {
  const types = selectedTypes.value;
  if (types.length && types.every(type => SOLID_ONLY_FILL.has(type))) {
    return FILL_TYPES.filter(item => item.value === 'none' || item.value === 'solid');
  }
  return FILL_TYPES;
});

/** 全体都是便签才隐藏阴影细调。20260923-chenweihua */
const hideDetailShadow = computed(() => {
  const types = selectedTypes.value;
  return types.length > 0 && types.every(type => type === 'sticky');
});

/** 当前回显节点是否绑了该颜色变量。绑定时取色器让位。 */
function boundToken(field: keyof TokenBinding): string {
  const node = document.orderedComponents.find(item => selection.isSelected(item.id));
  return node?.tokenBindings?.[field] ?? '';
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

/** 选中预设图案：直接切成平铺图片填充，重复方向归到四向，与 design 图案的默认值一致 */
function applyPattern(url: string) {
  patchStyle({ fill: { type: 'image', url, fit: 'tile', repeat: 'repeat', opacity: imageFill.value?.opacity ?? 1 } });
}

function onFillRepeat(event: Event) {
  const current = imageFill.value;
  if (!current) return;
  const value = (event.target as HTMLSelectElement).value;
  const repeat = REPEAT_OPTIONS.find(option => option.value === value);
  if (repeat) patchStyle({ fill: { ...current, repeat: repeat.value } });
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
  // 渐变一并透传保留（重建对象会丢 paint 键）。20261004-chenweihua
  patchStyle({
    stroke: {
      color: stroke.value?.color ?? '#d9d9d9',
      width: on ? stroke.value?.width || 1 : 0,
      ...(stroke.value?.paint ? { paint: stroke.value.paint } : {})
    }
  });
}

function patchStroke(patch: Partial<StrokeStyle>) {
  const current = stroke.value ?? { color: '#d9d9d9', width: 1 };
  patchStyle({ stroke: { ...current, ...patch } });
}

/**
 * 渐变描边（方案 B，20261004-chenweihua）。双写降级：paint 存渐变对象，
 * color 同步首色标色 —— canvas2d、SVG 描边、缩略图等旧链路继续读 color 不崩。
 * null 表示切回纯色：清掉 paint（setNodeStyle 浅合并，需显式传 undefined 后接
 * withoutUndefined 过滤 —— 因此切纯色时用重建整份 stroke 的方式移除 paint）。
 */
function onStrokePaint(paint: Extract<Paint, { type: 'linear' | 'radial' }> | null) {
  const current = stroke.value ?? { color: '#d9d9d9', width: 1 };
  if (paint) {
    patchStyle({ stroke: { ...current, paint, color: paint.stops[0]?.color ?? current.color } });
    return;
  }
  // 重建不带 paint 键的对象，避免浅合并后残留旧渐变
  const next: StrokeStyle = { color: current.paint?.stops[0]?.color ?? current.color, width: current.width };
  if (current.dash?.length) next.dash = current.dash;
  if (current.align) next.align = current.align;
  patchStyle({ stroke: next });
}

function onStrokeWidth(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value < 0) return;
  patchStroke({ width: value });
}

/** 选中集里是否有以路径绘制描边的对象（决定是否展示拐角控件）。B13，20261005-chenweihua */
const showLineJoin = computed(() =>
  // selectedTypes 里的类型名被推断为 string，断言回核心 ComponentType 再查表
  selectedTypes.value.some(type => {
    const componentType = type as ComponentType;
    return isShapePathType(componentType) || LINE_JOIN_TYPES.has(componentType);
  })
);

/**
 * 拐角写回。显式写入具体值而不做「缺省即无」：
 * store 会剔除值为 undefined 的键（undefined 不落库），用 undefined 表示「回到圆角」
 * 会被静默丢弃、用户看到切回无效；而 round 本就是 DOM 路径的缺省，显式存下不会改变视觉。
 * 20261005-chenweihua（B13）
 */
function onLineJoin(event: Event) {
  const value = (event.target as HTMLSelectElement).value as NonNullable<StrokeStyle['lineJoin']>;
  if (!LINE_JOIN_OPTIONS.some(option => option.value === value)) return;
  patchStroke({ lineJoin: value });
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

function onPositionCommit(field: 'left' | 'top', value: number) {
  if (ids.value.length === 0) return;
  document.setNodeField(ids.value, { [field]: value });
}

function onDimensionCommit(field: 'width' | 'height', value: number) {
  if (ids.value.length === 0 || value <= 0) return;
  document.setNodeField(ids.value, { [field]: value });
}

function onRotateCommit(value: number) {
  if (ids.value.length === 0) return;
  document.setNodeField(ids.value, { rotate: value });
}

function onGeomAdjust(field: 'left' | 'top' | 'width' | 'height' | 'rotate', delta: number) {
  if (ids.value.length === 0) return;
  document.adjustNodeField(ids.value, field, delta);
  // scrub/↑↓ 相对量记入上次变换（缩放不记）。20260924-chenweihua（D2.30）
  if (field === 'left') rememberMove(delta, 0);
  else if (field === 'top') rememberMove(0, delta);
  else if (field === 'rotate') rememberRotate(delta);
}

/** ±90°：每节点相对自身角度，避免多选被首项盖掉。20260924-chenweihua */
function rotateBy(delta: number) {
  if (ids.value.length === 0) return;
  document.mapNodeRotate(ids.value, r => r + delta);
  rememberRotate(delta);
}

/** 水平取负角 / 垂直 +180：各节点独立映射。20260924-chenweihua */
function flip(axis: 'horizontal' | 'vertical') {
  if (ids.value.length === 0) return;
  if (axis === 'horizontal') document.mapNodeRotate(ids.value, r => -r);
  else document.mapNodeRotate(ids.value, r => r + 180);
  rememberFlip(axis);
}

/** 切换固定宽高比；比例取各节点当前宽/高，不另存 ratio 字段。20260922-chenweihua */
function toggleAspectLock() {
  if (ids.value.length === 0) return;
  document.setNodeField(ids.value, { aspectLock: !view.value.aspectLock });
}
</script>

<template>
  <div class="studio-style-panel">
    <p v-if="view.count > 1" class="studio-panel__hint">已选中 {{ view.count }} 个对象，修改将同时应用。</p>

    <!-- ===== 位置 ===== -->
    <button type="button" class="studio-attr-section__head" @click="toggleSection('position')">
      <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed.position }">
        <span class="i-lucide-chevron-down" />
      </span>
      <span class="studio-attr-section__label">位置</span>
    </button>
    <template v-if="!collapsed.position">
      <div class="studio-prop--duo">
        <NumberField
          label="X 轴"
          :model-value="view.left"
          :mixed="view.leftMixed"
          @commit="onPositionCommit('left', $event)"
          @adjust="onGeomAdjust('left', $event)"
        />
        <NumberField
          label="Y 轴"
          :model-value="view.top"
          :mixed="view.topMixed"
          @commit="onPositionCommit('top', $event)"
          @adjust="onGeomAdjust('top', $event)"
        />
      </div>
      <div class="studio-prop studio-prop--rotate-row">
        <NumberField
          label="旋转"
          :model-value="view.rotate"
          :mixed="view.rotateMixed"
          @commit="onRotateCommit"
          @adjust="onGeomAdjust('rotate', $event)"
        />
        <button type="button" class="studio-icon-btn" title="逆时针旋转 90°" @click="rotateBy(-90)">
          <span class="i-lucide-rotate-ccw" />
        </button>
        <button type="button" class="studio-icon-btn" title="顺时针旋转 90°" @click="rotateBy(90)">
          <span class="i-lucide-rotate-cw" />
        </button>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">翻转</span>
        <div class="studio-prop__body">
          <button type="button" class="studio-icon-btn" title="水平翻转" @click="flip('horizontal')">
            <span class="i-lucide-flip-horizontal-2" />
          </button>
          <button type="button" class="studio-icon-btn" title="垂直翻转" @click="flip('vertical')">
            <span class="i-lucide-flip-vertical-2" />
          </button>
        </div>
      </div>
    </template>

    <!-- ===== 尺寸 ===== -->
    <button type="button" class="studio-attr-section__head" @click="toggleSection('dimension')">
      <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed.dimension }">
        <span class="i-lucide-chevron-down" />
      </span>
      <span class="studio-attr-section__label">尺寸</span>
    </button>
    <template v-if="!collapsed.dimension">
      <div class="studio-prop--duo">
        <NumberField
          label="宽"
          :model-value="view.width"
          :mixed="view.widthMixed"
          :min="1"
          @commit="onDimensionCommit('width', $event)"
          @adjust="onGeomAdjust('width', $event)"
        />
        <NumberField
          label="高"
          :model-value="view.height"
          :mixed="view.heightMixed"
          :min="1"
          @commit="onDimensionCommit('height', $event)"
          @adjust="onGeomAdjust('height', $event)"
        />
        <button
          type="button"
          class="studio-icon-btn studio-field__action"
          :class="{ 'is-active': view.aspectLock }"
          :aria-pressed="view.aspectLock"
          :title="view.aspectLock ? '解除宽高比锁定' : '锁定宽高比'"
          @click="toggleAspectLock"
        >
          <span :class="view.aspectLock ? 'i-lucide-link' : 'i-lucide-unlink'" />
        </button>
      </div>
      <!-- P1-T26-12：仅 Frame / frameBoard 显示设备预设库 -->
      <FramePresetPicker />
    </template>

    <!-- ===== 外观 ===== -->
    <button type="button" class="studio-attr-section__head" @click="toggleSection('appearance')">
      <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed.appearance }">
        <span class="i-lucide-chevron-down" />
      </span>
      <span class="studio-attr-section__label">外观</span>
    </button>
    <template v-if="!collapsed.appearance">
      <div v-if="showRadius" class="studio-prop">
        <span class="studio-prop__label">圆角</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-icon-btn"
            :class="[{ 'is-active': radiusLinked }]"
            :aria-pressed="radiusLinked"
            title="统一/独立圆角"
            @click="radiusLinked = !radiusLinked"
          >
            <span :class="radiusLinked ? 'i-lucide-link' : 'i-lucide-unlink'" />
          </button>
          <template v-if="radiusLinked">
            <input class="studio-range" type="range" min="0" max="200" :value="radiusAll" @input="onRadiusAll" />
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :value="radiusAll"
              @input="onRadiusAll"
            />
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
      <!-- 20261012 用户要求：圆角变量与间距变量同一行，各占一半宽度 -->
      <div class="studio-token-pair">
        <TokenBindField
          v-if="showRadius"
          field="radiusTokenId"
          label="圆角变量"
          :token-types="['radius', 'number', 'spacing']"
        />
        <TokenBindField field="spacingTokenId" label="间距变量" :token-types="['spacing', 'number']" />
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
    </template>

    <!-- ===== 填充 ===== -->
    <template v-if="showFill">
      <button type="button" class="studio-attr-section__head" @click="toggleSection('fill')">
        <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed.fill }">
          <span class="i-lucide-chevron-down" />
        </span>
        <span class="studio-attr-section__label">填充</span>
      </button>
      <template v-if="!collapsed.fill">
        <div class="studio-btn-row">
          <button
            v-for="item in fillTypeOptions"
            :key="item.value"
            type="button"
            class="studio-chip"
            :class="[{ 'is-active': item.value === fillType }]"
            :aria-pressed="item.value === fillType"
            @click="switchFillType(item.value)"
          >
            {{ item.label }}
          </button>
        </div>

        <TokenBindField field="fillTokenId" />
        <template v-if="fillType === 'solid' && !boundToken('fillTokenId')">
          <ColorPicker
            label=""
            :model-value="solidColor"
            :opacity="solidOpacity"
            :contrast-against="view.color || undefined"
            @update:model-value="onSolidColor"
            @update:opacity="onSolidOpacity"
          />
        </template>
        <template v-else-if="linearFill">
          <GradientEditor
            mode="linear"
            :model-value="linearFill.stops"
            :angle="linearFill.angle"
            @update:model-value="onStops"
            @update:angle="onAngle"
          />
        </template>
        <template v-else-if="radialFill">
          <GradientEditor mode="radial" :model-value="radialFill.stops" @update:model-value="onStops" />
        </template>
        <template v-else-if="imageFill">
          <div class="studio-prop studio-prop--block">
            <span class="studio-prop__label">预设图案</span>
            <div class="studio-prop__body">
              <div class="studio-pattern-grid">
                <button
                  v-for="preset in PATTERN_PRESETS"
                  :key="preset.name"
                  class="studio-pattern-grid__item"
                  :class="{ 'is-active': imageFill.url === preset.url }"
                  type="button"
                  :title="preset.name"
                  @click="applyPattern(preset.url)"
                >
                  <img :src="preset.url" :alt="preset.name" />
                </button>
              </div>
            </div>
          </div>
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
                <option v-for="option in FIT_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </div>
          </div>
          <div v-if="imageFill.fit === 'tile'" class="studio-prop">
            <span class="studio-prop__label">拼贴方向</span>
            <div class="studio-prop__body">
              <select class="studio-select" :value="imageFill.repeat ?? 'repeat'" @change="onFillRepeat">
                <option v-for="option in REPEAT_OPTIONS" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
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
      </template>
    </template>

    <!-- ===== 描边 ===== -->
    <button type="button" class="studio-attr-section__head" @click="toggleSection('stroke')">
      <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed.stroke }">
        <span class="i-lucide-chevron-down" />
      </span>
      <span class="studio-attr-section__label">描边</span>
    </button>
    <template v-if="!collapsed.stroke">
      <div class="studio-btn-row">
        <button
          type="button"
          class="studio-chip"
          :class="[{ 'is-active': strokeOn }]"
          :aria-pressed="strokeOn"
          @click="toggleStroke(!strokeOn)"
        >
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
        <div v-if="showLineJoin" class="studio-prop">
          <span class="studio-prop__label">拐角</span>
          <div class="studio-prop__body">
            <select class="studio-select" :value="stroke?.lineJoin ?? 'round'" @change="onLineJoin">
              <option v-for="option in LINE_JOIN_OPTIONS" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </div>
        </div>
        <TokenBindField field="strokeTokenId" />
        <ColorPicker
          v-if="!boundToken('strokeTokenId')"
          label=""
          allow-gradient
          :model-value="stroke?.color ?? '#d9d9d9'"
          :paint="stroke?.paint"
          @update:model-value="patchStroke({ color: $event })"
          @update:paint="onStrokePaint"
        />
      </template>
    </template>

    <!-- ===== 效果（阴影）；便签走 StickySection 三档，此处隐藏细调。20260923-chenweihua ===== -->
    <template v-if="!hideDetailShadow">
      <button type="button" class="studio-attr-section__head" @click="toggleSection('effect')">
        <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed.effect }">
          <span class="i-lucide-chevron-down" />
        </span>
        <span class="studio-attr-section__label">效果</span>
      </button>
      <template v-if="!collapsed.effect">
        <div class="studio-btn-row">
          <button
            type="button"
            class="studio-chip"
            :class="[{ 'is-active': shadowOn }]"
            :aria-pressed="shadowOn"
            @click="toggleShadow(!shadowOn)"
          >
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
      </template>
    </template>

    <!-- ===== 混合模式 ===== -->
    <button type="button" class="studio-attr-section__head" @click="toggleSection('blendMode')">
      <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed.blendMode }">
        <span class="i-lucide-chevron-down" />
      </span>
      <span class="studio-attr-section__label">混合模式</span>
    </button>
    <template v-if="!collapsed.blendMode">
      <div class="studio-prop">
        <span class="studio-prop__label">模式</span>
        <div class="studio-prop__body">
          <select class="studio-select" :value="view.blendMode" @change="onBlendMode">
            <option v-for="mode in BLEND_MODES" :key="mode.value" :value="mode.value">{{ mode.label }}</option>
          </select>
        </div>
      </div>
    </template>
  </div>
</template>
