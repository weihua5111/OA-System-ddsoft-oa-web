<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 通用取色器：色板 + 系统拾色 + 色号输入 + 最近使用颜色（用户需求第 4 条）。
 *
 * 依赖：core/paint.ts、core/contrast.ts、core/colorFormat.ts、core/eyedropper.ts、stores/prefs.ts
 * 被依赖：components/panels/{BackgroundPanel,StylePanel,TextPanel}.vue、commons/GradientEditor.vue
 * 20260922-chenweihua：P1-T27-05 可选 contrastAgainst 实时 WCAG 比值
 * 20260923-chenweihua：默认提供透明度；无独立 opacity 时把 alpha 写入色串（#rrggbbaa）
 * 20260923-chenweihua：P2-T37-02 HEX/RGB/HSL/HSB 切换 + EyeDropper 吸管
 * 20260923-chenweihua：透明度单独成行，避免 280 栏宽裁切滑块
 * 20261002-chenweihua：原生 input[type=color] 的弹窗由浏览器绘制、不带透明度，
 *   换成自研面板（SV 方块 + 色相条 + 透明条），透明度可在面板内直接拖
 * 20261004-chenweihua：方案 B —— 可选「纯色 | 渐变」切换（allowGradient + paint / update:paint），
 *   渐变 tab 内嵌 GradientEditor（异步导入：GradientEditor 自身弓 ColorPicker，静态导入会构成循环）
 * 约束：
 *   1. 全模块唯一的颜色入口。填充、描边、文字、画布背景、渐变色标都必须用它 ——
 *      各处自己写一个 `input[type=color]`，「最近使用颜色」就会被割裂成互不可见的几份。
 *   2. 透明度优先走独立字段（types/paint 填充）；调用方不传 opacity 时写入色串 alpha，
 *      避免画板底色 / 工作区色无处挂透明度。
 *   3. 色号输入框的非法值不回写：只有解析成功才 emit，
 *      否则输入框会在打字过程中被清空，用户永远输不完一个六位色号。
 *   4. 色板区做成「就地展开」而不是浮层：属性面板本身可滚动且带裁剪，
 *      浮层会被裁掉一半；就地展开没有层级与定位问题，键盘可达性也更好。
 */

import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue';
import type { GradientStop, Paint } from '../../types/paint';
import { COLOR_SWATCHES, type Rgba, colorToHex, formatCssColor, parseColor, toHex } from '../../core/paint';
import {
  type ColorFormatId,
  commitColorText,
  displayColorText,
  hsbToRgba,
  nextColorFormat,
  rgbaToHsb
} from '../../core/colorFormat';
import { isEyeDropperSupported, pickScreenColor } from '../../core/eyedropper';
import { contrastReport } from '../../core/contrast';
import { usePrefsStore } from '../../stores/prefs';

const props = defineProps<{
  /** 颜色值（CSS 可解析字符串）。非 hex 输入原样保存，回显时自动降级 */
  modelValue: string;
  /**
   * 开启「纯色 | 渐变」切换。不传保持纯取色器，现有调用点零影响。20261004-chenweihua
   */
  allowGradient?: boolean;
  /** 当前渐变值（linear/radial）。solid/none/缺省视为纯色态 */
  paint?: Paint | null;
  /**
   * 透明度 0~1。传入则与颜色分字段；不传则 alpha 写入 modelValue（#rrggbbaa / rgba）。
   * 系统拾色器本身无 alpha，透明度一律用下方滑块。20260923-chenweihua
   */
  opacity?: number;
  /** 行首标签。由调用方传入而不是在这里写死，同一组件要复用于填充/描边/文字/背景 */
  label?: string;
  /**
   * 对比色（通常为背景填充）。传入则实时显示 WCAG 比值（P1-T27-05）。
   * 不传不显示，避免填充/描边等无关场景噪音。
   */
  contrastAgainst?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'update:opacity', value: number): void;
  /** 渐变变更；null 表示切回纯色，调用方据此清除 paint 字段 */
  (e: 'update:paint', value: Extract<Paint, { type: 'linear' | 'radial' }> | null): void;
}>();

defineOptions({ name: 'StudioColorPicker' });

