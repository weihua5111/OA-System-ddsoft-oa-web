<script setup lang="ts">
/**
 * 指标图表组件3 - 年度趋势
 * @author chenweihua
 * @description 展示指标年度趋势折线图
 */
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { NCard, NText, NIcon, NSpace } from 'naive-ui';
;
import * as echarts from 'echarts';

interface TrendData {
  month?: string;
  currentValue?: number;
  lastValue?: number;
}

interface Props {
  /** 趋势数据 */
  mapAccumulate?: TrendData[];
  /** 指标对象 */
  chartObj?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  mapAccumulate: () => [],
  chartObj: () => ({})
});

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

// 初始化图表
function initChart() {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

// 更新图表
function updateChart() {
  if (!chartInstance) return;

  const data = props.mapAccumulate || [];
  const months = data.map(item => item.month || '');
  const currentValues = data.map(item => item.currentValue || 0);
  const lastValues = data.map(item => item.lastValue || 0);

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross',
        label: {
          backgroundColor: '#6a7985'
        }
      }
    },
    legend: {
      data: ['当期值', '上期值'],
      bottom: 0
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
      data: months,
      axisLabel: {
        rotate: 30
      }
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (value: number) => {
          if (value >= 10000) return (value / 10000).toFixed(1) + '万';
          return value.toString();
        }
      }
    },
    series: [
      {
        name: '当期值',
        type: 'line',
        smooth: true,
        data: currentValues,
        areaStyle: {
          opacity: 0.3
        },
        lineStyle: {
          width: 2
        },
        itemStyle: {
          color: '#1890ff'
        },
        emphasis: {
          focus: 'series'
        }
      },
      {
        name: '上期值',
        type: 'line',
        smooth: true,
        data: lastValues,
        lineStyle: {
          width: 2,
          type: 'dashed'
        },
        itemStyle: {
          color: '#d9d9d9'
        },
        emphasis: {
          focus: 'series'
        }
      }
    ]
  };

  chartInstance.setOption(option);
}

// 监听数据变化
watch(
  () => props.mapAccumulate,
  () => {
    updateChart();
  }
);

// 生命周期
onMounted(() => {
  initChart();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  chartInstance?.dispose();
  window.removeEventListener('resize', handleResize);
});

function handleResize() {
  chartInstance?.resize();
}
</script>

<template>
  <n-card class="chart3-card" :content-style="{ padding: '16px' }">
    <template #header>
      <n-space align="center">
        <n-icon size="18" color="#1890ff" aria-hidden="true">
          <trend-icon />
        </n-icon>
        <n-text strong>年度趋势</n-text>
      </n-space>
    </template>

    <div ref="chartRef" class="chart-container"></div>
  </n-card>
</template>

<style scoped>
.chart3-card {
  border-radius: 12px;
  height: 100%;
}

.chart-container {
  width: 100%;
  height: 300px;
}
</style>
