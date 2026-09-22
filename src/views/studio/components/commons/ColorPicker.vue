<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 通用取色器：色板 + 系统拾色 + 色号输入 + 最近使用颜色（用户需求第 4 条）。
 *
 * 依赖：core/paint.ts、core/contrast.ts、stores/prefs.ts（最近使用颜色的唯一存放处）
 * 被依赖：components/panels/{BackgroundPanel,StylePanel,TextPanel}.vue、commons/GradientEditor.vue
 * 20260922-chenweihua：P1-T27-05 可选 contrastAgainst 实时 WCAG 比值
 * 约束：
 *   1. **全模块唯一的颜色入口**。填充、描边、文字、画布背景、渐变色标都必须用它 ——
 *      各处自己写一个 `input[type=color]`，「最近使用颜色」就会被割裂成互不可见的几份。
 *   2. 透明度是**独立字段**（见 types/paint.ts 约束 2），这里只做数值双向绑定，
 *      不把颜色拆成 rgba 再拼回去 —— 那样会把用户粘贴的 oklch() 悄悄改写成 rgba()。
 *   3. 色号输入框的非法值**不回写**：只有解析成功才 emit，
 *      否则输入框会在打字过程中被清空，用户永远输不完一个六位色号。
 *   4. 色板区做成「就地展开」而不是浮层：属性面板本身可滚动且带裁剪，
 *      浮层会被裁掉一半；就地展开没有层级与定位问题，键盘可达性也更好。
 */

import { computed, ref } from 'vue';
import { COLOR_SWATCHES, colorToHex, normalizeHex, parseColor } from '../../core/paint';
import { contrastReport } from '../../core/contrast';
import { usePrefsStore } from '../../stores/prefs';

const props = defineProps<{
  /** 颜色值（CSS 可解析字符串）。非 hex 输入原样保存，回显时自动降级 */
  modelValue: string;
  /** 透明度 0~1。不传表示该处不需要透明度控制（如描边颜色） */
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
}>();

defineOptions({ name: 'StudioColorPicker' });

const prefs = usePrefsStore();
const open = ref(false);
/** 输入框的草稿值。只有解析成功才提交，避免半成品色号污染节点数据 */
const draft = ref('');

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

const showOpacity = () => props.opacity !== undefined;

/** 色板块的底色：带上透明度，否则半透明的填充在色板上看着像不透明 */
function swatchBackground() {
  if (!showOpacity()) return props.modelValue;
  const alpha = props.opacity ?? 1;
  const parsed = parseColor(props.modelValue);
  if (!parsed) return props.modelValue;
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${Math.round(alpha * 1000) / 1000})`;
}

function commit(color: string) {
  if (color === props.modelValue) return;
  emit('update:modelValue', color);
}

/** 点选色板 / 最近使用：提交颜色并记一笔最近使用 */
function pick(color: string) {
  commit(color);
  prefs.pushRecentColor(color);
}

function onHexInput(event: Event) {
  const target = event.target as HTMLInputElement;
  draft.value = target.value;
  const normalized = normalizeHex(target.value);
  if (normalized) commit(normalized);
}

/**
 * 失焦时收尾：记一笔最近使用，再把输入框恢复成当前真实颜色。
 *
 * 为什么要等到失焦才记：色号是逐字符输入的，`#f24` 这种半成品恰好也是合法
 * 三位色号，边打字边记会把最近使用塞满一串中间态。失焦是「输入完成」的
 * 天然边界，此时框里的值才是用户真正想用的颜色。
 *
 * 为什么要恢复成真实颜色：用户中途放弃输入（或输了个错的）时不能让草稿留在框里 ——
 * 那会让人以为颜色已经改成了那个值，而画布上并没有变。
 */
function onHexBlur() {
  const normalized = normalizeHex(draft.value);
  if (normalized) prefs.pushRecentColor(normalized);
  draft.value = '';
}

function onOpacityInput(event: Event) {
  const target = event.target as HTMLInputElement;
  const value = Number(target.value) / 100;
  if (!Number.isFinite(value)) return;
  emit('update:opacity', Math.min(1, Math.max(0, value)));
}

/**
 * 系统拾色器回调。
 *
 * 写成具名处理器而不是在模板里内联 `($event.target as HTMLInputElement).value`：
 * 模板表达式走的是模板编译器，不保证支持 TS 的类型断言语法，
 * 把断言留在 script 里可以避免「开发态能跑、构建态报错」这类只在打包时才暴露的问题。
 */
function onNativeColor(event: Event) {
  pick((event.target as HTMLInputElement).value);
}

/** 透明度显示的整数百分数。滑块只吃整数，否则会出现 33.333 这种回显 */
function opacityPercent(): number {
  return Math.round((props.opacity ?? 1) * 100);
}

function togglePalette() {
  open.value = !open.value;
}

/** 输入框显示值：编辑中用草稿，否则显示真实颜色的 hex 形式 */
function hexText(): string {
  return draft.value || colorToHex(props.modelValue);
}
</script>

<template>
  <div class="studio-color">
    <div class="studio-prop">
      <span v-if="label" class="studio-prop__label">{{ label }}</span>
      <label class="studio-color-trigger" :style="{ background: swatchBackground() }" title="系统拾色">
        <!-- 原生取色器铺满色块并透明：保留系统面板，又不必为它单独留一个突兀的输入框 -->
        <input type="color" :value="colorToHex(modelValue)" @input="onNativeColor" />
      </label>
      <div class="studio-prop__body">
        <input class="studio-input" :value="hexText()" spellcheck="false" @input="onHexInput" @blur="onHexBlur" />
        <!--
 色板按钮**不带 v-if 开关**：曾经写成 `showPalette?: boolean` + `!== false`，
            但 Vue 对 Boolean 类型的 prop 走布尔转换 —— 调用方不传时拿到的是 false 而不是
             undefined，于是这个按钮从来没渲染出来过。色板本来就是全模块唯一的取色入口，
             不需要可关，去掉开关比补一个默认值更不容易再踩同一个坑 
-->
        <button
          type="button"
          class="studio-icon-btn"
          :class="[{ 'is-active': open }]"
          title="色板与最近使用"
          @click="togglePalette"
        >
          <span class="i-lucide-palette" />
        </button>
        <span
          v-if="contrast"
          class="studio-color__contrast"
          :class="[`is-${contrast.normal}`]"
          :title="contrastTitle"
        >
          {{ contrast.label }}
          <em>{{ contrast.normal === 'fail' ? '未达标' : contrast.normal }}</em>
        </span>
      </div>
    </div>

    <div v-if="showOpacity()" class="studio-prop">
      <span class="studio-prop__label">透明度</span>
      <div class="studio-prop__body">
        <input class="studio-range" type="range" min="0" max="100" :value="opacityPercent()" @input="onOpacityInput" />
        <input
          class="studio-input studio-input--num"
          type="number"
          min="0"
          max="100"
          :value="opacityPercent()"
          @input="onOpacityInput"
        />
      </div>
    </div>

    <template v-if="open">
      <div class="studio-swatches">
        <button
          v-for="color in COLOR_SWATCHES"
          :key="color"
          type="button"
          class="studio-swatch"
          :class="[{ 'is-active': color.toLowerCase() === colorToHex(modelValue).toLowerCase() }]"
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