const prefs = usePrefsStore();
const open = ref(false);

/** GradientEditor 自身弓 ColorPicker，异步导入断开循环依赖。20261004-chenweihua */
const StudioGradientEditor = defineAsyncComponent(() => import('./GradientEditor.vue'));

/** 渐变 tab 的内部状态（提交时再收敛成 Paint 判别联合） */
const colorMode = ref<'solid' | 'gradient'>('solid');
const grad = ref<{ kind: 'linear' | 'radial'; angle: number; stops: GradientStop[] }>({
  kind: 'linear',
  angle: 90,
  stops: []
});

/** 把当前渐变状态提交成 Paint；降级底色的双写口径由调用方负责。20261004-chenweihua */
function emitGrad() {
  const stops = grad.value.stops.map(stop => ({ ...stop }));
  emit(
    'update:paint',
    grad.value.kind === 'linear' ? { type: 'linear', angle: grad.value.angle, stops } : { type: 'radial', stops }
  );
}

/**
 * 外部 paint → 内部状态。用 JSON 快照比较做自回环抑制：
 * emit 出去的值回灌时不能重建 stops 数组，否则 GradientEditor 的活动色标会跳回首个。
 */
let lastGradSnapshot = '';
watch(
  () => props.paint,
  paint => {
    if (paint && (paint.type === 'linear' || paint.type === 'radial')) {
      const next =
        paint.type === 'linear'
          ? { kind: 'linear' as const, angle: paint.angle, stops: paint.stops.map(s => ({ ...s })) }
          : { kind: 'radial' as const, angle: 90, stops: paint.stops.map(s => ({ ...s })) };
      const snapshot = JSON.stringify(next);
      if (snapshot !== lastGradSnapshot) {
        grad.value = next;
        lastGradSnapshot = snapshot;
      }
      colorMode.value = 'gradient';
      return;
    }
    colorMode.value = 'solid';
    lastGradSnapshot = '';
  },
  { immediate: true }
);

function switchColorMode(next: 'solid' | 'gradient') {
  if (next === colorMode.value) return;
  if (next === 'solid') {
    emit('update:paint', null);
    return;
  }
  // 首次切渐变：用当前纯色铺两个同色色标，视觉连续，用户拖第二个色标即得渐变
  if (grad.value.stops.length < 2) {
    const base = props.modelValue || '#0d99ff';
    grad.value = {
      kind: grad.value.kind,
      angle: grad.value.angle,
      stops: [
        { pos: 0, color: base },
        { pos: 1, color: base }
      ]
    };
  }
  emitGrad();
}

function onGradStops(stops: GradientStop[]) {
  grad.value = { ...grad.value, stops };
  emitGrad();
}

function onGradAngle(angle: number) {
  grad.value = { ...grad.value, angle };
  emitGrad();
}

function onGradKind(kind: 'linear' | 'radial') {
  if (kind === grad.value.kind) return;
  grad.value = { ...grad.value, kind };
  emitGrad();
}
/** 输入框的草稿值。只有解析成功才提交，避免半成品色号污染节点数据 */
const draft = ref('');
/**
 * 展示格式。20261006-chenweihua：真源在偏好（prefs.colorFormat，已随偏好后台化），
 * 用可写 computed 代理 —— 跨会话/跨设备恢复，后台同步回来的值也能直接反映到界面。
 * 此前是会话内本地 ref（注释「不落盘」），刷新即回 hex。
 */
const format = computed<ColorFormatId>({
  get: () => prefs.prefs.colorFormat,
  set: value => {
    if (prefs.prefs.colorFormat !== value) prefs.updatePrefs({ colorFormat: value });
  }
});
/**
 * 吸管能力只取决于浏览器环境（window.EyeDropper 是否存在），整页不会变。
 * 20261030：原来在标题 computed、禁用态、点击守卫三处各调一次，每次重渲染都要探一遍
 * 全局对象；提到这里取一次即可。
 */
