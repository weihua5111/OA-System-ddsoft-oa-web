<script setup lang="ts">
/**
 * OKR 进度环（SVG circle + stroke-dasharray）
 * 20261010-chenweihua:不用<progress> 也不用 conic-gradient ——
 * 二者在 Safari/Chrome 的对齐与圆角表现不一致；dasharray 从 12 点方向顺时针填充是唯一稳态。
 */
import { computed } from 'vue';
import { calcCircumference, calcDashOffset } from '@/views/okr/utils/geometry';

const props = withDefaults(
  defineProps<{
    /** 进度0-100，内部 clamp，>100 按 100 渲染 */
    value: number;
    /** 环直径（px） */
    size?: number;
    /** 环线宽（px） */
    strokeWidth?: number;
    /** 主色；缺省取主题主色 */
    color?: string;
    /** 中心是否显示百分比数值 */
    showValue?: boolean;
    /** 中心副文案 */
    label?: string;
    /** 自定义中心文本；给了则忽略 showValue */
    valueText?: string;
  }>(),
  { size: 120, strokeWidth: 10, color: '', showValue: true, label: '', valueText: '' }
);

const radius = computed(() => (props.size - props.strokeWidth) / 2);
const center = computed(() => props.size / 2);
const circumference = computed(() => calcCircumference(radius.value));
const dashOffset = computed(() => calcDashOffset({ circumference: circumference.value, value: props.value }));
const stroke = computed(() => props.color || 'var(--okr-primary)');
const centerText = computed(
  () => props.valueText || (props.showValue ? `${Math.round(Math.min(Math.max(props.value, 0), 100))}%` : '')
);
</script>

<template>
  <div class="okr-progress-ring" :style="{ width: `${size}px` }">
    <svg
      class="okr-progress-ring__svg"
      :width="size"
      :height="size"
      :viewBox="`0 0 ${size} ${size}`"
      role="img"
      :aria-label="`完成率 ${centerText}`"
    >
      <circle
        class="okr-progress-ring__track"
        :cx="center"
        :cy="center"
        :r="radius"
        fill="none"
        :stroke-width="strokeWidth"
      />
      <circle
        class="okr-progress-ring__bar"
        :cx="center"
        :cy="center"
        :r="radius"
        fill="none"
        :stroke="stroke"
        :stroke-width="strokeWidth"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dashOffset"
        :transform="`rotate(-90 ${center} ${center})`"
      />
    </svg>
    <div class="okr-progress-ring__center">
      <strong v-if="centerText" class="okr-progress-ring__value">{{ centerText }}</strong>
      <span v-if="label" class="okr-progress-ring__label">{{ label }}</span>
    </div>
  </div>
</template>

<style scoped>
.okr-progress-ring {
  position: relative;
  display: inline-flex;
}

.okr-progress-ring__svg {
  display: block;
}

.okr-progress-ring__track {
  stroke: var(--okr-surface-muted);
}

.okr-progress-ring__bar {
  transition: stroke-dashoffset 0.4s ease;
}

.okr-progress-ring__center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  pointer-events: none;
}

.okr-progress-ring__value {
  font-size: var(--okr-font-ring-value-size);
  line-height: var(--okr-font-ring-value-line);
  font-weight: var(--okr-font-ring-value-weight);
  color: var(--okr-text);
  font-variant-numeric: tabular-nums;
}

.okr-progress-ring__label {
  font-size: 11px;
  line-height: var(--okr-font-micro-line);
  color: var(--okr-text-tertiary);
}
</style>
