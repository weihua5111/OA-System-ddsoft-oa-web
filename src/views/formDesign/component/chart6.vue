<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NIcon, NTooltip } from 'naive-ui';
import { InformationCircleOutline } from '@vicons/ionicons5';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Tooltip as ChartTooltip,
  Legend,
  LinearScale
} from 'chart.js';

const props = withDefaults(defineProps<Props>(), {
  chartData: () => [],
  chartObj: () => ({})
});

Chart.register(BarController, BarElement, LinearScale, CategoryScale, ChartTooltip, Legend);

defineOptions({ name: 'ChartDocuments' });

interface DataItem {
  name: string;
  '1月'?: number;
  '2月'?: number;
  '3月'?: number;
  '4月'?: number;
  '5月'?: number;
  '6月'?: number;
  '7月'?: number;
  '8月'?: number;
  '9月'?: number;
  '10月'?: number;
  '11月'?: number;
  '12月'?: number;
}

interface Props {
  chartData: DataItem[];
  chartObj: {
    documentsPrompt?: string;
  };
}

const barChart = ref<HTMLCanvasElement | null>(null);
let chartInstance: Chart<'bar', (string | number)[], string> | null = null;

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

function initChart() {
  if (!barChart.value) return;

  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }

  const labels = months;
  const datasets = props.chartData.map((item, index) => {
    const colors = ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96', '#13c2c2'];
    return {
      label: item.name,
      data: months.map(month => item[month as keyof DataItem] || 0),
      backgroundColor: colors[index % colors.length]
    };
  });

  chartInstance = new Chart(barChart.value, {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom'
        }
      },
      scales: {
        y: {
          beginAtZero: true
        }
      }
    }
  });
}

onMounted(() => {
  nextTick(() => {
    if (props.chartData && props.chartData.length > 0) {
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
  () => props.chartData,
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
      <span class="header-title">办件分析</span>
      <NTooltip placement="right">
        <template #trigger>
          <NIcon v-if="chartObj.documentsPrompt" class="cursor-pointer" aria-hidden="true">
            <NIcon aria-hidden="true"><InformationCircleOutline /></NIcon>
          </NIcon>
        </template>
        {{ chartObj.documentsPrompt }}
      </NTooltip>
    </div>
    <div class="chart-content">
      <canvas ref="barChart"></canvas>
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
  }
}
.chart-content {
  background: #fff;
  border-radius: 0 0 12px 12px;
  height: 300px;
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
