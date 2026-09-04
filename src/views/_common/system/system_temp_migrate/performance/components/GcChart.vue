<script setup lang="ts">
/**
 * GC图表组件 - GC Chart
 *
 * 功能： * 1. GC次数趋势曲线图 * 2. GC时间趋势曲线图 * 3. 实时数据更新
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, ref, watch, onMounted, onUnmounted } from 'vue';
import { NSpin, NTag, NSpace } from 'naive-ui';

import * as echarts from 'echarts';

defineOptions({ name: 'GcChart' });

const props = defineProps<{
  data?: {
    youngGCCount: number;
    youngGCTime: number;
    fullGCCount: number;
    fullGCTime: number;
    lastGCTime?: string;
  };
  loading?: boolean;
  height?: string;
}>();

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

// GC历史数据
const gcHistory = ref<{
  time: string[];
  youngCount: number[];
  fullCount: number[];
  youngTime: number[];
  fullTime: number[];
}>({
  time: [],
  youngCount: [],
  fullCount: [],
  youngTime: [],
  fullTime: []
});

// 默认高度
const chartHeight = props.height || '280px';

// 初始化图表
function initChart() {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

// 更新图表
function updateChart() {
  if (!chartInstance) return;

  const data = props.data || {
    youngGCCount: 0,
    youngGCTime: 0,
    fullGCCount: 0,
    fullGCTime: 0
  };

  // 更新历史数据
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  gcHistory.value.time.push(timeStr);
  gcHistory.value.youngCount.push(data.youngGCCount);
  gcHistory.value.fullCount.push(data.fullGCCount);
  gcHistory.value.youngTime.push(data.youngGCTime);
  gcHistory.value.fullTime.push(data.fullGCTime);

  // 只保留最近20个数据点
  if (gcHistory.value.time.length > 20) {
    gcHistory.value.time.shift();
    gcHistory.value.youngCount.shift();
    gcHistory.value.fullCount.shift();
    gcHistory.value.youngTime.shift();
    gcHistory.value.fullTime.shift();
  }

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      }
    },
    legend: {
      data: ['Young GC次数', 'Full GC次数', 'Young GC时间', 'Full GC时间'],
      top: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '50px',
      containLabel: true
    },
    xAxis: [
      {
        type: 'category',
        boundaryGap: false,
        data: gcHistory.value.time,
        axisLabel: {
          interval: Math.max(0, Math.floor(gcHistory.value.time.length / 6) - 1),
          fontSize: 10,
          rotate: 45
        }
      }
    ],
    yAxis: [
      {
        type: 'value',
        name: '次数',
        min: 0,
        axisLabel: {
          fontSize: 10
        }
      },
      {
        type: 'value',
        name: '时间(ms)',
        min: 0,
        axisLabel: {
          fontSize: 10
        }
      }
    ],
    series: [
      {
        name: 'Young GC次数',
        type: 'line',
        smooth: true,
        data: gcHistory.value.youngCount,
        itemStyle: { color: '#52c41a' },
        areaStyle: { color: 'rgba(82, 196, 26, 0.1)' }
      },
      {
        name: 'Full GC次数',
        type: 'line',
        smooth: true,
        data: gcHistory.value.fullCount,
        itemStyle: { color: '#f5222d' },
        areaStyle: { color: 'rgba(245, 34, 45, 0.1)' }
      },
      {
        name: 'Young GC时间',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: gcHistory.value.youngTime,
        itemStyle: { color: '#1890ff' },
        lineStyle: { type: 'dashed' }
      },
      {
        name: 'Full GC时间',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: gcHistory.value.fullTime,
        itemStyle: { color: '#faad14' },
        lineStyle: { type: 'dashed' }
      }
    ]
  };

  chartInstance.setOption(option);
}

// 窗口大小变化时调整图表
function handleResize() {
  if (chartInstance) {
    chartInstance.resize();
  }
}

// 计算总GC时间
function getTotalGCTime(): number {
  const data = props.data;
  if (!data) return 0;
  return (data.youngGCTime || 0) + (data.fullGCTime || 0);
}

// 计算平均GC时间
function getAvgGCTime(): number {
  const data = props.data;
  if (!data) return 0;
  const totalCount = (data.youngGCCount || 0) + (data.fullGCCount || 0);
  if (totalCount === 0) return 0;
  return Math.round(getTotalGCTime() / totalCount);
}

// 获取GC状态颜色
function getFullGCStatusColor(): string {
  const count = props.data?.fullGCCount || 0;
  if (count > 10) return '#f5222d';
  if (count > 5) return '#faad14';
  return '#52c41a';
}

// 监听数据变化
watch(() => props.data, () => {
  updateChart();
}, { deep: true });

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
  <NSpin :show="loading">
    <div class="gc-chart">
      <!-- GC信息标签 -->
      <div v-if="data" class="gc-tags mb-2">
        <NSpace :size="12">
          <NTag type="success" size="small">
            Young GC: {{ data.youngGCCount || 0 }}次 / {{ data.youngGCTime || 0 }}ms
          </NTag>
          <NTag :style="{ backgroundColor: getFullGCStatusColor(), color: '#fff' }" size="small">
            Full GC: {{ data.fullGCCount || 0 }}次 / {{ data.fullGCTime || 0 }}ms
          </NTag>
          <NTag type="info" size="small">
            平均: {{ getAvgGCTime() }}ms
          </NTag>
        </NSpace>
      </div>
      <div ref="chartRef" :style="{ width: '100%', height: chartHeight }"></div>
    </div>
  </NSpin>
</template>

<style scoped>
.gc-chart {
  width: 100%;
}

.mb-2 {
  margin-bottom: 8px;
}
</style>
