<script setup lang="ts">
/**
 * 项目图表组件
 * 展示项目相关的统计图表
 * 包含：柱状图、饼图、趋势折线图
 */
import { ref, computed, onMounted, watch, onUnmounted } from 'vue';
import { NCard, NGrid, NGi, NSpin, NEmpty, NTabs, NTabPane } from 'naive-ui';

import * as echarts from 'echarts';
import type { TooltipComponentFormatterCallbackParameters } from 'echarts';
import type {
  ProjectStatusStats,
  ProjectTrendData,
  ProjectCategoryStats,
  ProjectProgressStats
} from '@/types/api/bi';

interface Props {
  statusData: ProjectStatusStats[];
  trendData: ProjectTrendData[];
  categoryData: ProjectCategoryStats[];
  progressData: ProjectProgressStats[];
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  statusData: () => [],
  trendData: () => [],
  categoryData: () => [],
  progressData: () => [],
  loading: false
});

// Chart DOM refs
const statusChartRef = ref<HTMLElement | null>(null);
const trendChartRef = ref<HTMLElement | null>(null);
const categoryChartRef = ref<HTMLElement | null>(null);
const progressChartRef = ref<HTMLElement | null>(null);

// Chart instances
let statusChart: echarts.ECharts | null = null;
let trendChart: echarts.ECharts | null = null;
let categoryChart: echarts.ECharts | null = null;
let progressChart: echarts.ECharts | null = null;

// Default colors
const defaultColors = ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4'];

// Tab value
const activeTab = ref('status');

// Initialize charts
function initCharts() {
  if (statusChartRef.value && !statusChart) {
    statusChart = echarts.init(statusChartRef.value);
  }
  if (trendChartRef.value && !trendChart) {
    trendChart = echarts.init(trendChartRef.value);
  }
  if (categoryChartRef.value && !categoryChart) {
    categoryChart = echarts.init(categoryChartRef.value);
  }
  if (progressChartRef.value && !progressChart) {
    progressChart = echarts.init(progressChartRef.value);
  }
}

// Status pie chart option
function getStatusChartOption(): echarts.EChartsOption {
  const data = props.statusData.map((item, index) => ({
    name: item.statusName,
    value: item.count,
    itemStyle: { color: item.color || defaultColors[index % defaultColors.length] }
  }));

  return {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      right: '5%',
      top: 'center',
      textStyle: { color: '#666', fontSize: 12 }
    },
    series: [
      {
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['35%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: { show: false },
        emphasis: {
          label: { show: true, fontSize: 14, fontWeight: 'bold' }
        },
        data
      }
    ]
  };
}

// Trend line chart option
function getTrendChartOption(): echarts.EChartsOption {
  const dates = props.trendData.map(item => item.date);
  const completed = props.trendData.map(item => item.completed);
  const active = props.trendData.map(item => item.active);
  const delayed = props.trendData.map(item => item.delayed);

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' }
    },
    legend: {
      data: ['已完成', '进行中', '延期'],
      bottom: 0,
      textStyle: { color: '#666' }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: dates,
      axisLine: { lineStyle: { color: '#e8e8e8' } },
      axisLabel: { color: '#666' }
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      splitLine: { lineStyle: { color: '#f0f0f0' } },
      axisLabel: { color: '#666' }
    },
    series: [
      {
        name: '已完成',
        type: 'line',
        smooth: true,
        data: completed,
        lineStyle: { width: 3 },
        itemStyle: { color: '#52c41a' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(82, 196, 26, 0.3)' },
            { offset: 1, color: 'rgba(82, 196, 26, 0.05)' }
          ])
        }
      },
      {
        name: '进行中',
        type: 'line',
        smooth: true,
        data: active,
        lineStyle: { width: 3 },
        itemStyle: { color: '#1890ff' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(24, 144, 255, 0.3)' },
            { offset: 1, color: 'rgba(24, 144, 255, 0.05)' }
          ])
        }
      },
      {
        name: '延期',
        type: 'line',
        smooth: true,
        data: delayed,
        lineStyle: { width: 3 },
        itemStyle: { color: '#ff4d4f' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(255, 77, 79, 0.3)' },
            { offset: 1, color: 'rgba(255, 77, 79, 0.05)' }
          ])
        }
      }
    ]
  };
}

