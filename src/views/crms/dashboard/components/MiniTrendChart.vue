<script setup lang="ts">
/**
 * 工作台迷你趋势图（/crm/dashboard 版式移植）
 *
 * 从 src/views/crm/dashboard/components/MiniTrendChart.vue 移植到 crms 域，
 * 组件本身不绑定任何数据源 —— 序列由调用方从 /crms/stat/** 的真实月度值组装，
 * 不引入旧 CRM 的 mockData。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NSpin } from 'naive-ui';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useThemeStore } from '@/store/modules/theme';

interface TrendData {
  date: string;
  value: number;
}

interface Props {
  series: { name: string; data: TrendData[]; color?: string }[];
  loading?: boolean;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  height: 80
});

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

defineOptions({ name: 'CrmMiniTrendChart' });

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

watch(
  () => themeStore.darkMode,
  () => updateChart()
);

watch(
  () => props.series,
  () => updateChart(),
  { deep: true }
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
    <div v-if="loading" class="absolute inset-0 flex items-center justify-center rounded bg-[var(--crm-surface-muted)]">
      <NSpin size="small" />
    </div>
    <div ref="chartRef" class="h-full w-full" :class="{ invisible: loading }"></div>
  </div>
</template>
