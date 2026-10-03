<script setup lang="ts">
/**
 * 线程图表组件 - Thread Chart
 *
 * 功能： * 1. 线程状态分布饼图 * 2. 线程数趋势曲线图
 * 3. 实时数据更新
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, onMounted, onUnmounted, ref, watch } from 'vue';
import { NGi, NGrid, NSpin } from 'naive-ui';
import * as echarts from 'echarts';

const props = defineProps<{
  data?: {
    threadCount: number;
    peakThreadCount: number;
    daemonThreadCount: number;
    activeThreadCount: number;
    queueSize?: number;
  };
  loading?: boolean;
  height?: string;
}>();

defineOptions({ name: 'ThreadChart' });

// 图表引用
const pieChartRef = ref<HTMLDivElement | null>(null);
const lineChartRef = ref<HTMLDivElement | null>(null);
let pieChartInstance: echarts.ECharts | null = null;
let lineChartInstance: echarts.ECharts | null = null;

// 线程历史数据
const threadHistory = ref<{
  time: string[];
  total: number[];
  active: number[];
  peak: number[];
}>({
  time: [],
  total: [],
  active: [],
  peak: []
});

// 默认高度
const chartHeight = props.height || '250px';

// 初始化图表
function initCharts() {
  initPieChart();
  initLineChart();
}

// 初始化饼图
function initPieChart() {
  if (!pieChartRef.value) return;

  pieChartInstance = echarts.init(pieChartRef.value);
  updatePieChart();
}

// 初始化曲线图
function initLineChart() {
  if (!lineChartRef.value) return;

  lineChartInstance = echarts.init(lineChartRef.value);
  updateLineChart();
}

// 更新饼图
function updatePieChart() {
  if (!pieChartInstance) return;

  const data = props.data || {
    threadCount: 120,
    peakThreadCount: 150,
    daemonThreadCount: 80,
    activeThreadCount: 20
  };

  const active = data.activeThreadCount || 0;
  const idle = Math.max(0, data.threadCount - active);
  const daemon = data.daemonThreadCount || 0;

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      left: 'left',
      top: 'middle',
      textStyle: {
        fontSize: 11
      }
    },
    series: [
      {
        name: '线程状态',
        type: 'pie',
        radius: ['35%', '60%'],
        center: ['55%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 4,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: '{b}: {c}',
          fontSize: 11
        },
        data: [
          { value: active, name: '活跃', itemStyle: { color: '#1890ff' } },
          { value: idle, name: '空闲', itemStyle: { color: '#52c41a' } },
          { value: Math.max(0, daemon - active), name: '守护', itemStyle: { color: '#faad14' } }
        ]
      }
    ]
  };

  pieChartInstance.setOption(option);
}

// 更新曲线图
function updateLineChart() {
  if (!lineChartInstance) return;

  const data = props.data || {
    threadCount: 120,
    peakThreadCount: 150,
    activeThreadCount: 20
  };

  // 更新历史数据
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  threadHistory.value.time.push(timeStr);
  threadHistory.value.total.push(data.threadCount);
  threadHistory.value.active.push(data.activeThreadCount);
  threadHistory.value.peak.push(data.peakThreadCount);

  // 只保留最近20个数据点
  if (threadHistory.value.time.length > 20) {
    threadHistory.value.time.shift();
    threadHistory.value.total.shift();
    threadHistory.value.active.shift();
    threadHistory.value.peak.shift();
  }

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      }
    },
    legend: {
      data: ['总线程数', '活跃', '峰值'],
      top: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '40px',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: threadHistory.value.time,
      axisLabel: {
        interval: Math.max(0, Math.floor(threadHistory.value.time.length / 6) - 1),
        fontSize: 10,
        rotate: 45
      }
    },
    yAxis: {
      type: 'value',
      name: '线程数',
      min: 0,
      axisLabel: {
        fontSize: 10
      }
    },
    series: [
      {
        name: '总线程数',
        type: 'line',
        smooth: true,
        data: threadHistory.value.total,
        itemStyle: { color: '#1890ff' },
        areaStyle: { color: 'rgba(24, 144, 255, 0.1)' }
      },
      {
        name: '活跃',
        type: 'line',
        smooth: true,
        data: threadHistory.value.active,
        itemStyle: { color: '#52c41a' }
      },
      {
        name: '峰值',
        type: 'line',
        smooth: true,
        data: threadHistory.value.peak,
        itemStyle: { color: '#f5222d' },
        lineStyle: { type: 'dashed' }
      }
    ]
  };

  lineChartInstance.setOption(option);
}

// 窗口大小变化时调整图表
function handleResize() {
  if (pieChartInstance) pieChartInstance.resize();
  if (lineChartInstance) lineChartInstance.resize();
}

// 监听数据变化
watch(
  () => props.data,
  () => {
    updatePieChart();
    updateLineChart();
  },
  { deep: true }
);

// 生命周期
onMounted(() => {
  initCharts();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  if (pieChartInstance) {
    pieChartInstance.dispose();
    pieChartInstance = null;
  }
  if (lineChartInstance) {
    lineChartInstance.dispose();
    lineChartInstance = null;
  }
});
</script>

<template>
  <NSpin :show="loading">
    <div class="thread-chart">
      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <div ref="pieChartRef" :style="{ width: '100%', height: chartHeight }"></div>
        </NGi>
        <NGi>
          <div ref="lineChartRef" :style="{ width: '100%', height: chartHeight }"></div>
        </NGi>
      </NGrid>
    </div>
  </NSpin>
</template>

<style scoped>
.thread-chart {
  width: 100%;
}
</style>