const canEyedrop = isEyeDropperSupported();
const eyedropBusy = ref(false);
/** 自研取色面板是否展开。20261002-chenweihua */
const pickerOpen = ref(false);
/**
 * 面板内的 HSB 状态。
 *
 * 为什么不每次从 modelValue 反推：灰色（s=0）、黑色（b=0）从 RGB 反推时色相是丢失的，
 * 若边拖边重算，明度一拉到顶/底色相就归零，再拖回来颜色会突然跳到红 —— 面板打开期间
 * 以这里为真源，只在「外部改了色」时才重新同步。20261002-chenweihua
 */
const hsv = ref({ h: 0, s: 0, b: 100 });

const contrast = computed(() => {
  const bg = props.contrastAgainst;
  if (!bg) return null;
  return contrastReport(props.modelValue, bg);
});

const contrastTitle = computed(() => {
  const c = contrast.value;
  if (!c) return '';
  return `对比度 ${c.label} · 普通 ${c.normal} · 大字 ${c.large}（WCAG）`;
});

const hasOpacityProp = computed(() => props.opacity !== undefined);

const effectiveOpacity = computed(() => {
  if (hasOpacityProp.value) return props.opacity ?? 1;
  const parsed = parseColor(props.modelValue);
  return parsed?.a ?? 1;
});

/** 当前色相的纯色（s=100、b=100）：SV 方块与透明条的底色，也是色相指针的取色底 */
const hueColor = computed(() => formatCssColor(hsbToRgba(hsv.value.h, 100, 100, 1)));

/** SV 方块指针：左=饱和度，上=明度反动（b=100 在顶端）。20261002-chenweihua */
const svCursorStyle = computed(() => ({
  left: `${hsv.value.s}%`,
  top: `${100 - hsv.value.b}%`
}));

const hueCursorStyle = computed(() => ({ left: `${(hsv.value.h / 360) * 100}%` }));
const alphaCursorStyle = computed(() => ({ left: `${effectiveOpacity.value * 100}%` }));

const eyedropTitle = computed(() => {
  if (!canEyedrop) return '当前浏览器不支持吸管取色';
  return eyedropBusy.value ? '取色中…' : '吸管取色';
});

/**
 * 触发方块 / SV 指针 / 透明条指针的底色。
 * 20261030 由函数改 computed：这三处在模板里各被读一次（共 3 次），
 * 而取色面板任何一次无关状态变化（切 Tab、色标选中、取色中）都会重渲染，
 * 函数版会跟着重算 3 遍 parseColor。改成 computed 后只在
 * modelValue / opacity 真的变了才重算一次。取值逻辑逐字未变。
 */
