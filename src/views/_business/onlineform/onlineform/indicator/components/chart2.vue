<script setup lang="ts">
/**
 * 指标图表组件2 - 预警监控
 * @author chenweihua
 * @description 展示预警监控仪表盘，显示预警值及阈值
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { NAlert, NCard, NIcon, NSpace, NText } from 'naive-ui';
import * as echarts from '@/utils/echarts';

interface Props {
  /** 指标对象 */
  chartObj?: Record<string, any>;
  /** 预警字段值 */
  warningFieldValue?: number;
}

const props = withDefaults(defineProps<Props>(), {
  chartObj: () => ({}),
  warningFieldValue: 0
});

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

// 计算颜色
const warningColor = computed(() => {
  const value = props.warningFieldValue || 0;
  const warningThreshold = props.chartObj?.warningThreshold || 100;
  const exceedThreshold = props.chartObj?.exceedThreshold || warningThreshold * 1.5;

  if (value >= exceedThreshold) return '#f5222d';
  if (value >= warningThreshold) return '#faad14';
  return '#52c41a';
});

const warningLevel = computed(() => {
  const value = props.warningFieldValue || 0;
  const warningThreshold = props.chartObj?.warningThreshold || 100;
  const exceedThreshold = props.chartObj?.exceedThreshold || warningThreshold * 1.5;

  if (value >= exceedThreshold) return { text: '超限', type: 'error' as const };
  if (value >= warningThreshold) return { text: '预警', type: 'warning' as const };
  return { text: '正常', type: 'success' as const };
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

  const value = props.warningFieldValue || 0;
  const maxValue = Math.max(value * 1.5, 100);

  const option: echarts.EChartsOption = {
    series: [
      {
        type: 'gauge',
        startAngle: 180,
        endAngle: 0,
        min: 0,
        max: maxValue,
        splitNumber: 5,
        axisLine: {
          lineStyle: {
            width: 20,
            color: [
              [0.3, '#52c41a'],
              [0.7, '#faad14'],
              [1, '#f5222d']
            ]
          }
        },
        pointer: {
          itemStyle: { color: warningColor.value },
          width: 5,
          length: '60%'
        },
        axisTick: {
          distance: -20,
          length: 5,
          lineStyle: { color: '#999', width: 1 }
        },
        splitLine: {
          distance: -20,
          length: 10,
          lineStyle: { color: '#999', width: 2 }
        },
        axisLabel: {
          distance: 15,
          color: '#999',
          fontSize: 10
        },
        detail: {
          valueAnimation: true,
          formatter: '{value}',
          color: '#333',
          fontSize: 24,
          fontWeight: 'bold',
          offsetCenter: [0, '70%']
        },
        data: [{ value, name: warningLevel.value.text }]
      }
    ]
  };

  chartInstance.setOption(option);
}

// 监听数据变化
watch(
  () => props.warningFieldValue,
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
  <NCard class="chart2-card" :content-style="{ padding: '16px' }">
    <template #header>
      <NSpace justify="space-between" align="center">
        <NText strong>预警监控</NText>
        <NAlert :type="warningLevel.type" :show-icon="false" :bordered="false" style="padding: 2px 8px">
          {{ warningLevel.text }}
        </NAlert>
      </NSpace>
    </template>

    <div ref="chartRef" class="chart-container"></div>

    <NAlert v-if="chartObj?.warningPrompt" :type="warningLevel.type" :show-icon="true" style="margin-top: 12px">
      <template #icon>
        <NIcon aria-hidden="true"><WarningIcon /></NIcon>
      </template>
      {{ chartObj.warningPrompt }}
    </NAlert>
  </NCard>
</template>

<style scoped>
.chart2-card {
  border-radius: 12px;
  height: 100%;
}

.chart-container {
  width: 100%;
  height: 200px;
}
</style>
