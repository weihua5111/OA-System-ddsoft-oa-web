<script setup lang="ts">
/**
 * 内存图表组件 - Memory Chart
 *
 * 功能： * 1. JVM内存使用趋势曲线图 * 2. 堆内/非堆内存展示
 * 3. 实时数据更新
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, ref, watch, onMounted, onUnmounted } from 'vue';
import { NSpin, NTag, NSpace } from 'naive-ui';

import * as echarts from 'echarts';

defineOptions({ name: 'MemoryChart' });

const props = defineProps<{
  data?: {
    time: string[];
    heapUsed: number[];
    heapMax: number[];
    nonHeapUsed?: number[];
  };
  loading?: boolean;
  height?: string;
  heapUsed?: number;
  heapMax?: number;
  nonHeapUsed?: number;
  metaspaceUsed?: number;
}>();

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

// 默认高度
const chartHeight = props.height || '280px';

// 默认数据
const defaultData = {
  time: [] as string[],
  heapUsed: [] as number[],
  heapMax: [] as number[],
  nonHeapUsed: [] as number[]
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

  // 生成默认数据
  if (data.time.length === 0) {
    const now = new Date();
    for (let i = 19; i >= 0; i--) {
      const time = new Date(now.getTime() - i * 30000);
      data.time.push(`${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}:${String(time.getSeconds()).padStart(2, '0')}`);
    }
    const baseUsed = props.heapUsed || 1845;
    const maxUsed = props.heapMax || 4086;
    data.heapUsed = Array(20).fill(0).map(() => Math.floor(baseUsed + (Math.random() - 0.5) * 512));
    data.heapMax = Array(20).fill(maxUsed);
    data.nonHeapUsed = Array(20).fill(0).map(() => Math.floor(200 + Math.random() * 100));
  }

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      },
      formatter: (params: any) => {
        let result = params[0].name + '<br/>';
        params.forEach((item: any) => {
          if (item.seriesName === '使用率') {
            result += `${item.marker} ${item.seriesName}: ${item.value}%<br/>`;
          } else {
            result += `${item.marker} ${item.seriesName}: ${item.value} MB<br/>`;
          }
        });
        return result;
      }
    },
    legend: {
      data: ['堆内存已用', '堆内存最大', '非堆内存'],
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
    yAxis: {
      type: 'value',
      name: '内存 (MB)',
      axisLabel: {
        fontSize: 10
      }
    },
    series: [
      {
        name: '堆内存已用',
        type: 'line',
        smooth: true,
        data: data.heapUsed,
        itemStyle: { color: '#1890ff' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(24, 144, 255, 0.3)' },
            { offset: 1, color: 'rgba(24, 144, 255, 0.05)' }
          ])
        }
      },
      {
        name: '堆内存最大',
        type: 'line',
        smooth: true,
        data: data.heapMax,
        itemStyle: { color: '#52c41a' },
        lineStyle: { type: 'dashed' }
      },
      {
        name: '非堆内存',
        type: 'line',
        smooth: true,
        data: data.nonHeapUsed,
        itemStyle: { color: '#722ed1' }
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

// 计算内存使用率
function getHeapUsagePercent(): number {
  if (!props.heapMax) return 0;
  return Math.round(((props.heapUsed || 0) / props.heapMax) * 100);
}

// 获取内存状态颜色
function getMemoryColor(): string {
  const percent = getHeapUsagePercent();
  if (percent >= 90) return '#f5222d';
  if (percent >= 70) return '#faad14';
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
    <div class="memory-chart">
      <!-- 内存信息标签 -->
      <div v-if="heapUsed !== undefined" class="memory-tags mb-2">
        <NSpace :size="12">
          <NTag type="primary" size="small">
            堆: {{ heapUsed }}MB / {{ heapMax }}MB ({{ getHeapUsagePercent() }}%)
          </NTag>
          <NTag v-if="nonHeapUsed" type="info" size="small">
            非堆: {{ nonHeapUsed }}MB
          </NTag>
          <NTag v-if="metaspaceUsed" type="warning" size="small">
            元空间: {{ metaspaceUsed }}MB
          </NTag>
        </NSpace>
      </div>
      <div ref="chartRef" :style="{ width: '100%', height: chartHeight }"></div>
    </div>
  </NSpin>
</template>

<style scoped>
.memory-chart {
  width: 100%;
}

.mb-2 {
  margin-bottom: 8px;
}
</style>