const swatchBackground = computed(() => {
  const alpha = effectiveOpacity.value;
  const parsed = parseColor(props.modelValue);
  if (!parsed) return props.modelValue;
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${Math.round(alpha * 1000) / 1000})`;
});

function commit(color: string) {
  if (color === props.modelValue) return;
  emit('update:modelValue', color);
}

function pick(color: string) {
  if (!hasOpacityProp.value) {
    const parsed = parseColor(color);
    if (parsed) {
      const next = formatCssColor({ ...parsed, a: effectiveOpacity.value });
      commit(next);
      prefs.pushRecentColor(next);
      return;
    }
  }
  commit(color);
  prefs.pushRecentColor(color);
}

/** 从颜色串同步面板 HSB；解析不了（oklch 等）时保持原值，不凭空猜一个色 */
function syncHsv(color: string) {
  const parsed = parseColor(color);
  if (!parsed) return;
  const next = rgbaToHsb(parsed);
  hsv.value = { h: next.h, s: next.s, b: next.b };
}

/**
 * 新色是否就是面板当前 HSB 对应的颜色（即由面板自己拖出来的）。
 *
 * 用来区分「自己 emit 回来的」和「外部改的」：前者不能重算 HSB（灰黑会丢色相），
 * 后者必须重算（否则点色板、改输入框后面板不跟着动）。只比 RGB，透明度差异不算。
 */
function matchesPanelColor(): boolean {
  const parsed = parseColor(props.modelValue);
  if (!parsed) return false;
  return toHex(parsed) === toHex(hsbToRgba(hsv.value.h, hsv.value.s, hsv.value.b, 1));
}

watch(
  () => props.modelValue,
  () => {
    if (!matchesPanelColor()) syncHsv(props.modelValue);
  }
);

function togglePicker() {
  pickerOpen.value = !pickerOpen.value;
  if (pickerOpen.value) syncHsv(props.modelValue);
}

/** 组件根：点外判定以它为界（触发按钮、面板、色板、最近使用都算「内」）。20261216-chenweihua */
const rootEl = ref<HTMLElement | null>(null);

/**
 * 点了别处就收起两块就地展开的面板（取色面板 / 色板+最近使用）。
 *
 * 面板是就地展开而非浮层（见文件头约束 4），所以没有遮罩、没有失焦时机，
 * 此前唯一的关闭途径是再点一次触发按钮 —— 展开后点画布、点别的属性，面板一直挂着，
 * 属性面板被越撑越长，也容易误拖到面板里的滑块。
 *
 * 口径说明：
 * 1. 用 capture 阶段的 pointerdown，不等 click：pointerdown 才是「我按到别处了」的最早信号，
 *    且面板内的 SV 方块 / 色相条靠 setPointerCapture 拖拽，按下点必然落在根元素内，不会被误关。
 * 2. 不 preventDefault、不 stopPropagation：点外那次点击要照常生效（点画布该取消选中就取消选中，
 *    点别的输入框该聚焦就聚焦），本函数只负责收起自己。
 * 3. 触发按钮在根元素内，因此点它是「toggle」而不是「先关再开」——无需给按钮做特殊豁免。
 * 4. 监听只在展开期间挂、收起即摘（见下面的 watch）：页面里有多处取色器，
 *    常驻 document 监听等于给每次点击都跑一遍 contains，白付开销。
 * 20261216-chenweihua
 */
function closeOnOutside(event: PointerEvent) {
  const root = rootEl.value;
  if (!root) return;
  if (root.contains(event.target as Node | null)) return;
  pickerOpen.value = false;
  open.value = false;
}

/** 任一面板展开才需要监听点外；两个都收起就摘掉，零常驻开销。20261216-chenweihua */
watch(
  () => pickerOpen.value || open.value,
  expanded => {
    if (typeof document === 'undefined') return;
    if (expanded) document.addEventListener('pointerdown', closeOnOutside, true);
    else document.removeEventListener('pointerdown', closeOnOutside, true);
  }
);

onBeforeUnmount(() => {
  if (typeof document === 'undefined') return;
  document.removeEventListener('pointerdown', closeOnOutside, true);
});

/**
 * 由面板 HSB + 透明度口径合成颜色：有独立 opacity 字段时色串不带 alpha，否则写入色串。
 * 口径与 pick() 保持一致，避免面板与色板两条链路存出两种格式。20261002-chenweihua
 */
function rgbaFromHsv(): Rgba {
  return hsbToRgba(hsv.value.h, hsv.value.s, hsv.value.b, hasOpacityProp.value ? 1 : effectiveOpacity.value);
}

/** 指针在元素内的相对坐标，越界（拖出面板）时收敛到 0~1 */
function pointerRatio(event: PointerEvent, el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
}

function onAreaDown(event: PointerEvent) {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  onAreaMove(event);
}

/** 拖 SV 方块。setPointerCapture 保证指针移出面板后仍持续响应，鼠标偏一点不会断拖 */
function onAreaMove(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement;
  if (!el.hasPointerCapture(event.pointerId)) return;
  const { x, y } = pointerRatio(event, el);
  hsv.value = { h: hsv.value.h, s: Math.round(x * 100), b: Math.round((1 - y) * 100) };
  commit(formatCssColor(rgbaFromHsv()));
}

function onHueDown(event: PointerEvent) {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  onHueMove(event);
}

/** 拖色相条。只改 h，s/b 保留，避免拖色相把颜色拖成灰或黑 */
function onHueMove(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement;
  if (!el.hasPointerCapture(event.pointerId)) return;
  const { x } = pointerRatio(event, el);
  hsv.value = { ...hsv.value, h: Math.round(x * 360) };
  commit(formatCssColor(rgbaFromHsv()));
}

function onAlphaDown(event: PointerEvent) {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  onAlphaMove(event);
}

/** 拖透明条：透明度沿用 applyOpacity 的两种口径（独立字段 / 写入色串） */
function onAlphaMove(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement;
  if (!el.hasPointerCapture(event.pointerId)) return;
  const { x } = pointerRatio(event, el);
  applyOpacity(Math.round(x * 1000) / 1000);
}

/**
 * 拖动结束才写入「最近使用」。拖动过程每帧都在提交颜色，
 * 若每帧都记一笔，一次拖动就会把最近使用刷成一串同色的深浅渐变。20261002-chenweihua
 */
function onDragEnd() {
  prefs.pushRecentColor(parseColor(props.modelValue) ? formatCssColor(rgbaFromHsv()) : props.modelValue);
}

function onColorInput(event: Event) {
  const target = event.target as HTMLInputElement;
  draft.value = target.value;
  const normalized = commitColorText(target.value);
  if (normalized) {
    if (!hasOpacityProp.value) {
      const parsed = parseColor(normalized);
      if (parsed) {
        commit(formatCssColor({ ...parsed, a: effectiveOpacity.value }));
        return;
      }
    }
    commit(normalized);
  }
}

function onColorBlur() {
  const normalized = commitColorText(draft.value);
  if (normalized) prefs.pushRecentColor(normalized);
  draft.value = '';
}

/** 透明度变更的两种口径：有独立 opacity 字段就 emit，否则把 alpha 写进色串 */
function applyOpacity(next: number) {
  if (hasOpacityProp.value) {
    emit('update:opacity', next);
    return;
  }
  const parsed = parseColor(props.modelValue);
  if (!parsed) return;
  commit(formatCssColor({ ...parsed, a: next }));
}

function onOpacityInput(event: Event) {
  const target = event.target as HTMLInputElement;
  const value = Number(target.value) / 100;
  if (!Number.isFinite(value)) return;
  applyOpacity(Math.min(1, Math.max(0, value)));
}

/**
 * 透明度百分比。20261030 由函数改 computed：模板里被读 3 次（滑块 value、
 * 滑块 title、数字输入 value），拖透明条时每帧都要重渲染，函数版等于每帧算 3 遍。
 */
const opacityPercent = computed(() => Math.round(effectiveOpacity.value * 100));

/**
 * 面板内 R/G/B/A 逐通道输入的显示值。
 * 直接由当前色反算：拖 SV / 色相 / 透明条时它每帧都会重算，输入框跟着走。
 * 解析不了（oklch 等非常规色）时退化为 0，避免输入框显示 NaN。20261002-chenweihua
 */
const channels = computed(() => {
  const parsed = parseColor(props.modelValue);
  return {
    r: Math.round(parsed?.r ?? 0),
    g: Math.round(parsed?.g ?? 0),
    b: Math.round(parsed?.b ?? 0),
    a: Math.round(effectiveOpacity.value * 100)
  };
});

/**
 * 逐通道输入。
 * RGB 沿用 pick() 的透明度口径（有独立字段时色串不带 alpha，否则把 alpha 写进色串）；
 * A 直接复用 applyOpacity，两条口径的差异只在 applyOpacity 一处维护。20261002-chenweihua
 */
function onChannelInput(key: 'r' | 'g' | 'b' | 'a', event: Event) {
  const target = event.target as HTMLInputElement;
  // 清空输入框时不要当成 0 提交，否则用户删掉重输的瞬间颜色就被刷成黑
  if (target.value.trim() === '') return;
  const raw = Number(target.value);
  if (!Number.isFinite(raw)) return;
  if (key === 'a') {
    applyOpacity(Math.min(1, Math.max(0, raw / 100)));
    return;
  }
  const parsed = parseColor(props.modelValue) ?? { r: 0, g: 0, b: 0, a: 1 };
  const value = Math.min(255, Math.max(0, Math.round(raw)));
  const next = { ...parsed, [key]: value };
  commit(formatCssColor(hasOpacityProp.value ? { ...next, a: 1 } : next));
}

function togglePalette() {
  open.value = !open.value;
}

function cycleFormat() {
  format.value = nextColorFormat(format.value);
  draft.value = '';
}

/** 色值输入框的显示文本。20261030 由函数改 computed：草稿优先，其余按当前格式格式化。 */
const colorText = computed(() => draft.value || displayColorText(props.modelValue, format.value));

async function onEyedrop() {
  if (eyedropBusy.value || !canEyedrop) return;
  eyedropBusy.value = true;
  try {
    const result = await pickScreenColor();
    if (!result.ok) return;
    pick(result.color);
  } finally {
    eyedropBusy.value = false;
  }
}
</script>

<template>
  <!-- rootEl：点外收起面板的判定边界，两块就地展开的面板都在它内部。20261216-chenweihua -->
  <div ref="rootEl" class="studio-color">
    <!-- 纯色 | 渐变切换：仅 allowGradient 的调用点可见。20261004-chenweihua -->
    <div v-if="allowGradient" class="studio-btn-row studio-color__modes" role="group" aria-label="颜色模式">
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': colorMode === 'solid' }]"
        :aria-pressed="colorMode === 'solid'"
        @click="switchColorMode('solid')"
      >
        纯色
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': colorMode === 'gradient' }]"
        :aria-pressed="colorMode === 'gradient'"
        @click="switchColorMode('gradient')"
      >
        渐变
      </button>
      <button
        v-if="colorMode === 'gradient'"
        type="button"
        class="studio-chip studio-color__kind"
        :title="grad.kind === 'linear' ? '切换为径向渐变' : '切换为线性渐变'"
        @click="onGradKind(grad.kind === 'linear' ? 'radial' : 'linear')"
      >
        <span :class="grad.kind === 'linear' ? 'i-lucide-arrow-right' : 'i-lucide-circle'" />
        <span>{{ grad.kind === 'linear' ? '线性' : '径向' }}</span>
      </button>
    </div>

    <div v-show="colorMode === 'solid' || !allowGradient" class="studio-prop studio-prop--color">
      <span v-if="label" class="studio-prop__label">{{ label }}</span>
      <!-- 触发块：点击就地展开自研取色面板（原生取色弹窗无 alpha，已弃用）。20261002-chenweihua -->
      <button
        type="button"
        class="studio-color-trigger"
        :class="{ 'is-open': pickerOpen }"
        title="取色面板"
        @click="togglePicker"
      >
        <span class="studio-color-trigger__fill" :style="{ background: swatchBackground }" />
      </button>
      <div class="studio-prop__body">
        <button
          type="button"
          class="studio-color__fmt"
          :title="`颜色格式 ${format.toUpperCase()}（点击切换）`"
          @click="cycleFormat"
        >
          {{ format.toUpperCase() }}
        </button>
        <input
          class="studio-input studio-input--color-fmt"
          :value="colorText"
          spellcheck="false"
          @input="onColorInput"
          @blur="onColorBlur"
        />
        <button
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': eyedropBusy }"
          :aria-pressed="eyedropBusy"
          :title="eyedropTitle"
          :disabled="!canEyedrop || eyedropBusy"
          @click="onEyedrop"
        >
          <span class="i-lucide-pipette" />
        </button>
        <button
          type="button"
          class="studio-icon-btn"
          :class="[{ 'is-active': open }]"
          :aria-pressed="open"
          title="色板与最近使用"
          @click="togglePalette"
        >
          <span class="i-lucide-palette" />
        </button>
        <span v-if="contrast" class="studio-color__contrast" :class="[`is-${contrast.normal}`]" :title="contrastTitle">
          {{ contrast.label }}
          <em>{{ contrast.normal === 'fail' ? '未达标' : contrast.normal }}</em>
        </span>
      </div>
    </div>

    <!-- 渐变 tab：复用 GradientEditor（色标/角度/预设）。20261004-chenweihua -->
    <div v-if="allowGradient && colorMode === 'gradient'" class="studio-color__gradient">
      <StudioGradientEditor
        :mode="grad.kind"
        :model-value="grad.stops"
        :angle="grad.kind === 'linear' ? grad.angle : undefined"
        @update:model-value="onGradStops"
        @update:angle="onGradAngle"
      />
    </div>

    <!-- 自研取色面板：SV 方块 + 色相条 + 透明条，就地展开（浮层会被属性面板裁掉）。20261002-chenweihua -->
    <div v-if="pickerOpen && (colorMode === 'solid' || !allowGradient)" class="studio-picker">
      <div
        class="studio-picker__area"
        :style="{ background: hueColor }"
        title="拖动调整饱和度与明度"
        @pointerdown="onAreaDown"
        @pointermove="onAreaMove"
        @pointerup="onDragEnd"
        @pointercancel="onDragEnd"
      >
        <span class="studio-picker__area-white" />
        <span class="studio-picker__area-black" />
        <span class="studio-picker__cursor" :style="[svCursorStyle, { background: swatchBackground }]" />
      </div>
      <div
        class="studio-picker__hue"
        title="色相"
        @pointerdown="onHueDown"
        @pointermove="onHueMove"
        @pointerup="onDragEnd"
        @pointercancel="onDragEnd"
      >
        <span class="studio-picker__cursor" :style="[hueCursorStyle, { background: hueColor }]" />
      </div>
      <div
        class="studio-picker__alpha"
        title="透明度"
        @pointerdown="onAlphaDown"
        @pointermove="onAlphaMove"
        @pointerup="onDragEnd"
        @pointercancel="onDragEnd"
      >
        <span
          class="studio-picker__alpha-grad"
          :style="{ backgroundImage: `linear-gradient(90deg, transparent, ${hueColor})` }"
        />
        <span class="studio-picker__cursor" :style="[alphaCursorStyle, { background: swatchBackground }]" />
      </div>
      <!-- R/G/B/A 逐通道输入：面板内直接精确改色，不必回到上方那行。20261002-chenweihua -->
      <div class="studio-picker__channels">
        <label class="studio-picker__channel">
          <input
            class="studio-input"
            type="number"
            min="0"
            max="255"
            :value="channels.r"
            title="红 R"
            @input="onChannelInput('r', $event)"
          />
          <span>R</span>
        </label>
        <label class="studio-picker__channel">
          <input
            class="studio-input"
            type="number"
            min="0"
            max="255"
            :value="channels.g"
            title="绿 G"
            @input="onChannelInput('g', $event)"
          />
          <span>G</span>
        </label>
        <label class="studio-picker__channel">
          <input
            class="studio-input"
            type="number"
            min="0"
            max="255"
            :value="channels.b"
            title="蓝 B"
            @input="onChannelInput('b', $event)"
          />
          <span>B</span>
        </label>
        <label class="studio-picker__channel">
          <input
            class="studio-input"
            type="number"
            min="0"
            max="100"
            :value="channels.a"
            title="透明度 A（%）"
            @input="onChannelInput('a', $event)"
          />
          <span>A</span>
        </label>
      </div>
    </div>

    <!-- 透明度单独一行：与色号/吸管同排会在 280 栏宽下裁切滑块。20260923-chenweihua -->
    <div v-show="colorMode === 'solid' || !allowGradient" class="studio-prop studio-prop--alpha">
      <span class="studio-prop__label">透明</span>
      <div class="studio-prop__body">
        <input
          class="studio-range studio-range--alpha"
          type="range"
          min="0"
          max="100"
          :value="opacityPercent"
          :title="`透明度 ${opacityPercent}%`"
          @input="onOpacityInput"
        />
        <input
          class="studio-input studio-input--num studio-input--alpha"
          type="number"
          min="0"
          max="100"
          :value="opacityPercent"
          title="透明度 %"
          @input="onOpacityInput"
        />
      </div>
    </div>

    <template v-if="open && (colorMode === 'solid' || !allowGradient)">
      <div class="studio-swatches">
        <button
          v-for="color in COLOR_SWATCHES"
          :key="color"
          type="button"
          class="studio-swatch"
          :class="[{ 'is-active': color.toLowerCase() === colorToHex(modelValue).toLowerCase() }]"
          :aria-pressed="color.toLowerCase() === colorToHex(modelValue).toLowerCase()"
          :style="{ background: color }"
          :title="color"
          @click="pick(color)"
        />
      </div>
      <template v-if="prefs.recentColors.length > 0">
        <p class="studio-panel__hint">最近使用</p>
        <div class="studio-swatches">
          <button
            v-for="color in prefs.recentColors"
            :key="`recent-${color}`"
            type="button"
            class="studio-swatch"
            :style="{ background: color }"
            :title="color"
            @click="pick(color)"
          />
        </div>
      </template>
    </template>
  </div>
</template>
