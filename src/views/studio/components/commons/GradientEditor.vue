<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 渐变编辑器：多色标 + 增删 + 位置可调 + 方向可调（用户需求第 3 条）。
 *
 * 依赖：core/paint.ts、components/commons/ColorPicker.vue
 * 被依赖：components/panels/{BackgroundPanel,StylePanel}.vue
 * 约束：
 *   1. 色标**统一按 pos 升序**保存与提交。CSS 要求停靠点非递减，
 *      乱序数组会被浏览器自行修正，表现为「改了色标但渐变不跟着变」，
 *      而数据看着又是对的 —— 这类问题极难查。
 *   2. 至少保留两个色标：只剩一个时渐变退化成纯色，用户会认为渐变坏了。
 *   3. 方向角直接就是 CSS `linear-gradient` 的角度（0=向上，90=向右），
 *      不做 Figma 式换算。换算是长期的出错点：只要有一处忘了换算，
 *      设计态与预览态的方向就会不一致（文档 02 §2.2 的原注释把它写反了，此处更正）。
 *   4. 预览条上点击新增色标时，新色标取**插值色**而不是随手给一个红：
 *      插值色让渐变在加入色标前后视觉连续，用户才敢随手加。
 */

import { computed, ref } from 'vue';
import type { GradientStop } from '../../types/paint';
import { sampleGradient, stopsToCss } from '../../core/paint';
import { GRADIENT_PRESETS, type GradientPreset } from '../../core/gradientPresets';
import ColorPicker from './ColorPicker.vue';

const props = defineProps<{
  modelValue: GradientStop[];
  /** 渐变类型。radial 不显示方向控件 */
  mode: 'linear' | 'radial';
  /** 线性渐变角度（CSS 角度：0=向上，90=向右） */
  angle?: number;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: GradientStop[]): void;
  (e: 'update:angle', value: number): void;
}>();

defineOptions({ name: 'StudioGradientEditor' });

/** 当前正在编辑的色标下标。始终指向**排序后**的数组 */
const activeIndex = ref(0);

const sortedStops = computed(() => [...props.modelValue].sort((a, b) => a.pos - b.pos));

/** 有效的活动下标：删完之后可能越界，读的时候统一收敛，避免渲染出 undefined */
const active = computed(() => Math.min(activeIndex.value, Math.max(sortedStops.value.length - 1, 0)));

const activeStop = computed<GradientStop | null>(() => sortedStops.value[active.value] ?? null);

const previewCss = computed(() => {
  const stops = stopsToCss(sortedStops.value);
  if (props.mode === 'radial') return `radial-gradient(circle, ${stops})`;
  return `linear-gradient(${props.angle ?? 0}deg, ${stops})`;
});

/** 方向预设。用 CSS 角度：上 0、右 90、下 180、左 270，顺时针递增 */
const ANGLE_PRESETS: { angle: number; icon: string; title: string }[] = [
  { angle: 0, icon: 'i-lucide-arrow-up', title: '向上 0°' },
  { angle: 45, icon: 'i-lucide-arrow-up-right', title: '右上 45°' },
  { angle: 90, icon: 'i-lucide-arrow-right', title: '向右 90°' },
  { angle: 135, icon: 'i-lucide-arrow-down-right', title: '右下 135°' },
  { angle: 180, icon: 'i-lucide-arrow-down', title: '向下 180°' },
  { angle: 225, icon: 'i-lucide-arrow-down-left', title: '左下 225°' },
  { angle: 270, icon: 'i-lucide-arrow-left', title: '向左 270°' },
  { angle: 315, icon: 'i-lucide-arrow-up-left', title: '左上 315°' }
];

/** 提交前统一排序，保证数据层始终是非递减的（见文件头约束 1） */
function commit(stops: GradientStop[]) {
  emit(
    'update:modelValue',
    [...stops].sort((a, b) => a.pos - b.pos)
  );
}

/** 在预览条上点击：于该位置插入一个「插值色」色标 */
function onBarClick(event: MouseEvent) {
  const el = event.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0) return;
  const pos = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  // 位置上已经有色标时不再叠加：两个同位置色标在 CSS 里是硬切，用户以为是 bug
  if (sortedStops.value.some(stop => Math.abs(stop.pos - pos) < 0.005)) {
    activeIndex.value = sortedStops.value.findIndex(stop => Math.abs(stop.pos - pos) < 0.005);
    return;
  }
  const next = [...sortedStops.value, { pos, color: sampleGradient(sortedStops.value, pos) }];
  commit(next);
  activeIndex.value = next.findIndex(stop => stop.pos === pos);
}

function selectStop(index: number) {
  activeIndex.value = index;
}

function patchActive(patch: Partial<GradientStop>) {
  const current = activeStop.value;
  if (!current) return;
  const next = sortedStops.value.map(stop => (stop === current ? { ...stop, ...patch } : stop));
  commit(next);
}

