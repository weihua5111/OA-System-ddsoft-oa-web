<script setup lang="ts">
/**
 * 趋势图表组件 - Trend Chart
 *
 * 功能：
 * 1. 线程数趋势图
 * 2. 内存使用趋势图
 * 3. 实时数据更新
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, onMounted, onUnmounted, ref, watch } from 'vue';
import { NCard, NSpace, NSpin, NTag } from 'naive-ui';

const props = defineProps<{
  metrics?: {
    threads?: {
      current?: number;
      min?: number;
      max?: number;
      trend?: string;
      history?: number[];
    };
    memory?: {
      current?: number;
      min?: number;
      max?: number;
      trend?: string;
      history?: number[];
    };
  };
  loading?: boolean;
}>();

defineOptions({ name: 'TrendChart' });

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: any = null;

// 历史数据存储
const memoryHistory = ref<number[]>([]);
const threadsHistory = ref<number[]>([]);
const timeLabels = ref<string[]>([]);

// 初始化时间标签（最近24小时）
function initTimeLabels() {
  const labels: string[] = [];
  const now = new Date();
  for (let i = 23; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 60 * 60 * 1000);
    labels.push(`${String(time.getHours()).padStart(2, '0')}:00`);
  }
  timeLabels.value = labels;
}

// 获取趋势文字
function getTrendText(trend?: string): string {
  if (trend === '上升') return '↑';
  if (trend === '下降') return '↓';
  return '→';
}

// 获取趋势类型
function getTrendType(trend?: string): 'success' | 'warning' | 'info' {
  if (trend === '上升') return 'warning';
  if (trend === '下降') return 'success';
  return 'info';
}

// 初始化图表
function initChart() {
  if (!chartRef.value) return;

  // 检查是否有 ECharts
  const echarts = (window as any).echarts;
  if (!echarts) {
    console.warn('ECharts 未加载');
    return;
  }

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

// 更新图表
function updateChart() {
  if (!chartInstance) return;

  // 获取数据
  const threads = props.metrics?.threads || {};
  const memory = props.metrics?.memory || {};

  // 使用历史数据或填充当前值
  const threadsData = threads.history?.slice(-24) || Array(24).fill(threads.current || 0);
  const memoryData = memory.history?.slice(-24) || Array(24).fill(memory.current || 0);

  // 确保数据长度一致
  while (threadsData.length < 24) threadsData.unshift(0);
  while (memoryData.length < 24) memoryData.unshift(0);
  while (memoryData.length < 24) memoryData.unshift(0);

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      }
    },
    legend: {
      data: ['线程数', '内存(MB)'],
      top: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '15%',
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
    yAxis: [
      {
        type: 'value',
        name: '线程数',
        min: 0,
        axisLabel: {
          fontSize: 10
        }
      },
      {
        type: 'value',
        name: '内存(MB)',
        min: 0,
        axisLabel: {
          fontSize: 10
        }
      }
    ],
    series: [
      {
        name: '线程数',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 4,
        itemStyle: {
          color: '#1890ff'
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(24, 144, 255, 0.3)' },
              { offset: 1, color: 'rgba(24, 144, 255, 0.05)' }
            ]
          }
        },
        data: threadsData
      },
      {
        name: '内存(MB)',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 4,
        yAxisIndex: 1,
        itemStyle: {
          color: '#52c41a'
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(82, 196, 26, 0.3)' },
              { offset: 1, color: 'rgba(82, 196, 26, 0.05)' }
            ]
          }
        },
        data: memoryData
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

// 监听数据变化
watch(
  () => props.metrics,
  () => {
    updateChart();
  },
  { deep: true }
);

// 生命周期
onMounted(() => {
  initTimeLabels();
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
        <NTag type="primary" size="small">
          线程: {{ metrics?.threads?.current || 0 }}
          <span
            :style="{
              color:
                getTrendType(metrics?.threads?.trend) === 'warning'
                  ? '#faad14'
                  : getTrendType(metrics?.threads?.trend) === 'success'
                    ? '#52c41a'
                    : '#1890ff'
            }"
          >
            {{ getTrendText(metrics?.threads?.trend) }}
          </span>
        </NTag>
        <NTag type="success" size="small">
          内存: {{ metrics?.memory?.current || 0 }}MB
          <span
            :style="{
              color:
                getTrendType(metrics?.memory?.trend) === 'warning'
                  ? '#faad14'
                  : getTrendType(metrics?.memory?.trend) === 'success'
                    ? '#52c41a'
                    : '#52c41a'
            }"
          >
            {{ getTrendText(metrics?.memory?.trend) }}
          </span>
        </NTag>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <div ref="chartRef" style="width: 100%; height: 350px"></div>
    </NSpin>
  </NCard>
</template>

<style scoped></style>
