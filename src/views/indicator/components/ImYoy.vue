<script setup lang="ts">
/**
 * 指标在线动态监测 — 同比/环比涨跌单元格
 * 依赖：../constants、../utils
 * 被依赖：指标卡、列表、详情、对标等所有涨跌展示位
 */
import { computed } from 'vue';
import { LAMP_META } from '../constants';
import { deltaTone, fmtNum } from '../utils';

const props = withDefaults(defineProps<{ value: number | null; dir?: number; suffix?: string }>(), {
  dir: 1,
  suffix: '%'
});

const tone = computed(() => (props.value === null ? 'flat' : deltaTone(props.value, props.dir)));

const color = computed(() => {
  if (tone.value === 'up') return LAMP_META.normal.color;
  if (tone.value === 'down') return LAMP_META.warn.color;
  return 'rgb(var(--base-text-color) / 0.65)';
});

const arrow = computed(() => {
  if (props.value === null || props.value === 0) return '';
  return props.value > 0 ? '↑' : '↓';
});

const text = computed(() => (props.value === null ? '--' : `${fmtNum(Math.abs(props.value))}${props.suffix}`));
</script>

<template>
  <span class="im-yoy" :style="{ color }">{{ arrow }} {{ text }}</span>
</template>

<style scoped>
.im-yoy {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
