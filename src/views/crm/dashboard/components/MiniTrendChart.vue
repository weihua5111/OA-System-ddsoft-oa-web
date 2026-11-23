<script setup lang="ts">
/**
 * 统计趋势图组件 - mini版
 * @author chenweihua
 * @date 2026-04-24
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
// 20261123-chenweihua：深色适配——tooltip 配色跟随主系统明暗模式
import { useThemeStore } from '@/store/modules/theme';

const props = withDefaults(defineProps<Props>(), {
  label: '',
  loading: false,
  height: 80
});

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

interface TrendData {
  date: string;
  value: number;
}

interface Props {
  label?: string;
  series: { name: string; data: TrendData[]; color?: string }[];
  loading?: boolean;
  height?: number;
}

defineOptions({ name: 'MiniTrendChart' });

const themeStore = useThemeStore();

const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;

function initChart() {
  if (!chartRef.value) return;
  chartInstance = echarts.init(chartRef.value);
  updateChart();

  resizeObserver = new ResizeObserver(() => {
    chartInstance?.resize();
  });
  resizeObserver.observe(chartRef.value);
}

function updateChart() {
  if (!chartInstance) return;

  // 20261123-chenweihua：深色下 tooltip 换深底浅字，避免白底刺眼、与暗色卡片割裂
  const dark = themeStore.darkMode;
  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: dark ? 'rgba(44, 44, 46, 0.95)' : 'rgba(255, 255, 255, 0.95)',
      borderColor: dark ? 'rgba(255, 255, 255, 0.14)' : '#e2e8f0',
      borderWidth: 1,
      textStyle: { color: dark ? '#e5e5ea' : '#334155', fontSize: 12 },
      axisPointer: {
        type: 'line',
        lineStyle: { color: '#94a3b8', type: 'dashed' }
      }
    },
    grid: {
      top: 8,
      bottom: 4,
      left: 4,
      right: 4,
      containLabel: false
    },
    xAxis: {
      type: 'category',
      data: props.series[0]?.data.map(d => d.date) || [],
      boundaryGap: false,
      show: false
    },
    yAxis: {
      type: 'value',
      show: false
    },
    series: props.series.map(s => ({
      name: s.name,
      type: 'line',
      data: s.data.map(d => d.value),
      smooth: true,
      symbol: 'none',
      lineStyle: {
        width: 2,
        color: s.color || '#3b82f6'
      },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: `${s.color || '#3b82f6'}40` },
          { offset: 1, color: `${s.color || '#3b82f6'}00` }
        ])
      }
    }))
  };

  chartInstance.setOption(option, true);
}

onMounted(() => {
  initChart();
});

// 20261123-chenweihua：明暗切换时重绘 tooltip 配色（图表本体透明底，无需重建实例）
watch(
  () => themeStore.darkMode,
  () => updateChart()
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  chartInstance?.dispose();
  chartInstance = null;
  resizeObserver = null;
});
</script>

<template>
  <div :style="{ height: height + 'px' }" class="relative">
    <div v-if="loading" class="absolute inset-0 flex items-center justify-center rounded bg-gray-50 dark:bg-gray-800">
      <NSpin size="small" />
    </div>
    <div ref="chartRef" class="h-full w-full" :class="{ invisible: loading }"></div>
  </div>
</template>
