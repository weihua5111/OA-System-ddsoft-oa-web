<script setup lang="ts">
// 20261218-chenweihua：会议中心轻量图表（柱状/环形），纯 SVG，不引入第二套图表库。
// 依赖：demo/theme。被依赖：dashboard（工作台已并入统计分析图表）。
// 约束：颜色只取主题语义变量与调用方传入的分类色；数据由页面传入，不在此造口径。
import { computed } from 'vue';
import { palette } from '../demo/theme';
import type { ChartDatum } from '../demo/types';

const props = withDefaults(
  defineProps<{
    type?: 'bars' | 'donut';
    data: ChartDatum[];
    height?: number;
    unit?: string;
  }>(),
  { type: 'bars', height: 200, unit: '' }
);

const maxValue = computed(() => Math.max(1, ...props.data.map(d => d.value)));
const total = computed(() => props.data.reduce((s, d) => s + d.value, 0) || 1);

const segments = computed(() => {
  let acc = 0;
  return props.data.map(d => {
    const from = acc / total.value;
    acc += d.value;
    const to = acc / total.value;
    return { ...d, from, to };
  });
});

function donutPath(from: number, to: number): string {
  const cx = 80;
  const cy = 80;
  const r = 60;
  const start = (from - 0.25) * 2 * Math.PI;
  const end = (to - 0.25) * 2 * Math.PI - 0.001;
  const x1 = cx + r * Math.cos(start);
  const y1 = cy + r * Math.sin(start);
  const x2 = cx + r * Math.cos(end);
  const y2 = cy + r * Math.sin(end);
  const large = to - from > 0.5 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
}
</script>

<template>
  <div class="mc-chart" :style="{ height: `${height}px` }">
    <div v-if="type === 'bars'" class="bars-wrap">
      <div v-for="d in data" :key="d.label" class="bar-row">
        <span class="bar-label">{{ d.label }}</span>
        <div class="bar-track">
          <div
            class="bar-fill"
            :style="{ width: `${(d.value / maxValue) * 100}%`, background: d.color || palette.blue }"
          />
        </div>
        <strong class="bar-value">{{ d.value }}{{ unit }}</strong>
      </div>
    </div>

    <div v-else class="donut-wrap">
      <svg viewBox="0 0 160 160" class="donut-svg">
        <path v-for="d in segments" :key="d.label" :d="donutPath(d.from, d.to)" :fill="d.color || palette.teal" />
        <circle cx="80" cy="80" r="36" class="donut-hole" />
        <text x="80" y="84" text-anchor="middle" class="donut-total">{{ total }}</text>
      </svg>
      <div class="donut-list">
        <div v-for="d in data" :key="d.label" class="donut-row">
          <span class="dot" :style="{ background: d.color || palette.teal }" />
          <span class="donut-label">{{ d.label }}</span>
          <strong>{{ d.value }}</strong>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mc-chart {
  width: 100%;
}
.donut-wrap {
  display: flex;
  align-items: center;
  gap: 16px;
  height: 100%;
}
.donut-svg {
  width: 150px;
  height: 150px;
  flex: 0 0 150px;
}
.donut-hole {
  fill: var(--mc-surface);
}
.donut-total {
  fill: var(--mc-text);
  font-size: 20px;
  font-weight: 600;
}
.donut-list {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.donut-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: 0 0 auto;
}
.donut-label {
  flex: 1;
  min-width: 0;
  color: var(--mc-muted);
}
.bars-wrap {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
  height: 100%;
}
.bar-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bar-label {
  width: 64px;
  flex: 0 0 64px;
  font-size: 12px;
  color: var(--mc-muted);
}
.bar-track {
  flex: 1;
  height: 8px;
  border-radius: 4px;
  background: var(--mc-hover);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: 4px;
}
.bar-value {
  width: 44px;
  flex: 0 0 44px;
  text-align: right;
  font-size: 12px;
  color: var(--mc-text);
}
</style>
