<script setup lang="ts">
/**
 * 连接池图表组件 - Connection Pool Chart
 *
 * 功能： * 1. 连接池使用趋势曲线图
 * 2. 实时数据更新
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, onMounted, onUnmounted, ref, watch } from 'vue';
import { NSpin } from 'naive-ui';
import * as echarts from 'echarts';

const props = defineProps<{
  data?: {
    time: string[];
    active: number[];
    idle: number[];
    usage: number[];
  };
  loading?: boolean;
  height?: string;
}>();

defineOptions({ name: 'ConnectionPoolChart' });

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

// 默认高度
const chartHeight = props.height || '280px';

// 默认数据
const defaultData = {
  time: [] as string[],
  active: [] as number[],
  idle: [] as number[],
  usage: [] as number[]
};

// 初始化图表
function initChart() {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

// 更新图表
function updateChart() {
  if (!chartInstance) return;

  const data = props.data || defaultData;

  // 生成默认时间标签
  if (data.time.length === 0) {
    const now = new Date();
    for (let i = 19; i >= 0; i--) {
      const time = new Date(now.getTime() - i * 30000);
      data.time.push(
        `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}:${String(time.getSeconds()).padStart(2, '0')}`
      );
    }
    data.active = Array(20)
      .fill(0)
      .map(() => Math.floor(Math.random() * 20) + 5);
    data.idle = Array(20)
      .fill(0)
      .map(() => Math.floor(Math.random() * 30) + 10);
    data.usage = data.active.map((a, i) => Math.round((a / (a + data.idle[i])) * 100));
  }

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      }
    },
    legend: {
      data: ['活跃连接', '空闲连接', '使用率'],
      top: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '50px',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: data.time,
      axisLabel: {
        interval: Math.max(0, Math.floor(data.time.length / 6) - 1),
        fontSize: 10,
        rotate: 45
      }
    },
    yAxis: [
      {
        type: 'value',
        name: '连接数',
        min: 0,
        axisLabel: {
          fontSize: 10
        }
      },
      {
        type: 'value',
        name: '使用率(%)',
        min: 0,
        max: 100,
        axisLabel: {
          fontSize: 10,
          formatter: '{value}%'
        }
      }
    ],
    series: [
      {
        name: '活跃连接',
        type: 'line',
        smooth: true,
        data: data.active,
        itemStyle: { color: '#1890ff' },
        areaStyle: { color: 'rgba(24, 144, 255, 0.1)' }
      },
      {
        name: '空闲连接',
        type: 'line',
        smooth: true,
        data: data.idle,
        itemStyle: { color: '#52c41a' },
        areaStyle: { color: 'rgba(82, 196, 26, 0.1)' }
      },
      {
        name: '使用率',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: data.usage,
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
  <NSpin :show="loading">
    <div ref="chartRef" :style="{ width: '100%', height: chartHeight }"></div>
  </NSpin>
</template>

<style scoped></style>
