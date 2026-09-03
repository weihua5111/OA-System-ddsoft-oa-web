<script setup lang="ts">
/**
 * 指标图表组件5 - 关联数据柱状图
 * @author chenweihua
 * @description 展示关联数据的柱状图对比
 */
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { NCard, NText, NIcon, NSpace } from 'naive-ui';
;
import * as echarts from 'echarts';

interface AssociationData {
  name?: string;
  value?: number;
  fieldName?: string;
}

interface Props {
  /** 关联数据 */
  associationData?: AssociationData[];
  /** 指标对象 */
  chartObj?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  associationData: () => [],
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

  const data = props.associationData || [];
  const names = data.map(item => item.name || '');
  const values = data.map(item => item.value || 0);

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
      bottom: '10%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: names,
      axisLabel: {
        rotate: 30,
        interval: 0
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
        name: '数值',
        type: 'bar',
        data: values,
        barWidth: '60%',
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#1890ff' },
            { offset: 1, color: '#69c0ff' }
          ]),
          borderRadius: [4, 4, 0, 0]
        },
        emphasis: {
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#40a9ff' },
              { offset: 1, color: '#91d5ff' }
            ])
          }
        }
      }
    ]
  };

  chartInstance.setOption(option);
}

// 监听数据变化
watch(
  () => props.associationData,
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
  <n-card class="chart5-card" :content-style="{ padding: '16px' }">
    <template #header>
      <n-space align="center">
        <n-icon size="18" color="#1890ff" aria-hidden="true">
          <bar-icon />
        </n-icon>
        <n-text strong>关联数据</n-text>
      </n-space>
    </template>

    <div ref="chartRef" class="chart-container"></div>
  </n-card>
</template>

<style scoped>
.chart5-card {
  border-radius: 12px;
  height: 100%;
}

.chart-container {
  width: 100%;
  height: 220px;
}
</style>
