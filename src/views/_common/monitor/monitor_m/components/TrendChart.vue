<script setup lang="ts">
/**
 * 趋势图表组件 - Trend Chart
 *
 * 功能：
 * 1. 多指标趋势显示
 * 2. 实时数据更新
 * 3. 支持CPU、内存、线程等多指标
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { computed, defineOptions, onMounted, onUnmounted, ref, watch } from 'vue';
import { NCard, NGi, NGrid, NSpace, NSpin, NStatistic, NTag } from 'naive-ui';
import * as echarts from '@/utils/echarts';

export interface TrendMetrics {
  label: string;
  value: number;
  unit?: string;
  color?: string;
  history?: number[];
}

export interface TrendData {
  metrics: TrendMetrics[];
  timeLabels?: string[];
  title?: string;
}

const props = defineProps<{
  data?: TrendData;
  loading?: boolean;
  height?: string;
  showLegend?: boolean;
}>();

defineOptions({ name: 'TrendChart' });

// 默认图表高度
const chartHeight = computed(() => props.height || '280px');

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

// 默认指标颜色
const defaultColors = [
  '#1890ff', // 蓝色 - 线程
  '#52c41a', // 绿色 - 内存
  '#faad14', // 橙色 - CPU
  '#722ed1', // 紫色 - 连接
  '#f5222d', // 红色 - 错误
  '#13c2c2' // 青色 - 其他
];

// 时间标签
const timeLabels = computed(() => {
  if (props.data?.timeLabels?.length) {
    return props.data.timeLabels;
  }
  // 生成最近24小时标签
  const labels: string[] = [];
  const now = new Date();
  for (let i = 23; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 60 * 60 * 1000);
    labels.push(`${String(time.getHours()).padStart(2, '0')}:00`);
  }
  return labels;
});

// 初始化图表
function initChart() {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

// 更新图表
function updateChart() {
  if (!chartInstance) return;

  const metrics = props.data?.metrics || [];
  if (metrics.length === 0) {
    // 使用默认数据
    const defaultData = getDefaultData();
    renderChart(defaultData);
    return;
  }

  renderChart(metrics);
}

// 渲染图表
function renderChart(metrics: TrendMetrics[]) {
  if (!chartInstance) return;

  const series = metrics.map((metric, index) => ({
    name: metric.label,
    type: 'line' as const,
    smooth: true,
    symbol: 'circle',
    symbolSize: 4,
    yAxisIndex: index,
    itemStyle: {
      color: metric.color || defaultColors[index % defaultColors.length]
    },
    areaStyle: {
      color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: `${metric.color || defaultColors[index % defaultColors.length]}40` },
        { offset: 1, color: `${metric.color || defaultColors[index % defaultColors.length]}05` }
      ])
    },
    data: metric.history?.slice(-24) || Array(24).fill(metric.value)
  }));

  // 确保数据长度一致
  while (series.some(s => (s.data as number[]).length < 24)) {
    series.forEach(s => {
      if ((s.data as number[]).length < 24) {
        (s.data as number[]).unshift(0);
      }
    });
  }

  // 创建Y轴
  const yAxis = series.map((_, index) => ({
    type: 'value' as const,
    name: metrics[index]?.label || '',
    nameTextStyle: {
      fontSize: 10
    },
    position: (index === 0 ? 'left' : 'right') as 'left' | 'right',
    offset: index > 1 ? (index - 1) * 60 : 0,
    axisLabel: {
      fontSize: 10
    },
    splitLine: {
      show: index === 0
    }
  }));

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      },
      formatter: (params: any) => {
        let result = `${params[0].name}<br/>`;
        params.forEach((item: any) => {
          const metric = metrics.find(m => m.label === item.seriesName);
          const unit = metric?.unit || '';
          result += `${item.marker} ${item.seriesName}: ${item.value}${unit}<br/>`;
        });
        return result;
      }
    },
    legend: {
      data: metrics.map(m => m.label),
      top: 0,
      show: props.showLegend !== false,
      textStyle: {
        fontSize: 11
      }
    },
    grid: {
      left: '3%',
      right: (props.data?.metrics?.length ?? 0) > 1 ? '8%' : '4%',
      bottom: '3%',
      top: props.showLegend !== false ? '25px' : '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: timeLabels.value,
      axisLabel: {
        interval: 5,
        fontSize: 10
      }
    },
    yAxis,
    series
  };

  chartInstance.setOption(option);
}

// 获取默认数据
function getDefaultData(): TrendMetrics[] {
  return [
    {
      label: '线程数',
      value: 120,
      unit: '',
      color: '#1890ff',
      history: Array(24)
        .fill(0)
        .map(() => Math.floor(Math.random() * 50) + 100)
    },
    {
      label: '内存(MB)',
      value: 2048,
      unit: 'MB',
      color: '#52c41a',
      history: Array(24)
        .fill(0)
        .map(() => Math.floor(Math.random() * 512) + 1792)
    }
  ];
}

// 窗口大小变化时调图表实例
function handleResize() {
  if (chartInstance) {
    chartInstance.resize();
  }
}

// 监听数据变化
watch(
  () => props.data,
  () => {
    updateChart();
  },
  { deep: true }
);

// 生命周期
onMounted(() => {
  initChart();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  if (chartInstance) {
    chartInstance.dispose();
    chartInstance = null;
  }
});
</script>

<template>
  <NCard title="资源趋势图" size="small">
    <template #header-extra>
      <NSpace :size="12">
        <NTag v-for="(metric, index) in data?.metrics || []" :key="index" type="default" size="small" :bordered="false">
          <span :style="{ color: metric.color || defaultColors[index % defaultColors.length] }">
            {{ metric.label }}: {{ metric.value }}{{ metric.unit || '' }}
          </span>
        </NTag>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <div ref="chartRef" :style="{ width: '100%', height: chartHeight }"></div>
    </NSpin>
  </NCard>
</template>

<style scoped></style>
