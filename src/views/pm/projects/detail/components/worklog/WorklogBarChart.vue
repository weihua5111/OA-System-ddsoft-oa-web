<script setup lang="ts">
// 20261127-chenweihua：工时统计柱状图——按人/按类型两处复用；
// 色值运行时解析主题三元组，明暗切换重绘，不硬编码分类色。
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useThemeStore } from '@/store/modules/theme';
import * as echarts from '@/utils/echarts';

const props = withDefaults(defineProps<{ names: string[]; values: number[]; colorVar?: string }>(), {
  colorVar: '--primary-color'
});

const themeStore = useThemeStore();
const chartRef = ref<HTMLDivElement | null>(null);
let chart: echarts.ECharts | null = null;
let observer: ResizeObserver | null = null;

function cssValue(varName: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || 'inherit';
}

function themeColor(varName: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return raw ? `rgb(${raw})` : 'rgb(128 128 128)';
}

function render() {
  if (!chart) return;
  chart.setOption(
    {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v: unknown) => `${Number(v ?? 0)} h`
      },
      grid: { left: 8, right: 16, top: 28, bottom: 8, containLabel: true },
      xAxis: {
        type: 'category',
        data: props.names,
        axisLabel: {
          fontSize: 11,
          color: cssValue('--text-2'),
          interval: 0,
          rotate: props.names.length > 6 ? 30 : 0
        },
        axisLine: { lineStyle: { color: cssValue('--line-color') } },
        axisTick: { show: false }
      },
      yAxis: {
        type: 'value',
        axisLabel: { fontSize: 11, color: cssValue('--text-3') },
        splitLine: { lineStyle: { color: cssValue('--line-color') } }
      },
      series: [
        {
          type: 'bar',
          data: props.values,
          barMaxWidth: 28,
          itemStyle: { color: themeColor(props.colorVar), borderRadius: [3, 3, 0, 0] },
          label: { show: true, position: 'top', fontSize: 11, color: cssValue('--text-2') }
        }
      ]
    },
    true
  );
}

function init() {
  if (!chartRef.value) return;
  const { clientWidth, clientHeight } = chartRef.value;
  if (!clientWidth || !clientHeight) return;
  chart = echarts.init(chartRef.value);
  render();
  observer = new ResizeObserver(() => chart?.resize());
  observer.observe(chartRef.value);
}

onMounted(() => nextTick(() => init()));

onBeforeUnmount(() => {
  observer?.disconnect();
  chart?.dispose();
  chart = null;
  observer = null;
});

watch(
  () => [props.names, props.values],
  () => nextTick(() => (chart ? render() : init())),
  { deep: true }
);
watch(
  () => themeStore.darkMode,
  () => nextTick(() => render())
);
</script>

<template>
  <div ref="chartRef" class="wl-bar-chart" />
</template>

<style scoped>
.wl-bar-chart {
  width: 100%;
  height: 220px;
}
</style>