// Category bar chart option
function getCategoryChartOption(): echarts.EChartsOption {
  const categories = props.categoryData.map(item => item.categoryName);
  const counts = props.categoryData.map(item => item.count);

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: categories,
      axisLine: { lineStyle: { color: '#e8e8e8' } },
      axisLabel: { color: '#666', rotate: 30 }
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      splitLine: { lineStyle: { color: '#f0f0f0' } },
      axisLabel: { color: '#666' }
    },
    series: [
      {
        type: 'bar',
        data: counts.map((count, index) => ({
          value: count,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: defaultColors[index % defaultColors.length] },
              { offset: 1, color: `${defaultColors[index % defaultColors.length]}88` }
            ]),
            borderRadius: [4, 4, 0, 0]
          }
        })),
        barWidth: '50%',
        label: {
          show: true,
          position: 'top',
          color: '#666',
          formatter: '{c}'
        }
      }
    ]
  };
}

// Progress bar chart option
function getProgressChartOption(): echarts.EChartsOption {
  const ranges = props.progressData.map(item => item.rangeName);
  const counts = props.progressData.map(item => item.count);

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: TooltipComponentFormatterCallbackParameters[]) => {
        const item = params[0];
        return `${item.name}<br/>项目数: ${item.value}`;
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'value',
      axisLine: { show: false },
      splitLine: { lineStyle: { color: '#f0f0f0' } },
      axisLabel: { color: '#666' }
    },
    yAxis: {
      type: 'category',
      data: ranges,
      axisLine: { lineStyle: { color: '#e8e8e8' } },
      axisLabel: { color: '#666' }
    },
    series: [
      {
        type: 'bar',
        data: counts.map((count, index) => ({
          value: count,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: defaultColors[index % defaultColors.length] },
              { offset: 1, color: `${defaultColors[index % defaultColors.length]}88` }
            ]),
            borderRadius: [0, 4, 4, 0]
          }
        })),
        barWidth: '60%',
        label: {
          show: true,
          position: 'right',
          color: '#666',
          formatter: '{c}'
        }
      }
    ]
  };
}

// Update charts
function updateCharts() {
  if (statusChart) {
    statusChart.setOption(getStatusChartOption());
  }
  if (trendChart) {
    trendChart.setOption(getTrendChartOption());
  }
  if (categoryChart) {
    categoryChart.setOption(getCategoryChartOption());
  }
  if (progressChart) {
    progressChart.setOption(getProgressChartOption());
  }
}

// Handle resize
function handleResize() {
  statusChart?.resize();
  trendChart?.resize();
  categoryChart?.resize();
  progressChart?.resize();
}

onMounted(() => {
  initCharts();
  updateCharts();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  statusChart?.dispose();
  trendChart?.dispose();
  categoryChart?.dispose();
  progressChart?.dispose();
  window.removeEventListener('resize', handleResize);
});

watch(
  () => [props.statusData, props.trendData, props.categoryData, props.progressData],
  () => {
    updateCharts();
  },
  { deep: true }
);
</script>

<template>
  <NCard title="项目统计" :bordered="false" style="border-radius: 12px;">
    <template #header-extra>
      <NTabs v-model:value="activeTab" type="line" size="small">
        <NTabPane name="status" tab="状态分布" />
        <NTabPane name="trend" tab="趋势分析" />
        <NTabPane name="category" tab="分类统计" />
        <NTabPane name="progress" tab="进度分布" />
      </NTabs>
    </template>

    <NSpin :show="loading">
      <div v-if="activeTab === 'status'" class="chart-wrapper">
        <NEmpty v-if="!statusData.length" description="暂无数据" />
        <div v-else ref="statusChartRef" class="chart-container" />
      </div>

      <div v-else-if="activeTab === 'trend'" class="chart-wrapper">
        <NEmpty v-if="!trendData.length" description="暂无数据" />
        <div v-else ref="trendChartRef" class="chart-container trend" />
      </div>

      <div v-else-if="activeTab === 'category'" class="chart-wrapper">
        <NEmpty v-if="!categoryData.length" description="暂无数据" />
        <div v-else ref="categoryChartRef" class="chart-container" />
      </div>

      <div v-else-if="activeTab === 'progress'" class="chart-wrapper">
        <NEmpty v-if="!progressData.length" description="暂无数据" />
        <div v-else ref="progressChartRef" class="chart-container" />
      </div>
    </NSpin>
  </NCard>
</template>

<style scoped>
.chart-wrapper {
  min-height: 320px;
}

.chart-container {
  width: 100%;
  height: 320px;
}

.chart-container.trend {
  height: 340px;
}

:deep(.n-card-header) {
  padding: 12px 16px;
}

:deep(.n-tabs-nav) {
  padding: 0;
}

:deep(.n-tab-pane) {
  padding: 16px 0;
}
</style>
