<script setup lang="ts">
/**
 * 统计趋势图组件 - mini版
 * @author chenweihua
 * @date 2026-04-24
 */
import { ref, onMounted, onBeforeUnmount } from 'vue';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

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

const props = withDefaults(defineProps<Props>(), {
  label: '',
  loading: false,
  height: 80
});

defineOptions({ name: 'MiniTrendChart' });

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

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderColor: '#e2e8f0',
      borderWidth: 1,
      textStyle: { color: '#334155', fontSize: 12 },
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
          { offset: 0, color: (s.color || '#3b82f6') + '40' },
          { offset: 1, color: (s.color || '#3b82f6') + '00' }
        ])
      }
    }))
  };

  chartInstance.setOption(option, true);
}

onMounted(() => {
  initChart();
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  chartInstance?.dispose();
  chartInstance = null;
  resizeObserver = null;
});
</script>

<template>
  <div :style="{ height: height + 'px' }" class="relative">
    <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-gray-50 dark:bg-gray-800 rounded">
      <n-spin size="small" />
    </div>
    <div ref="chartRef" class="h-full w-full" :class="{ 'invisible': loading }"></div>
  </div>
</template>
