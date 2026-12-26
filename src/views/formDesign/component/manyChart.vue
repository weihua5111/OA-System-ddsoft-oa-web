<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NIcon, NTooltip } from 'naive-ui';
import { InformationCircleOutline } from '@vicons/ionicons5';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Tooltip as ChartTooltip,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PieController,
  PointElement
} from 'chart.js';

const props = withDefaults(defineProps<Props>(), {
  type: '1',
  chartData: () => []
});

Chart.register(
  PieController,
  ArcElement,
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  ChartTooltip,
  Legend
);

defineOptions({ name: 'ManyChart' });

interface ChartDataItem {
  fieldName?: string;
  columnName?: string;
  num?: number;
  percent?: number;
  prompt?: string;
  unit?: string;
  type?: string;
}

interface Props {
  type: string | number;
  chartData: ChartDataItem[];
}

const chartCanvas = ref<HTMLCanvasElement | null>(null);
let chartInstance: Chart | null = null;

const processedData = computed(() => {
  if (!props.chartData || props.chartData.length === 0) return [];
  const total = props.chartData.reduce((sum, item) => sum + (item.num || 0), 0);
  return props.chartData.map(item => ({
    ...item,
    percent: total > 0 ? (((item.num || 0) / total) * 100).toFixed(1) : 0
  }));
});

const colors = ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96', '#13c2c2', '#fa8c16', '#f5222d'];

function getChartType(): 'pie' | 'bar' | 'line' | 'doughnut' {
  switch (String(props.type)) {
    case '1':
      return 'pie';
    case '2':
      return 'doughnut';
    case '3':
      return 'bar';
    case '4':
      return 'line';
    default:
      return 'pie';
  }
}

function initChart() {
  if (!chartCanvas.value || processedData.value.length === 0) return;

  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }

  const labels = processedData.value.map(item => item.columnName || item.fieldName || '');
  const data = processedData.value.map(item => item.num || 0);
  const chartType = getChartType();

  const isPieOrDoughnut = chartType === 'pie' || chartType === 'doughnut';

  chartInstance = new Chart(chartCanvas.value, {
    type: chartType,
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: isPieOrDoughnut ? colors : colors.slice(0, data.length),
          borderColor: isPieOrDoughnut ? '#fff' : colors.slice(0, data.length),
          borderWidth: isPieOrDoughnut ? 2 : 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: isPieOrDoughnut ? 'right' : 'bottom'
        },
        tooltip: {
          callbacks: {
            label: (context: any) => {
              const value = context.raw as number;
              const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
              const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
              return `${context.label}: ${value} (${percentage}%)`;
            }
          }
        }
      },
      scales: isPieOrDoughnut
        ? {}
        : {
            y: {
              beginAtZero: true
            }
          }
    }
  });
}

onMounted(() => {
  nextTick(() => {
    if (processedData.value.length > 0) {
      initChart();
    }
  });
});

onBeforeUnmount(() => {
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }
});

watch(
  () => [props.chartData, props.type],
  () => {
    nextTick(() => {
      initChart();
    });
  },
  { deep: true }
);
</script>

<template>
  <div>
    <div class="chart-header">
      <span v-if="processedData.length > 0" class="header-title">{{ processedData[0].fieldName }}分析</span>
      <NTooltip placement="right">
        <template #trigger>
          <NIcon v-if="chartData[0]?.prompt" class="cursor-pointer" aria-hidden="true">
            <NIcon aria-hidden="true"><InformationCircleOutline /></NIcon>
          </NIcon>
        </template>
        {{ chartData[0]?.prompt }}
      </NTooltip>
      <span v-if="chartData[0]?.unit" class="header-right">单位：{{ chartData[0].unit }}</span>
    </div>
    <div class="chart-content">
      <canvas ref="chartCanvas"></canvas>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chart-header {
  background: #fff;
  border-radius: 12px 12px 0 0;
  padding: 13px 26px;
  line-height: 21px;
  display: flex;
  align-items: center;
  gap: 8px;
  .header-title {
    font-size: 18px;
    font-weight: 500;
    text-align: left;
  }
  .header-right {
    margin-left: auto;
    color: #333;
  }
}
.chart-content {
  background: #fff;
  border-radius: 0 0 12px 12px;
  height: 250px;
  position: relative;
  padding: 16px;
  canvas {
    width: 100% !important;
    height: 100% !important;
  }
}
.cursor-pointer {
  cursor: pointer;
  margin-left: 10px;
}
</style>
