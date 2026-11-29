<script setup lang="ts">
// 20261127-chenweihua：echarts 容器——ResizeObserver 同时盯宽高，option 变化整体重绘
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as echarts from '@/utils/echarts';

const props = withDefaults(defineProps<{ option: echarts.EChartsOption; height?: number }>(), { height: 240 });

const el = ref<HTMLDivElement | null>(null);
let chart: echarts.ECharts | null = null;
let observer: ResizeObserver | null = null;

onMounted(() => {
  if (!el.value) return;
  chart = echarts.init(el.value);
  chart.setOption(props.option);
  observer = new ResizeObserver(() => chart?.resize());
  observer.observe(el.value);
});

watch(
  () => props.option,
  option => chart?.setOption(option, true)
);

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  chart?.dispose();
  chart = null;
});
</script>

<template>
  <div ref="el" class="pm-chart" :style="{ height: `${height}px` }" />
</template>

<style scoped>
.pm-chart {
  width: 100%;
  min-width: 0;
}
</style>
