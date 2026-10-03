<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NIcon, NTooltip } from 'naive-ui';
import { InformationCircleOutline } from '@vicons/ionicons5';
import {
  CategoryScale,
  Chart,
  Tooltip as ChartTooltip,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement
} from 'chart.js';

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  chartObj: () => ({})
});

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, ChartTooltip, Legend, Filler);

defineOptions({ name: 'ChartYearlyTrend' });

interface DataItem {
  month: string;
  value: number;
}

interface Props {
  data: DataItem[];
  chartObj: {
    trendPrompt?: string;
  };
}

const trendChart = ref<HTMLCanvasElement | null>(null);
let chartInstance: Chart | null = null;

function initChart() {
  if (!trendChart.value) return;

  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }

  chartInstance = new Chart(trendChart.value, {
    type: 'line',
    data: {
      labels: props.data.map(item => item.month),
      datasets: [
        {
          label: '趋势',
          data: props.data.map(item => item.value),
          borderColor: '#1890ff',
          backgroundColor: 'rgba(24, 144, 255, 0.1)',
          fill: true,
          tension: 0.4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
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
    if (props.data && props.data.length > 0) {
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
  () => props.data,
  () => {
    nextTick(() => {
      if (!chartInstance && props.data.length > 0) {
        initChart();
      } else if (chartInstance) {
        chartInstance.data.labels = props.data.map(item => item.month);
        chartInstance.data.datasets[0].data = props.data.map(item => item.value);
        chartInstance.update();
      }
    });
  },
  { deep: true }
);
</script>

<template>
  <div>
    <div class="chart-header">
      <span class="header-title">年度变化趋势</span>
      <NTooltip placement="right">
        <template #trigger>
          <NIcon v-if="chartObj.trendPrompt" class="cursor-pointer" aria-hidden="true">
            <NIcon aria-hidden="true"><InformationCircleOutline /></NIcon>
          </NIcon>
        </template>
        {{ chartObj.trendPrompt }}
      </NTooltip>
    </div>
    <div class="chart-content">
      <canvas ref="trendChart"></canvas>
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
