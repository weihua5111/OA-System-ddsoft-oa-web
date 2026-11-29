<script setup lang="ts">
/**
 * 合同图表组件
 *
 * 使用 ECharts 显示年度合同量柱状图
 */
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as echarts from '@/utils/echarts';

interface Props {
  /** 年份 */
  year?: string;
  /** 每月合同数量 */
  monthData?: number[];
}

const props = withDefaults(defineProps<Props>(), {
  year: new Date().getFullYear().toString(),
  monthData: () => []
});

const emit = defineEmits<{
  (e: 'year-change', year: string): void;
}>();

const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

const monthLabels = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

function initChart() {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '10px',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: monthLabels,
      axisTick: {
        alignWithLabel: true
      },
      axisLabel: {
        color: '#666'
      },
      axisLine: {
        lineStyle: {
          color: '#e8e8e8'
        }
      }
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        color: '#666'
      },
      axisLine: {
        show: false
      },
      axisTick: {
        show: false
      },
      splitLine: {
        lineStyle: {
          color: '#f0f0f0'
        }
      }
    },
    series: [
      {
        name: '合同数量',
        type: 'bar',
        barWidth: '60%',
        data: props.monthData.length > 0 ? props.monthData : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#0088fe' },
            { offset: 1, color: '#66b2ff' }
          ]),
          borderRadius: [4, 4, 0, 0]
        },
        emphasis: {
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#0066cc' },
              { offset: 1, color: '#0088fe' }
            ])
          }
        }
      }
    ]
  };

  chartInstance.setOption(option);
}

function updateChart() {
  if (chartInstance) {
    chartInstance.setOption({
      xAxis: {
        data: monthLabels
      },
      series: [
        {
          data: props.monthData.length > 0 ? props.monthData : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
        }
      ]
    });
  }
}

function handleResize() {
  chartInstance?.resize();
}

onMounted(() => {
  initChart();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  chartInstance?.dispose();
  chartInstance = null;
});

watch(
  () => props.monthData,
  () => {
    updateChart();
  },
  { deep: true }
);
</script>

<template>
  <div class="contract-chart">
    <div ref="chartRef" class="chart-container"></div>
  </div>
</template>

<style scoped>
.contract-chart {
  width: 100%;
  height: 100%;
}

.chart-container {
  width: 100%;
  height: 180px;
}
</style>
