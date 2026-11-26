<script setup lang="ts">
// 20261127-chenweihua：甘特时间刻度头（双行：月/日、月/周、年/月），随缩放档位重算
import { computed } from 'vue';
import dayjs from 'dayjs';
import { buildScale, xOf } from './model';
import type { GanttZoom } from './model';

const props = defineProps<{
  zoom: GanttZoom;
  rangeStart: string;
  totalDays: number;
}>();

const scale = computed(() => buildScale(props.rangeStart, props.totalDays, props.zoom));
const width = computed(() => scale.value.bottom.reduce((acc, t) => Math.max(acc, t.x + t.width), 0));
const todayX = computed(() => {
  const x = xOf(dayjs().format('YYYY-MM-DD'), props.rangeStart, props.zoom);
  return x >= 0 && x <= width.value ? x : null;
});
</script>

<template>
  <svg class="gt-scale" :width="width" :height="44">
    <g>
      <template v-for="(t, i) in scale.top" :key="`t${i}`">
        <rect :x="t.x" y="0" :width="t.width" :height="22" class="gt-scale-cell" />
        <text :x="t.x + 6" y="15" class="gt-scale-text">{{ t.label }}</text>
      </template>
      <template v-for="(t, i) in scale.bottom" :key="`b${i}`">
        <rect :x="t.x" y="22" :width="t.width" :height="22" class="gt-scale-cell" />
        <text :x="t.x + t.width / 2" y="37" text-anchor="middle" class="gt-scale-text">{{ t.label }}</text>
      </template>
    </g>
    <g v-if="todayX != null">
      <line :x1="todayX" y1="22" :x2="todayX" y2="44" class="gt-today-line" />
      <text :x="todayX + 3" y="37" class="gt-today-text">今</text>
    </g>
  </svg>
</template>

<style scoped>
.gt-scale {
  display: block;
  flex: none;
  background: rgb(var(--container-bg-color));
}
.gt-scale-cell {
  fill: transparent;
  stroke: rgb(var(--base-text-color) / 0.08);
  stroke-width: 1;
}
.gt-scale-text {
  font-size: 11px;
  fill: rgb(var(--base-text-color) / 0.72);
  user-select: none;
}
.gt-today-line {
  stroke: rgb(var(--error-color) / 0.7);
  stroke-width: 1.5;
}
.gt-today-text {
  font-size: 10px;
  fill: rgb(var(--error-color));
  user-select: none;
}
</style>
