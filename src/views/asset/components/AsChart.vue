<script setup lang="ts">
// 20261219-chenweihua：资产模块图表容器（ECharts 按需入口 + ResizeObserver + 明暗主题联动）。
// 依赖：@/utils/echarts、@/store/modules/theme。被依赖：dashboard/report/finance 页。
// 约束：宽度随容器自适应、禁止拉伸变形（UI 规范 §8.1）；图表内最小字号 11px。
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { EChartsOption } from 'echarts';
import { useThemeStore } from '@/store/modules/theme';
import * as echarts from '@/utils/echarts';

const props = withDefaults(defineProps<{ option: EChartsOption; height?: number }>(), { height: 240 });

// 20261220-chenweihua：图表点击下钻（R-KPI-012），由页面决定跳到哪里，容器不关心业务。
const emit = defineEmits<{ chartClick: [params: unknown] }>();

const el = ref<HTMLDivElement | null>(null);
const themeStore = useThemeStore();
let chart: echarts.ECharts | null = null;
let observer: ResizeObserver | null = null;

function render(): void {
  if (!chart) return;
  chart.setOption(props.option, true);
}

onMounted(() => {
  if (!el.value) return;
  chart = echarts.init(el.value);
  chart.on('click', params => emit('chartClick', params));
  render();
  observer = new ResizeObserver(() => {
    chart?.resize();
  });
  observer.observe(el.value);
});

// 明暗切换后 CSS 变量才变，重新 setOption 才能拿到新配色
watch(
  () => themeStore.darkMode,
  () => {
    setTimeout(render, 60);
  }
);

watch(
  () => props.option,
  () => render(),
  { deep: true }
);

onBeforeUnmount(() => {
  observer?.disconnect();
  chart?.dispose();
  chart = null;
});
</script>

<template>
  <div ref="el" class="as-chart" :style="{ height: `${height}px` }" />
</template>

<style scoped>
.as-chart {
  width: 100%;
  min-width: 0;
}
</style>
