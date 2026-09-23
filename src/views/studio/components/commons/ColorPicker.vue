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
 * 约束：
 *   1. **全模块唯一的颜色入口**。填充、描边、文字、画布背景、渐变色标都必须用它 ——
 *      各处自己写一个 `input[type=color]`，「最近使用颜色」就会被割裂成互不可见的几份。
 *   2. 透明度优先走独立字段（types/paint 填充）；调用方不传 opacity 时写入色串 alpha，
 *      避免画板底色 / 工作区色无处挂透明度。
 *   3. 色号输入框的非法值**不回写**：只有解析成功才 emit，
 *      否则输入框会在打字过程中被清空，用户永远输不完一个六位色号。
 *   4. 色板区做成「就地展开」而不是浮层：属性面板本身可滚动且带裁剪，
 *      浮层会被裁掉一半；就地展开没有层级与定位问题，键盘可达性也更好。
 */

import { computed, ref } from 'vue';
import {
  COLOR_SWATCHES,
  colorToHex,
  formatCssColor,
  parseColor
} from '../../core/paint';
import {
  commitColorText,
  displayColorText,
  nextColorFormat,
  type ColorFormatId
} from '../../core/colorFormat';
import { isEyeDropperSupported, pickScreenColor } from '../../core/eyedropper';
import { contrastReport } from '../../core/contrast';
import { usePrefsStore } from '../../stores/prefs';

const props = defineProps<{
  /** 颜色值（CSS 可解析字符串）。非 hex 输入原样保存，回显时自动降级 */
  modelValue: string;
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
}>();

defineOptions({ name: 'StudioColorPicker' });

const prefs = usePrefsStore();
const open = ref(false);
/** 输入框的草稿值。只有解析成功才提交，避免半成品色号污染节点数据 */
const draft = ref('');
/** 展示格式；会话内本地，不落盘。20260923-chenweihua */
const format = ref<ColorFormatId>('hex');
const eyedropBusy = ref(false);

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

const eyedropTitle = computed(() => {
  if (!isEyeDropperSupported()) return '当前浏览器不支持吸管取色';
  return eyedropBusy.value ? '取色中…' : '吸管取色';
});

function swatchBackground() {
  const alpha = effectiveOpacity.value;
  const parsed = parseColor(props.modelValue);
  if (!parsed) return props.modelValue;
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${Math.round(alpha * 1000) / 1000})`;
}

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

function onOpacityInput(event: Event) {
  const target = event.target as HTMLInputElement;
  const value = Number(target.value) / 100;
  if (!Number.isFinite(value)) return;
  const next = Math.min(1, Math.max(0, value));
  if (hasOpacityProp.value) {
    emit('update:opacity', next);
    return;
  }
  const parsed = parseColor(props.modelValue);
  if (!parsed) return;
  commit(formatCssColor({ ...parsed, a: next }));
}

function onNativeColor(event: Event) {
  const hex = (event.target as HTMLInputElement).value;
  if (hasOpacityProp.value) {
    pick(hex);
    return;
  }
  const parsed = parseColor(hex);
  if (!parsed) {
    pick(hex);
    return;
  }
  pick(formatCssColor({ ...parsed, a: effectiveOpacity.value }));
}

function opacityPercent(): number {
  return Math.round(effectiveOpacity.value * 100);
}

function togglePalette() {
  open.value = !open.value;
}

function cycleFormat() {
  format.value = nextColorFormat(format.value);
  draft.value = '';
}

function colorText(): string {
  return draft.value || displayColorText(props.modelValue, format.value);
}

async function onEyedrop() {
  if (eyedropBusy.value || !isEyeDropperSupported()) return;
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
  <div class="studio-color">
    <div class="studio-prop studio-prop--color">
      <span v-if="label" class="studio-prop__label">{{ label }}</span>
      <label class="studio-color-trigger" title="系统拾色">
        <span class="studio-color-trigger__fill" :style="{ background: swatchBackground() }" />
        <input type="color" :value="colorToHex(modelValue)" @input="onNativeColor" />
      </label>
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
          :value="colorText()"
          spellcheck="false"
          @input="onColorInput"
          @blur="onColorBlur"
        />
        <button
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': eyedropBusy }"
          :title="eyedropTitle"
          :disabled="!isEyeDropperSupported() || eyedropBusy"
          @click="onEyedrop"
        >
          <span class="i-lucide-pipette" />
        </button>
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

    <!-- 透明度单独一行：与色号/吸管同排会在 280 栏宽下裁切滑块。20260923-chenweihua -->
    <div class="studio-prop studio-prop--alpha">
      <span class="studio-prop__label">透明</span>
      <div class="studio-prop__body">
        <input
          class="studio-range studio-range--alpha"
          type="range"
          min="0"
          max="100"
          :value="opacityPercent()"
          :title="`透明度 ${opacityPercent()}%`"
          @input="onOpacityInput"
        />
        <input
          class="studio-input studio-input--num studio-input--alpha"
          type="number"
          min="0"
          max="100"
          :value="opacityPercent()"
          title="透明度 %"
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
