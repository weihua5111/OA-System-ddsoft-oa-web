<script setup lang="ts">
/**
 * OKR 8 周迷你折线图（sparkline）
 * 20261104-chenweihua:内部直接调用 buildSparklinePoints 几何函数，
 * 不自己重算坐标 —— 坐标逻辑统一收敛在 geometry.ts 便于单测。
 */
import { computed } from 'vue';
import { buildSparklinePoints } from '@/views/okr/utils/geometry';

const props = withDefaults(
  defineProps<{
    /** 折线数据点（通常 8 个，代表 8 周） */
    data: number[];
    /** 画布宽度 px */
    width?: number;
    /** 画布高度 px */
    height?: number;
    /** 折线颜色，默认主色 */
    color?: string;
  }>(),
  { width: 120, height: 36, color: 'var(--okr-primary)' }
);

/** 把点集转成 SVG polyline 的 points 属性串 */
const pointsStr = computed(() => {
  const pts = buildSparklinePoints(props.data, props.width, props.height);
  return pts.map(p => `${p.x},${p.y}`).join(' ');
});
</script>

<template>
  <svg :width="width" :height="height" :viewBox="`0 0 ${width} ${height}`" class="okr-sparkline" aria-hidden="true">
    <polyline
      v-if="pointsStr"
      :points="pointsStr"
      fill="none"
      :stroke="color"
      stroke-width="1.5"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
  </svg>
</template>

<style scoped>
.okr-sparkline {
  display: block;
  overflow: visible;
}
</style>
