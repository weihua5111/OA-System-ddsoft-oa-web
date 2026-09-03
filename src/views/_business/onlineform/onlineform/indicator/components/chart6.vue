<script setup lang="ts">
/**
 * 指标图表组件6 - 办件分析环形图
 * @author chenweihua
 * @description 展示办件分析的环形图统计
 */
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { NCard, NText, NIcon, NSpace } from 'naive-ui';
;
import * as echarts from 'echarts';

interface ChartData {
  name?: string;
  value?: number;
}

interface Props {
  /** 图表数据 */
  chartData?: ChartData[];
  /** 指标对象 */
  chartObj?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  chartData: () => [],
  chartObj: () => ({})
});

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

// 颜色列表
const colorList = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1'];

// 初始化图表
function initChart() {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

// 更新图表
function updateChart() {
  if (!chartInstance) return;

  const data = props.chartData || [];
  const total = data.reduce((sum, item) => sum + (item.value || 0), 0);

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'item',
      formatter: (params: any) => {
        const percent = ((params.value / total) * 100).toFixed(1);
        return `${params.name}: ${params.value} (${percent}%)`;
      }
    },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'center',
      formatter: (name: string) => {
        const item = data.find(d => d.name === name);
        const value = item?.value || 0;
        const percent = total > 0 ? ((value / total) * 100).toFixed(1) : '0';
        return `${name} ${value} (${percent}%)`;
      }
    },
    series: [
      {
        name: '办件分析',
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['35%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 4,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: false,
          position: 'center'
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 14,
            fontWeight: 'bold'
          }
        },
        labelLine: {
          show: false
        },
        data: data.map((item, index) => ({
          ...item,
          itemStyle: {
            color: colorList[index % colorList.length]
          }
        }))
      }
    ]
  };

  chartInstance.setOption(option);
}

// 监听数据变化
watch(
  () => props.chartData,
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
  <n-card class="chart6-card" :content-style="{ padding: '16px' }">
    <template #header>
      <n-space align="center">
        <n-icon size="18" color="#1890ff" aria-hidden="true">
          <pie-icon />
        </n-icon>
        <n-text strong>办件分析</n-text>
      </n-space>
    </template>

    <div ref="chartRef" class="chart-container"></div>
  </n-card>
</template>

<style scoped>
.chart6-card {
  border-radius: 12px;
  height: 100%;
}

.chart-container {
  width: 100%;
  height: 220px;
}
</style>