function onStopColor(color: string) {
  patchActive({ color });
}

/** 位置以百分数输入，内部统一转成 0~1 */
function onStopPos(event: Event) {
  const value = Number((event.target as HTMLInputElement).value) / 100;
  if (!Number.isFinite(value)) return;
  patchActive({ pos: Math.min(1, Math.max(0, value)) });
}

/** 新增色标：插在预览条正中，取该处的插值色 */
function addStop() {
  const pos = 0.5;
  const color = sampleGradient(sortedStops.value, pos);
  const next = [...sortedStops.value, { pos, color }];
  commit(next);
  activeIndex.value = next.findIndex(stop => stop.pos === pos);
}

/** 删除色标。剩两个时按钮禁用而不是静默不执行 —— 后者会被当成点击失效 */
function removeStop() {
  if (sortedStops.value.length <= 2) return;
  const next = sortedStops.value.filter((_stop, index) => index !== active.value);
  commit(next);
  activeIndex.value = Math.max(0, active.value - 1);
}

function onAngleInput(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  emit('update:angle', value);
}

/** 角度数值取整显示：滑块与输入框都吃整数，回显小数会让两边不一致 */
function angleValue(): number {
  return Math.round(props.angle ?? 0);
}

/** 当前模式可用的预设（线性/径向分开，避免误切类型）。20260923-chenweihua */
const visiblePresets = computed(() => GRADIENT_PRESETS.filter(item => item.mode === props.mode));

function presetCss(preset: GradientPreset): string {
  const stops = stopsToCss(preset.stops);
  if (preset.mode === 'radial') return `radial-gradient(circle, ${stops})`;
  return `linear-gradient(${preset.angle}deg, ${stops})`;
}

function applyPreset(preset: GradientPreset) {
  commit(preset.stops.map(stop => ({ ...stop })));
  if (preset.mode === 'linear') emit('update:angle', preset.angle);
  activeIndex.value = 0;
}
</script>

<template>
  <div class="studio-gradient">
    <div v-if="visiblePresets.length" class="studio-gradient__presets" aria-label="渐变预设">
      <button
        v-for="preset in visiblePresets"
        :key="preset.id"
        type="button"
        class="studio-gradient__preset"
        :style="{ background: presetCss(preset) }"
        :title="preset.label"
        @click="applyPreset(preset)"
      />
    </div>

    <div class="studio-gradient__bar" :style="{ background: previewCss }" title="点击此处新增色标" @click="onBarClick">
      <button
        v-for="(stop, index) in sortedStops"
        :key="`stop-${index}-${stop.pos}`"
        type="button"
        class="studio-gradient__stop"
        :class="[{ 'is-active': index === active }]"
        :aria-pressed="index === active"
        :style="{ left: `${stop.pos * 100}%`, background: stop.color }"
        :title="`${Math.round(stop.pos * 100)}%`"
        @click.stop="selectStop(index)"
      />
    </div>

    <template v-if="activeStop">
      <div class="studio-prop">
        <span class="studio-prop__label">色标位置</span>
        <div class="studio-prop__body">
          <input
            class="studio-range"
            type="range"
            min="0"
            max="100"
            :value="Math.round(activeStop.pos * 100)"
            @input="onStopPos"
          />
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="100"
            :value="Math.round(activeStop.pos * 100)"
            @input="onStopPos"
          />
        </div>
      </div>

      <ColorPicker :model-value="activeStop.color" @update:model-value="onStopColor" />
    </template>

    <div class="studio-btn-row">
      <button type="button" class="studio-icon-btn" title="新增色标" @click="addStop">
        <span class="i-lucide-plus" />
      </button>
      <button
        type="button"
        class="studio-icon-btn"
        title="删除当前色标"
        :disabled="sortedStops.length <= 2"
        @click="removeStop"
      >
        <span class="i-lucide-minus" />
      </button>
    </div>
    <p v-if="sortedStops.length <= 2" class="studio-panel__hint">渐变至少需要两个色标。</p>

    <template v-if="mode === 'linear'">
      <div class="studio-prop">
        <span class="studio-prop__label">方向</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            step="15"
            :value="angleValue()"
            @input="onAngleInput"
          />
        </div>
      </div>
      <div class="studio-btn-row">
        <button
          v-for="preset in ANGLE_PRESETS"
          :key="preset.angle"
          type="button"
          class="studio-icon-btn"
          :class="[{ 'is-active': preset.angle === angleValue() }]"
          :aria-pressed="preset.angle === angleValue()"
          :title="preset.title"
          @click="emit('update:angle', preset.angle)"
        >
          <span :class="preset.icon" />
        </button>
      </div>
    </template>
  </div>
</template>
